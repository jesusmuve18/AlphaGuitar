import * as alphaTab from '@coderline/alphatab';
import { saveBinaryFile } from '../storage/fileAdapter';
import {
  applyChordNotationToScore,
  applyDefaultScoreStylesheet,
  applyThemeResources,
} from './alphaTabBridge';
import type { ChordNotationSystem } from './chordNotation';
import {
  A4_HEIGHT_MM,
  A4_MARGIN_BOTTOM_MM,
  A4_MARGIN_SIDE_MM,
  A4_MARGIN_TOP_MM,
  A4_WIDTH_MM,
  BASE_NOTATION_SCALE,
  BASE_PAGE_SHEET_WIDTH,
  CHORD_FRET_NUMBER_FONT_MARKER,
  computeFolioPagination,
  enhanceChordDiagramSvgString,
  getScaledAlphaTabPadding,
  type SystemVerticalSpan,
} from './pageLayout';
import { scoreToAlphaTex } from './scoreConverter';
import type { EditableScore } from './scoreModel';

function sanitizeFileName(name: string): string {
  const cleaned = name
    .trim()
    .replace(/[^a-zA-Z0-9_\-\s]/g, '')
    .replace(/\s+/g, '_');
  return cleaned || 'alphaguitar_score';
}

export async function exportAsAlphaTex(
  editableDoc: EditableScore | null,
  alphaTabScore: alphaTab.model.Score | null,
  settings?: alphaTab.Settings,
  chordNotation: ChordNotationSystem = 'american'
): Promise<void> {
  const baseName = sanitizeFileName(
    editableDoc?.title || alphaTabScore?.title || 'score'
  );

  if (editableDoc) {
    const tex = scoreToAlphaTex(editableDoc, chordNotation);
    const bytes = new TextEncoder().encode(tex);
    await saveBinaryFile(
      bytes,
      `${baseName}.alphaTex`,
      'text/plain;charset=utf-8',
      'alphaTex'
    );
    return;
  }

  if (alphaTabScore) {
    const exporter = new alphaTab.exporter.AlphaTexExporter();
    const bytes = exporter.export(
      alphaTabScore,
      settings ?? new alphaTab.Settings()
    );
    await saveBinaryFile(
      bytes,
      `${baseName}.alphaTex`,
      'text/plain;charset=utf-8',
      'alphaTex'
    );
  }
}

export async function exportAsMidi(
  alphaTabScore: alphaTab.model.Score,
  settings?: alphaTab.Settings
): Promise<void> {
  const midiFile = new alphaTab.midi.MidiFile();
  const handler = new alphaTab.midi.AlphaSynthMidiFileHandler(midiFile, true);
  const generator = new alphaTab.midi.MidiFileGenerator(
    alphaTabScore,
    settings ?? new alphaTab.Settings(),
    handler
  );
  generator.generate();
  const bytes = midiFile.toBinary();
  const baseName = sanitizeFileName(alphaTabScore.title || 'score');
  await saveBinaryFile(bytes, `${baseName}.mid`, 'audio/midi', 'mid');
}

export async function exportAsGp7(
  alphaTabScore: alphaTab.model.Score,
  settings?: alphaTab.Settings
): Promise<void> {
  const exporter = new alphaTab.exporter.Gp7Exporter();
  const bytes = exporter.export(
    alphaTabScore,
    settings ?? new alphaTab.Settings()
  );
  const baseName = sanitizeFileName(alphaTabScore.title || 'score');
  await saveBinaryFile(
    bytes,
    `${baseName}.gp`,
    'application/octet-stream',
    'gp'
  );
}

function ensureSvgViewBox(svg: string): string {
  if (/viewBox=/i.test(svg)) return svg;
  const wMatch = svg.match(/\bwidth="([\d.]+)(?:px)?"/i);
  const hMatch = svg.match(/\bheight="([\d.]+)(?:px)?"/i);
  if (!wMatch || !hMatch) return svg;
  const w = Number.parseFloat(wMatch[1]);
  const h = Number.parseFloat(hMatch[1]);
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return svg;
  return svg.replace(
    /<svg\b/i,
    `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMinYMin meet"`
  );
}

interface RenderedSvgChunk {
  y: number;
  height: number;
  svg: string;
}

/**
 * WYSIWYG A4 Vector PDF Exporter:
 * Uses the EXACT same logical width (BASE_PAGE_SHEET_WIDTH), scale (BASE_NOTATION_SCALE),
 * Design Mode systemsLayoutMode/displayScale, barline style, and `computeFolioPagination()`
 * page breaks as the live Folio Viewer so every line, bar width, and page break in the PDF
 * matches the editor 1:1.
 */
export async function exportAsPdf(
  score: alphaTab.model.Score,
  trackIndices: number[],
  systemsLayoutMode: alphaTab.SystemsLayoutMode = alphaTab.SystemsLayoutMode.Automatic,
  chordNotation: ChordNotationSystem = 'american'
): Promise<void> {
  const printScale = BASE_NOTATION_SCALE;
  const printSettings = new alphaTab.Settings();
  printSettings.core.engine = 'svg';
  printSettings.core.useWorkers = false;
  printSettings.core.enableLazyLoading = false;
  printSettings.display.layoutMode = alphaTab.LayoutMode.Page;
  printSettings.display.scale = printScale;
  printSettings.display.stretchForce = 1.2;
  printSettings.display.padding = getScaledAlphaTabPadding(1.0);
  printSettings.display.systemsLayoutMode = systemsLayoutMode;
  // Always force high-contrast paper theme (crisp black glyphs on white A4) + Inter fonts
  applyThemeResources(printSettings, 'paper');

  // Apply unified GP8 clean stylesheet & active chord notation matching the editor 1:1
  const hasExplicitDynamics = !score.stylesheet.hideDynamics;
  applyDefaultScoreStylesheet(score, hasExplicitDynamics);
  applyChordNotationToScore(score, chordNotation);

  // IMPORTANT: alphaTab SVG glyphs expect UNSCALED musicFontSize (34px) in `.at`
  // plus `dominant-baseline: alphabetic` — multiplying by printScale shrinks noteheads off their stems!
  const musicFontSizePx =
    printSettings.display.resources.engravingSettings.musicFontSize;

  const { chunks, systems, totalHeight } = await new Promise<{
    chunks: RenderedSvgChunk[];
    systems: SystemVerticalSpan[];
    totalHeight: number;
  }>((resolve) => {
    const renderedChunks: RenderedSvgChunk[] = [];
    const renderer = new alphaTab.rendering.ScoreRenderer(printSettings);
    // Exact same logical printable width & scale as the on-screen editor (1:1 line wrapping & bar widths!)
    renderer.width = BASE_PAGE_SHEET_WIDTH;

    renderer.partialLayoutFinished.on((r) => {
      renderer.renderResult(r.id);
    });
    renderer.partialRenderFinished.on((r) => {
      if (typeof r.renderResult === 'string' && r.renderResult.trim().length > 0) {
        renderedChunks.push({
          y: r.y,
          height: r.height,
          svg: enhanceChordDiagramSvgString(
            ensureSvgViewBox(r.renderResult),
            printScale
          ),
        });
      }
    });
    renderer.renderFinished.on((r) => {
      const spans: SystemVerticalSpan[] = [];
      const staffSystems = renderer.boundsLookup?.staffSystems ?? [];
      for (const sys of staffSystems) {
        const vb = sys.visualBounds ?? sys.realBounds;
        const rb = sys.realBounds ?? sys.visualBounds;
        if (!vb || !rb) continue;
        spans.push({
          top: Math.min(vb.y, rb.y),
          bottom: Math.max(vb.y + vb.h, rb.y + rb.h),
        });
      }
      renderedChunks.sort((a, b) => a.y - b.y);
      resolve({
        chunks: renderedChunks,
        systems: spans,
        totalHeight: r?.totalHeight ?? 0,
      });
    });
    renderer.renderScore(score, trackIndices);
  });

  if (chunks.length === 0) return;

  // Group SVG chunks into exact WYSIWYG A4 folios using the shared pagination algorithm
  const folios = computeFolioPagination(
    systems,
    totalHeight,
    BASE_PAGE_SHEET_WIDTH
  );
  const pagesChunks: RenderedSvgChunk[][] = folios.map(() => []);

  for (const chunk of chunks) {
    const midY = chunk.y + chunk.height * 0.5;
    let targetIdx = folios.length - 1;
    for (let i = 0; i < folios.length; i++) {
      const nextBreak =
        i + 1 < folios.length ? folios[i + 1].breakGapY : Infinity;
      if (midY < (nextBreak ?? Infinity)) {
        targetIdx = i;
        break;
      }
    }
    pagesChunks[targetIdx].push(chunk);
  }

  // Drop trailing empty folio if all chunks landed on earlier pages
  const nonEmptyPages = pagesChunks
    .map((pageChunks, idx) => ({ pageChunks, pageNumber: idx + 1 }))
    .filter((p) => p.pageChunks.length > 0);
  const totalPages = nonEmptyPages.length;

  const origin = window.location.origin;
  const docTitle = score.artist
    ? `${score.title || 'Partitura'} - ${score.artist}`
    : score.title || 'AlphaGuitar Partitura';

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = `${A4_WIDTH_MM}mm`;
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.style.visibility = 'hidden';
  document.body.appendChild(iframe);

  const printDoc = iframe.contentDocument;
  const printWin = iframe.contentWindow;
  if (!printDoc || !printWin) {
    document.body.removeChild(iframe);
    return;
  }

  const pagesHtml = nonEmptyPages
    .map(
      ({ pageChunks }, idx) => `
    <section class="pdf-page">
      <div class="pdf-content">
        ${pageChunks.map((c) => `<div class="print-chunk">${c.svg}</div>`).join('\n')}
      </div>
      <div class="pdf-footer">Página ${idx + 1} / ${totalPages}</div>
    </section>`
    )
    .join('\n');

  printDoc.open();
  printDoc.write(`<!doctype html>
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <title>${docTitle.replace(/</g, '&lt;')}</title>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&display=swap" rel="stylesheet" />
    <style>
      @font-face {
        font-family: "alphaTab";
        src: url("${origin}/font/Bravura.woff2") format("woff2"),
             url("${origin}/font/Bravura.woff") format("woff");
        font-weight: normal;
        font-style: normal;
      }
      @page {
        size: A4 portrait;
        margin: 0;
      }
      * {
        box-sizing: border-box;
      }
      html, body {
        margin: 0;
        padding: 0;
        background: #ffffff;
        color: #111827;
        font-family: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }
      .pdf-page {
        position: relative;
        width: ${A4_WIDTH_MM}mm;
        height: ${A4_HEIGHT_MM}mm;
        padding: ${A4_MARGIN_TOP_MM}mm ${A4_MARGIN_SIDE_MM}mm ${A4_MARGIN_BOTTOM_MM}mm ${A4_MARGIN_SIDE_MM}mm;
        overflow: hidden;
        page-break-after: always;
        break-after: page;
      }
      .pdf-page:last-child {
        page-break-after: auto;
        break-after: auto;
      }
      .pdf-content {
        width: 100%;
      }
      .at {
        font-family: "alphaTab", serif;
        speak: none;
        font-style: normal;
        font-weight: normal;
        font-variant: normal;
        text-transform: none;
        font-size: ${musicFontSizePx}px;
        line-height: 1;
        fill: #111827;
        overflow: visible !important;
      }
      .at-surface-svg text {
        dominant-baseline: alphabetic;
        white-space: pre;
      }
      .at-surface-svg text[style*="${CHORD_FRET_NUMBER_FONT_MARKER}"][text-anchor="middle"] {
        display: none;
      }
      .print-chunk {
        width: 100%;
      }
      svg.at-surface-svg {
        display: block;
        width: 100%;
        height: auto;
      }
      .pdf-footer {
        position: absolute;
        right: ${A4_MARGIN_SIDE_MM}mm;
        bottom: 6mm;
        font-size: 8.5pt;
        color: #64748b;
        font-family: "Inter", sans-serif;
      }
    </style>
  </head>
  <body>
    ${pagesHtml}
  </body>
</html>`);
  printDoc.close();

  // Wait for Bravura & Inter fonts to load inside the print iframe before invoking print dialog
  try {
    await printDoc.fonts.ready;
  } catch {
    // fallback if fonts API unavailable
  }
  await new Promise((r) => setTimeout(r, 180));

  const cleanup = () => {
    if (iframe.parentNode) {
      iframe.parentNode.removeChild(iframe);
    }
  };

  printWin.addEventListener('afterprint', cleanup, { once: true });
  printWin.focus();
  printWin.print();

  // Safety cleanup if browser doesn't fire afterprint
  setTimeout(cleanup, 60_000);
}
