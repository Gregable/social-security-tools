import { describe, expect, it } from 'vitest';

import { Birthdate } from '#lib/birthday.ts';
import type { ChartLayout } from '#lib/components/chart-utils.ts';
import { renderYearVerticalLines } from '#lib/components/combined-chart-renderer.ts';
import { Recipient } from '#lib/recipient.ts';
import { asCanvasContext, recordingContext } from './recording-context';

const layout: ChartLayout = {
  canvasWidth: 620,
  canvasHeight: 500,
  reservedLeft: 70,
  reservedTop: 200,
  reservedBottom: 8,
};

/** A recipient born on the 21st of a month, where January is month 1. */
function recipientBorn(year: number, month: number): Recipient {
  const recipient = new Recipient();
  recipient.birthdate = Birthdate.FromYMD(year, month - 1, 21);
  return recipient;
}

describe('renderYearVerticalLines', () => {
  function render(recipient: Recipient, spouse: Recipient) {
    const ctx = recordingContext();
    renderYearVerticalLines(asCanvasContext(ctx), recipient, spouse, layout);
    return ctx;
  }

  it.each([
    ['the older person is the recipient', [1965, 9], [1967, 4]],
    ['the older person is the spouse', [1967, 4], [1965, 9]],
    ['both turn 62 in the same year', [1965, 9], [1965, 12]],
    ['the axis starts in January', [1965, 1], [1967, 4]],
    ['the axis is compressed over a large age gap', [1950, 9], [1970, 9]],
  ] as Array<[string, [number, number], [number, number]]>)(
    'keeps year lines out of the dollar label area when %s',
    (_name, recipientBirth, spouseBirth) => {
      const ctx = render(
        recipientBorn(...recipientBirth),
        recipientBorn(...spouseBirth)
      );
      const xs = ctx.moveTos.map(([x]) => x);
      expect(xs.length).toBeGreaterThan(0);
      expect(Math.min(...xs)).toBeGreaterThanOrEqual(layout.reservedLeft);
    }
  );

  it('starts with the first January on the axis', () => {
    // The older person turns 62 in September 2027, where the axis starts.
    const ctx = render(recipientBorn(1965, 9), recipientBorn(1967, 4));
    expect(ctx.fillTexts[0]).toBe('2028');
    expect(ctx.fillTexts).not.toContain('2027');
    expect(ctx.fillTexts.at(-1)).toBe('2038');
  });

  it('draws a line where the axis starts if that is a January', () => {
    const ctx = render(recipientBorn(1965, 1), recipientBorn(1967, 4));
    expect(ctx.fillTexts[0]).toBe('2027');
    expect(ctx.moveTos[0][0]).toBe(layout.reservedLeft);
  });

  it('marks the year the younger person turns 62 inside a compressed gap', () => {
    // The gap runs from September 2020 to September 2032.
    const ctx = render(recipientBorn(1950, 9), recipientBorn(1970, 9));
    expect(ctx.fillTexts).toContain('2020');
    expect(ctx.fillTexts).not.toContain('2021');
    expect(ctx.fillTexts).not.toContain('2031');
    expect(ctx.fillTexts.filter((text) => text === '2032')).toHaveLength(1);
    expect(ctx.fillTexts).toContain('2033');
  });
});
