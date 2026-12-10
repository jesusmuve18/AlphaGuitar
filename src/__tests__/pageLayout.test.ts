import { describe, expect, it } from 'vitest';
import {
  BASE_NOTATION_SCALE,
  BASE_PAGE_SHEET_WIDTH,
  FOLIO_DESK_GAP_PX,
  FOLIO_TOP_MARGIN_PX,
  computeFolioPagination,
  enhanceChordDiagramSvgString,
  getA4MetricsForPrintableWidth,
  getScaledAlphaTabPadding,
} from '../core/notation/pageLayout';

describe('WYSIWYG A4 Folio Pagination', () => {
  it('gives single-page songs full A4 height with zero shift', () => {
    const systems = [
      { top: 140, bottom: 340 },
      { top: 360, bottom: 560 },
    ];
    const folios = computeFolioPagination(systems, 600, BASE_PAGE_SHEET_WIDTH);
    const { outerFolioHeightPx } = getA4MetricsForPrintableWidth(BASE_PAGE_SHEET_WIDTH);

    expect(folios).toHaveLength(1);
    expect(folios[0].pageNumber).toBe(1);
    expect(folios[0].totalPages).toBe(1);
    expect(folios[0].top).toBe(0);
    expect(folios[0].height).toBe(outerFolioHeightPx);
    expect(folios[0].shiftY).toBe(0);
    expect(folios[0].breakGapY).toBeNull();
  });

  it('breaks multi-page songs between systems with real A4 bottom margin, desk gap, and exact shiftY', () => {
    // 6 systems (~210px tall each, 20px gap) starting below song header at y=160
    const systems = [
      { top: 160, bottom: 360 },
      { top: 380, bottom: 580 },
      { top: 600, bottom: 800 },
      { top: 820, bottom: 1020 },
      { top: 1040, bottom: 1240 },
      { top: 1260, bottom: 1460 }, // crosses maxContentHeightPx (~1304px) -> Page 2
    ];
    const folios = computeFolioPagination(systems, 1500, BASE_PAGE_SHEET_WIDTH);

    expect(folios).toHaveLength(2);

    // Page 1 has generous A4 bottom margin below System 5 (1240px)
    expect(folios[0].pageNumber).toBe(1);
    expect(folios[0].top).toBe(0);
    expect(folios[0].shiftY).toBe(0);
    expect(folios[0].height - systems[4].bottom).toBeGreaterThan(150);

    // Page 2 starts after exact desk gap and places System 6 at FOLIO_TOP_MARGIN_PX
    expect(folios[1].pageNumber).toBe(2);
    expect(folios[1].top).toBe(folios[0].height + FOLIO_DESK_GAP_PX);
    expect(folios[1].breakGapY).toBe(1250);
    expect(systems[5].top + folios[1].shiftY).toBe(
      folios[1].top + FOLIO_TOP_MARGIN_PX
    );
  });

  it('breaks at the exact same system index across 75%, 100%, and 125% zoom', () => {
    const baseSystems = [
      { top: 160, bottom: 360 },
      { top: 380, bottom: 580 },
      { top: 600, bottom: 800 },
      { top: 820, bottom: 1020 },
      { top: 1040, bottom: 1240 },
      { top: 1260, bottom: 1460 },
    ];

    for (const zoom of [0.75, 1.0, 1.25]) {
      const scaledSystems = baseSystems.map((s) => ({
        top: Math.round(s.top * zoom),
        bottom: Math.round(s.bottom * zoom),
      }));
      const folios = computeFolioPagination(
        scaledSystems,
        Math.round(1500 * zoom),
        Math.round(BASE_PAGE_SHEET_WIDTH * zoom)
      );
      expect(folios).toHaveLength(2);
      // System 5 stays on Page 1; System 6 moves to Page 2
      expect(scaledSystems[4].bottom).toBeLessThan(folios[1].breakGapY!);
      expect(scaledSystems[5].top).toBeGreaterThan(folios[1].breakGapY!);
    }
  });

  it('scales alphaTab padding proportionally with zoom', () => {
    expect(getScaledAlphaTabPadding(1.0)).toEqual([14, 10, 14, 10]);
    expect(getScaledAlphaTabPadding(0.75)).toEqual([11, 8, 11, 8]);
    expect(getScaledAlphaTabPadding(1.5)).toEqual([21, 15, 21, 15]);
  });

  it('enlarges chord diagram dots into centered vector circles and boosts x/o symbols', () => {
    const sampleSvg =
      '<svg class="at-surface-svg">' +
      '<g transform="translate(451.125 22.26)" class="at" ><text style="font-size: 75%; stroke:none" fill="#0F172A" text-anchor="middle">&#59481;</text></g>' +
      '<g transform="translate(458.625 22.15)" class="at" ><text style="font-size: 75%; stroke:none" fill="#0F172A" text-anchor="middle">&#59482;</text></g>' +
      '<g transform="translate(481.5 33.7785)" class="at" ><text style="font-size: 75%; stroke:none" fill="#0F172A" text-anchor="middle">&#59480;</text></g>' +
      '</svg>';

    const out = enhanceChordDiagramSvgString(sampleSvg, BASE_NOTATION_SCALE);
    // Dot replaced with crisp larger <circle> preserving fill and exact cell center
    expect(out).not.toContain('&#59480;');
    expect(out).toContain(
      '<circle cx="481.5" cy="31.875" r="3.075" fill="#0F172A" />'
    );
    // X and O preserved and scaled up proportionally (75% * 1.28 = 96.00%)
    expect(out).toContain('&#59481;');
    expect(out).toContain('&#59482;');
    expect(out).toContain('font-size: 96.00%');
  });
});

