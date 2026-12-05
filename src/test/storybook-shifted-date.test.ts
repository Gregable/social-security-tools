import { describe, expect, it } from 'vitest';
import { shiftedDate } from '../../.storybook/shifted-date';

// A fixed instant well away from the real clock, so a test that accidentally
// reads the real date fails loudly.
const START = new Date(2026, 6, 15, 12, 0, 0).getTime();

describe('shiftedDate', () => {
  it('starts "now" at the given instant', () => {
    const ShiftedDate = shiftedDate(Date, START);
    expect(Math.abs(ShiftedDate.now() - START)).toBeLessThan(1000);
    expect(Math.abs(new ShiftedDate().getTime() - START)).toBeLessThan(1000);
  });

  it('reports the shifted month and year', () => {
    const now = new (shiftedDate(Date, START))();
    expect(now.getFullYear()).toBe(2026);
    expect(now.getMonth()).toBe(6);
  });

  it('keeps time moving forward from the start', async () => {
    const ShiftedDate = shiftedDate(Date, START);
    const first = ShiftedDate.now();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(ShiftedDate.now()).toBeGreaterThan(first);
  });

  it('leaves dates built from explicit arguments unchanged', () => {
    const ShiftedDate = shiftedDate(Date, START);
    expect(new ShiftedDate(0).getTime()).toBe(0);
    expect(new ShiftedDate(1990, 0, 2).getTime()).toBe(
      new Date(1990, 0, 2).getTime()
    );
    expect(new ShiftedDate('2000-03-04T00:00:00Z').toISOString()).toBe(
      '2000-03-04T00:00:00.000Z'
    );
  });

  it('keeps the static parsers and instanceof working', () => {
    const ShiftedDate = shiftedDate(Date, START);
    expect(ShiftedDate.UTC(2000, 0, 1)).toBe(Date.UTC(2000, 0, 1));
    expect(ShiftedDate.parse('2000-01-01T00:00:00Z')).toBe(
      Date.parse('2000-01-01T00:00:00Z')
    );
    expect(new ShiftedDate()).toBeInstanceOf(Date);
  });

  it('lets subclasses construct with the shifted "now"', () => {
    class Sub extends shiftedDate(Date, START) {
      label(): string {
        return 'sub';
      }
    }
    const sub = new Sub();
    expect(sub).toBeInstanceOf(Sub);
    expect(sub.label()).toBe('sub');
    expect(Math.abs(sub.getTime() - START)).toBeLessThan(1000);
  });

  it('returns a string from Date() called without new, like the real one', () => {
    const ShiftedDate = shiftedDate(Date, START);
    // Called as a function, Date returns the current time as a string.
    const asString = (ShiftedDate as unknown as () => string)();
    expect(typeof asString).toBe('string');
    expect(asString).toContain('2026');
  });

  it('does not change the global Date', () => {
    shiftedDate(Date, START);
    expect(Math.abs(Date.now() - START)).toBeGreaterThan(60_000);
  });
});
