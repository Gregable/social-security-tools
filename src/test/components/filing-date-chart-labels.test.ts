import { describe, expect, it } from 'vitest';

import type { ChartLayout } from '#lib/components/chart-utils.ts';
import {
  fitsAbove,
  hoverPhase,
  lineLabel,
  lineLabelsCollide,
  overlaps,
} from '#lib/components/filing-date-chart-labels.ts';
import { MonthDate } from '#lib/month-time.ts';

// The chart area of this layout runs from y = 120 down to the $0 line at
// y = 412.
const layout: ChartLayout = {
  canvasWidth: 620,
  canvasHeight: 420,
  reservedLeft: 70,
  reservedTop: 120,
  reservedBottom: 8,
};

function month(years: number, months: number): MonthDate {
  return MonthDate.initFromYearsMonths({ years, months });
}

describe('hoverPhase', () => {
  const filingDate = month(2051, 9);

  it('is before-filing for a month earlier than the filing date', () => {
    expect(hoverPhase(filingDate, month(2051, 8))).toBe('before-filing');
  });

  it('is filing-month for the filing date itself', () => {
    expect(hoverPhase(filingDate, month(2051, 9))).toBe('filing-month');
  });

  it('is after-filing for a month later than the filing date', () => {
    expect(hoverPhase(filingDate, month(2051, 10))).toBe('after-filing');
  });
});

describe('lineLabel', () => {
  it('ends at the same height whatever the length of the text', () => {
    const short = lineLabel(300, 60, layout);
    const long = lineLabel(300, 150, layout);
    expect(long.bounds.top).toBe(short.bounds.top);
    expect(long.bounds.bottom - short.bounds.bottom).toBe(90);
  });

  it('keeps a month and year within the band under the slider', () => {
    expect(lineLabel(300, 60, layout).bounds.bottom).toBeLessThanOrEqual(
      layout.reservedTop
    );
  });

  it('is centered on its line', () => {
    const { bounds } = lineLabel(300, 60, layout);
    expect(bounds.left).toBeLessThan(300);
    expect(bounds.right).toBeGreaterThan(300);
  });
});

describe('fitsAbove', () => {
  const label = lineLabel(300, 150, layout);

  it('accepts a label that ends well above what is beneath it', () => {
    expect(fitsAbove(label, label.bounds.bottom + 24)).toBe(true);
  });

  it('rejects a label that would crowd what is beneath it', () => {
    expect(fitsAbove(label, label.bounds.bottom + 23)).toBe(false);
  });
});

describe('lineLabelsCollide', () => {
  it('is true whenever the labels of the two lines would overlap', () => {
    for (const distance of [0, 5, 10, 17]) {
      const a = lineLabel(300, 60, layout);
      const b = lineLabel(300 + distance, 60, layout);
      expect(overlaps(a.bounds, b.bounds)).toBe(true);
      expect(lineLabelsCollide(300, 300 + distance)).toBe(true);
    }
  });

  it('is also true for labels less than 3px apart, but not for 3px', () => {
    // Each label is 18px thick, so lines 18px apart have labels that touch.
    expect(lineLabelsCollide(300, 318)).toBe(true);
    expect(lineLabelsCollide(300, 320)).toBe(true);
    expect(lineLabelsCollide(300, 321)).toBe(false);
  });

  it('does not depend on which line is on the left', () => {
    expect(lineLabelsCollide(320, 300)).toBe(true);
    expect(lineLabelsCollide(321, 300)).toBe(false);
  });
});
