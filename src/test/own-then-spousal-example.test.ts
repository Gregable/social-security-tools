import { describe, expect, it } from 'vitest';
import { MAX_YEAR } from '#lib/constants.ts';
import { Money } from '#lib/money.ts';
import { MonthDuration } from '#lib/month-time.ts';
import {
  claimingEarlyCost,
  EXAMPLE_COUPLE,
  exampleCouple,
  ownThenSpousal,
  ownThenSpousalRows,
} from '#lib/own-then-spousal-example.ts';

const ym = (d: MonthDuration) => [d.years(), d.modMonths()];
const years = (n: number) =>
  MonthDuration.initFromYearsMonths({ years: n, months: 0 });

/**
 * The guide renders these exact figures and writes prose around them. When
 * a constants update moves them, update the expectations and re-read the
 * prose in src/routes/guides/switch-to-spousal-benefits/+page.svelte
 * together.
 */
describe('exampleCouple', () => {
  const { chris, alex } = exampleCouple();

  it('follows a couple who turn 62 in the latest year the constants cover', () => {
    expect(chris.birthdate.ssaBirthYear()).toBe(MAX_YEAR - 62);
    expect(alex.birthdate.ssaBirthYear()).toBe(MAX_YEAR - 62);
  });

  it('has a full retirement age of 67, which the guide states in prose', () => {
    expect(ym(chris.normalRetirementAge())).toEqual([67, 0]);
  });

  /** The same two PIAs as the example in the spousal benefits guide. */
  it('has PIAs of $800 and $2,400, so the full spousal part is $400', () => {
    expect(EXAMPLE_COUPLE.chrisPia.string()).toBe('$800.00');
    expect(EXAMPLE_COUPLE.alexPia.string()).toBe('$2,400.00');
    expect(
      EXAMPLE_COUPLE.alexPia
        .div(2)
        .sub(EXAMPLE_COUPLE.chrisPia)
        .equals(Money.from(400))
    ).toBe(true);
  });
});

describe('ownThenSpousalRows', () => {
  const { chris, alex } = exampleCouple();
  const rows = ownThenSpousalRows(chris, alex);

  it('pins the table of what is paid by the age at which the spouse files', () => {
    expect(
      rows.map((r) => [
        r.spousalStartAge.years(),
        r.own.string(),
        r.spousalPart.string(),
        r.total.string(),
      ])
    ).toEqual([
      [62, '$560.00', '$260.00', '$820.00'],
      [63, '$560.00', '$280.00', '$840.00'],
      [64, '$560.00', '$300.00', '$860.00'],
      [65, '$560.00', '$333.00', '$893.00'],
      [66, '$560.00', '$366.00', '$926.00'],
      [67, '$560.00', '$400.00', '$960.00'],
      [70, '$560.00', '$400.00', '$960.00'],
    ]);
  });

  /** "Your own part never changes." */
  it('pays the same own benefit whenever the spouse files', () => {
    for (const row of rows) expect(row.own.equals(rows[0].own)).toBe(true);
  });

  /** "Stops growing at full retirement age." */
  it('has the same spousal part from full retirement age on', () => {
    const at = (age: number) =>
      rows.find((r) => r.spousalStartAge.years() === age);
    expect(at(67)?.spousalPart.string()).toBe(at(70)?.spousalPart.string());
  });
});

describe('ownThenSpousal', () => {
  const { chris, alex } = exampleCouple();

  it('pays $1,200, half the spouse PIA, when both parts start at 67', () => {
    const r = ownThenSpousal(chris, alex, years(67), years(67));
    expect(r.own.string()).toBe('$800.00');
    expect(r.spousalPart.string()).toBe('$400.00');
    expect(r.total.equals(EXAMPLE_COUPLE.alexPia.div(2))).toBe(true);
  });

  it('pays no spousal part when the own PIA is more than half the spouse PIA', () => {
    const higher = exampleCouple();
    higher.chris.setPia(Money.from(1300));
    const r = ownThenSpousal(higher.chris, higher.alex, years(62), years(67));
    // The guide's example: the reduced benefit is below $1,200, and the
    // comparison still uses the PIA.
    expect(r.own.string()).toBe('$910.00');
    expect(r.own.lessThan(EXAMPLE_COUPLE.alexPia.div(2))).toBe(true);
    expect(r.spousalPart.string()).toBe('$0.00');
  });

  it('rejects a spousal part that starts before the own claim', () => {
    expect(() => ownThenSpousal(chris, alex, years(64), years(62))).toThrow(
      /cannot start before/
    );
  });

  it('rejects an own claim past full retirement age', () => {
    expect(() => ownThenSpousal(chris, alex, years(68), years(70))).toThrow(
      /full retirement age/
    );
  });
});

describe('claimingEarlyCost', () => {
  const { chris, alex } = exampleCouple();

  it('costs $240 a month when the spouse files once Chris is 67', () => {
    const c = claimingEarlyCost(chris, alex, years(67));
    expect(c.early.total.string()).toBe('$960.00');
    expect(c.waiting.total.string()).toBe('$1,200.00');
    expect(c.monthlyCost.string()).toBe('$240.00');
    expect(c.receivedBeforeFra.string()).toBe('$33,600.00');
    expect(ym(c.evenAge)).toEqual([78, 8]);
  });

  it('costs $380 a month when the spouse has already filed', () => {
    const c = claimingEarlyCost(chris, alex, years(62));
    expect(c.early.total.string()).toBe('$820.00');
    expect(c.waiting.total.string()).toBe('$1,200.00');
    expect(c.monthlyCost.string()).toBe('$380.00');
    expect(c.receivedBeforeFra.string()).toBe('$49,200.00');
    expect(ym(c.evenAge)).toEqual([77, 10]);
  });

  it('handles only the two cases whose arithmetic it models', () => {
    expect(() => claimingEarlyCost(chris, alex, years(64))).toThrow(
      /62 or at full retirement age/
    );
  });
});
