/**
 * Single source of truth for A4 Page View & PDF Export WYSIWYG layout parity.
 *
 * Both the on-screen folio viewer (`TabViewport` / `alphaTabBridge`) and `exportAsPdf`
 * use these exact proportions and the same `computeFolioPagination()` algorithm so:
 * - Every bar width (`displayScale`) and bars-per-line (`systemsLayout`) matches 1:1
 * - Every page break lands between the exact same staff systems in the viewer and PDF
 * - Generous A4 top/bottom margins prevent staves from ever hugging the bottom edge of a folio
 */

/** Base alphaTab notation scale at 100% UI zoom (matches compact GP8 density) */
export const BASE_NOTATION_SCALE = 0.75;

/** Logical printable width (px) at 100% UI zoom */
export const BASE_PAGE_SHEET_WIDTH = 940;

/** Horizontal outer padding added around the printable area on screen (left + right) */
export const PAGE_HORIZONTAL_CHROME_PX = 76;

/** A4 physical page dimensions (mm) & comfortable print margins */
export const A4_WIDTH_MM = 210;
export const A4_HEIGHT_MM = 297;
export const A4_MARGIN_TOP_MM = 14;
export const A4_MARGIN_BOTTOM_MM = 18;
export const A4_MARGIN_SIDE_MM = 12;

export const A4_PRINTABLE_WIDTH_MM = A4_WIDTH_MM - A4_MARGIN_SIDE_MM * 2; // 186mm
export const A4_PRINTABLE_HEIGHT_MM =
  A4_HEIGHT_MM - A4_MARGIN_TOP_MM - A4_MARGIN_BOTTOM_MM; // 265mm

/**
 * Content height ratio inside the 265mm A4 printable area (`258 / 186 ≈ 1.387`),
 * leaving a safe 7mm cushion above the bottom page footer so the exact same systems
 * fit on each page in the live Editor (at every zoom) and in the exported PDF.
 */
export const A4_CONTENT_HEIGHT_RATIO = 258 / A4_PRINTABLE_WIDTH_MM;

/**
 * Scaled alphaTab internal canvas padding `[left, top, right, bottom]` so `totalHeight / width`
 * stays mathematically invariant (to 4 decimal places!) across every zoom level AND PDF export.
 */
export function getScaledAlphaTabPadding(zoom: number): [number, number, number, number] {
  const z = Math.max(0.5, zoom);
  const hPad = Math.round(14 * z);
  const vPad = Math.round(10 * z);
  return [hPad, vPad, hPad, vPad];
}

/** Full A4 outer height-to-width aspect ratio (297 / 210 ≈ 1.4142) */
export const A4_OUTER_ASPECT_RATIO = A4_HEIGHT_MM / A4_WIDTH_MM;

/** Visual desk gap (px) separating consecutive full A4 folios in Page Mode */
export const FOLIO_DESK_GAP_PX = 28;

/** Top content margin (px) inside Page 2+ folios (matches Page 1 top breathing room) */
export const FOLIO_TOP_MARGIN_PX = 24;

/**
 * Marker font family added to `NotationElement.ChordDiagramFretboardNumbers` so CSS can hide
 * the redundant top fret numbers (`text-anchor="middle"`) while keeping `x`, `o`, and left-side
 * `firstFret > 1` position labels visible in both the live Editor and exported PDF.
 */
export const CHORD_FRET_NUMBER_FONT_MARKER = 'ag-chord-fret-num';

/** Original Bravura U+E858 (`fretboardFilledCircle`) unscaled height in alphaTab */
const CHORD_DOT_ORIG_HEIGHT = 5.076;
/** Bold, crisp unscaled dot radius inside our 12×14 chord diagram grid (~2.6x area of default) */
const CHORD_DOT_RADIUS_UNSCALED = 4.1;
/** Proportional scale boost for `x` (U+E859) and `o` (U+E85A) above chord diagrams */
const CHORD_XO_SCALE_BOOST = 1.28;
const CHORD_X_ORIG_HEIGHT = 5.364;
const CHORD_O_ORIG_HEIGHT = 5.076;

const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * Enhances chord diagram SVG strings (used by PDF export):
 * - Replaces tiny SMuFL `&#59480;` dots with larger, crisp vector `<circle>` dots centered on the string/fret.
 * - Proportionally scales `&#59481;` (`x`) and `&#59482;` (`o`) above the nut.
 */
export function enhanceChordDiagramSvgString(svg: string, scale: number): string {
  if (
    !svg.includes('&#59480;') &&
    !svg.includes('&#59481;') &&
    !svg.includes('&#59482;')
  ) {
    return svg;
  }

  const s = Math.max(0.2, scale);
  const dotR = Number((CHORD_DOT_RADIUS_UNSCALED * s).toFixed(3));
  const dotHalfOrigH = (CHORD_DOT_ORIG_HEIGHT * s) / 2;

  return svg.replace(
    /<g\s+transform="translate\(\s*([-\d.]+)[,\s]+([-\d.]+)\s*\)"([^>]*)class="at"([^>]*)>\s*<text([^>]*)>&#(59480|59481|59482);<\/text>\s*<\/g>/g,
    (
      match,
      xStr: string,
      yStr: string,
      gPre: string,
      gPost: string,
      textAttrs: string,
      code: string
    ) => {
      const x = Number.parseFloat(xStr);
      const y = Number.parseFloat(yStr);
      if (!Number.isFinite(x) || !Number.isFinite(y)) return match;

      if (code === '59480') {
        const fillMatch =
          textAttrs.match(/fill="([^"]+)"/) ??
          (gPre + gPost).match(/fill="([^"]+)"/);
        const fill = fillMatch ? fillMatch[1] : '#000000';
        const cy = Number((y - dotHalfOrigH).toFixed(3));
        return `<circle cx="${x}" cy="${cy}" r="${dotR}" fill="${fill}" />`;
      }

      const origH = code === '59481' ? CHORD_X_ORIG_HEIGHT : CHORD_O_ORIG_HEIGHT;
      const newY = Number(
        (y + ((CHORD_XO_SCALE_BOOST - 1) * origH * s) / 2).toFixed(3)
      );
      const boostedAttrs = textAttrs.replace(
        /font-size:\s*([\d.]+)%/,
        (_m, pct: string) => {
          const val = Number.parseFloat(pct);
          return Number.isFinite(val)
            ? `font-size: ${(val * CHORD_XO_SCALE_BOOST).toFixed(2)}%`
            : _m;
        }
      );
      return `<g transform="translate(${x} ${newY})"${gPre}class="at"${gPost}><text${boostedAttrs}>&#${code};</text></g>`;
    }
  );
}

/**
 * Enhances chord diagrams directly in the live alphaTab DOM container (idempotent, matches PDF 1:1):
 * - Replaces tiny `\uE858` (`&#59480;`) dots with larger crisp vector `<circle>` dots.
 * - Proportionally scales `\uE859` (`x`) and `\uE85A` (`o`).
 */
export function enhanceChordDiagramDotsInElement(
  container: HTMLElement | null,
  scale: number
): void {
  if (!container) return;
  const s = Math.max(0.2, scale);
  const dotR = CHORD_DOT_RADIUS_UNSCALED * s;
  const dotHalfOrigH = (CHORD_DOT_ORIG_HEIGHT * s) / 2;

  const textNodes = container.querySelectorAll<SVGTextElement>('g.at > text');
  for (const textEl of textNodes) {
    const ch = textEl.textContent;
    if (ch !== '\uE858' && ch !== '\uE859' && ch !== '\uE85A') continue;
    if (textEl.dataset.agChordEnhanced === '1') continue;

    const g = textEl.parentElement;
    if (!g) continue;
    const tf = g.getAttribute('transform') ?? '';
    const m = tf.match(/translate\(\s*([-\d.]+)[,\s]+([-\d.]+)\s*\)/);
    if (!m) continue;
    const x = Number.parseFloat(m[1]);
    const y = Number.parseFloat(m[2]);
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;

    if (ch === '\uE858') {
      const fill =
        textEl.getAttribute('fill') || g.getAttribute('fill') || '#000000';
      const circle = document.createElementNS(SVG_NS, 'circle');
      circle.setAttribute('cx', String(x));
      circle.setAttribute('cy', (y - dotHalfOrigH).toFixed(3));
      circle.setAttribute('r', dotR.toFixed(3));
      circle.setAttribute('fill', fill);
      circle.setAttribute('data-ag-chord-dot', '1');
      g.replaceWith(circle);
    } else {
      const origH = ch === '\uE859' ? CHORD_X_ORIG_HEIGHT : CHORD_O_ORIG_HEIGHT;
      const newY = y + ((CHORD_XO_SCALE_BOOST - 1) * origH * s) / 2;
      g.setAttribute('transform', `translate(${x} ${newY.toFixed(3)})`);
      const styleAttr = textEl.getAttribute('style') ?? '';
      const updatedStyle = styleAttr.replace(
        /font-size:\s*([\d.]+)%/,
        (_m, pct: string) => {
          const val = Number.parseFloat(pct);
          return Number.isFinite(val)
            ? `font-size: ${(val * CHORD_XO_SCALE_BOOST).toFixed(2)}%`
            : _m;
        }
      );
      if (updatedStyle !== styleAttr) {
        textEl.setAttribute('style', updatedStyle);
      }
      textEl.dataset.agChordEnhanced = '1';
    }
  }
}

export interface SystemVerticalSpan {
  top: number;
  bottom: number;
}

export interface PageFolioSlice {
  pageNumber: number;
  totalPages: number;
  /** Y coordinate (in shifted visual space) where this full A4 folio card starts */
  top: number;
  /** Full A4 height of this folio card */
  height: number;
  /** Original unshifted alphaTab Y where this page's content begins (used to assign chunks/systems) */
  contentStartY: number;
  /** Original unshifted alphaTab Y where the next page begins (null on last page) */
  breakGapY: number | null;
  /** Vertical pixel shift applied to all DOM partials & BoundsLookup entries on this page */
  shiftY: number;
}

/**
 * Computes the exact A4 folio height (outer card height at the current zoom)
 * and printable content budget per folio for a given printable width in pixels.
 */
export function getA4MetricsForPrintableWidth(printableWidthPx: number): {
  outerWidthPx: number;
  outerFolioHeightPx: number;
  maxContentHeightPx: number;
} {
  const safePrintableW = Math.max(300, printableWidthPx);
  const outerWidthPx = Math.round(safePrintableW + PAGE_HORIZONTAL_CHROME_PX);
  const outerFolioHeightPx = Math.round(outerWidthPx * A4_OUTER_ASPECT_RATIO);
  const maxContentHeightPx = Math.round(safePrintableW * A4_CONTENT_HEIGHT_RATIO);
  return {
    outerWidthPx,
    outerFolioHeightPx,
    maxContentHeightPx,
  };
}

/**
 * Shared WYSIWYG pagination algorithm used by BOTH the live Folio Viewer and `exportAsPdf`.
 *
 * Every folio has real full A4 height (`outerFolioHeightPx`) with generous bottom margin above
 * `Página X / N`, separated by a crisp `FOLIO_DESK_GAP_PX` desk gap. `shiftY` records the exact
 * vertical pixel offset needed to place Page 2+ systems neatly at the top margin of their folio.
 */
export function computeFolioPagination(
  systems: readonly SystemVerticalSpan[],
  contentHeight: number,
  printableWidthPx: number
): PageFolioSlice[] {
  const { outerFolioHeightPx, maxContentHeightPx } =
    getA4MetricsForPrintableWidth(printableWidthPx);

  if (systems.length === 0) {
    return [
      {
        pageNumber: 1,
        totalPages: 1,
        top: 0,
        height: Math.max(outerFolioHeightPx, contentHeight + 64),
        contentStartY: 0,
        breakGapY: null,
        shiftY: 0,
      },
    ];
  }

  const rawPages: Array<{
    contentStartY: number;
    firstSystemTopY: number;
    contentEndY: number;
    breakGapY: number | null;
  }> = [];

  let currentStartY = 0;
  let currentFirstSysTop = systems[0].top;
  let prevBottom = 0;
  let systemsOnPage = 0;

  for (const sys of systems) {
    if (
      systemsOnPage > 0 &&
      sys.bottom > currentStartY + maxContentHeightPx
    ) {
      const breakY = Math.round((prevBottom + sys.top) / 2);
      rawPages.push({
        contentStartY: currentStartY,
        firstSystemTopY: currentFirstSysTop,
        contentEndY: breakY,
        breakGapY: breakY,
      });
      currentStartY = breakY;
      currentFirstSysTop = sys.top;
      systemsOnPage = 0;
    }

    prevBottom = Math.max(prevBottom, sys.bottom);
    systemsOnPage++;
  }

  rawPages.push({
    contentStartY: currentStartY,
    firstSystemTopY: currentFirstSysTop,
    contentEndY: Math.max(prevBottom + 56, contentHeight + 32),
    breakGapY: null,
  });

  const totalPages = rawPages.length;
  const result: PageFolioSlice[] = [];
  let cursorCardTop = 0;

  for (let i = 0; i < totalPages; i++) {
    const p = rawPages[i];
    const usedContentHeight = p.contentEndY - p.contentStartY;
    const cardHeight = Math.max(
      outerFolioHeightPx,
      usedContentHeight + (i === 0 ? 64 : FOLIO_TOP_MARGIN_PX + 64)
    );

    // Page 1 sits at natural Y=0; Page 2+ shifts its systems cleanly down to the top margin of its full A4 card
    const shiftY =
      i === 0
        ? 0
        : Math.round(cursorCardTop + FOLIO_TOP_MARGIN_PX - p.firstSystemTopY);

    result.push({
      pageNumber: i + 1,
      totalPages,
      top: cursorCardTop,
      height: cardHeight,
      contentStartY: p.contentStartY,
      breakGapY: i === 0 ? null : rawPages[i - 1].breakGapY,
      shiftY,
    });

    cursorCardTop += cardHeight + FOLIO_DESK_GAP_PX;
  }

  return result;
}

