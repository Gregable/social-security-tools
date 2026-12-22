/**
 * The guide renders these exact figures and writes prose around them. The
 * PIAs are fixed, so the annual constants update should not move anything
 * here; a failure means a benefit rule, a rounding rule, or the example
 * itself changed. Update the expectations and re-read the prose in
 * src/routes/guides/switch-to-spousal-benefits/+page.svelte together, and in
 * src/routes/guides/spousal-benefits/+page.svelte, which types the same
 * couple's figures by hand.
 */

import { describe, expect, it } from 'vitest';
import { benefitAtAge, spousalBenefitOnDate } from '#lib/benefit-calculator.ts';
import { MAX_YEAR } from '#lib/constants.ts';
import { Money } from '#lib/money.ts';
import { MonthDuration } from '#lib/month-time.ts';
import {
  type ClaimingEarlyCost,
  claimingEarlyCost,
  EXAMPLE_COUPLE,
  exampleCouple,
  ownThenSpousal,
  ownThenSpousalRows,
} from '#lib/own-then-spousal-example.ts';
import { Recipient } from '#lib/recipient.ts';

const ym = (d: MonthDuration) => [d.years(), d.modMonths()];
const years = (n: number) =>
  MonthDuration.initFromYearsMonths({ years: n, months: 0 });

const { chris, alex } = exampleCouple();
const halfOfAlex = EXAMPLE_COUPLE.alexPia.div(2);
const fullSpousalPart = halfOfAlex.sub(EXAMPLE_COUPLE.chrisPia);

describe('exampleCouple', () => {
  it('follows a couple of the same age who turn 62 in the latest year', () => {
    expect(chris.birthdate.ssaBirthYear()).toBe(MAX_YEAR - 62);
    expect(alex.birthdate.dateAtSsaAge(years(62)).toString()).toBe(
      chris.birthdate.dateAtSsaAge(years(62)).toString()
    );
  });

  it('has a full retirement age of exactly 67, which the guide prints as whole years', () => {
    expect(ym(chris.normalRetirementAge())).toEqual([67, 0]);
  });

  it('has PIAs of $800 and $2,400, so the full spousal part is $400', () => {
    expect(EXAMPLE_COUPLE.chrisPia.string()).toBe('$800.00');
    expect(EXAMPLE_COUPLE.alexPia.string()).toBe('$2,400.00');
    expect(fullSpousalPart.string()).toBe('$400.00');
  });
});

describe('ownThenSpousalRows', () => {
  const rows = ownThenSpousalRows(chris, alex);

  it('pins the table by the claimant age at which the spouse files', () => {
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

  /** The guide: "Chris's own part stays at $560 in every row." */
  it('pays the same own benefit whenever the spouse files', () => {
    for (const row of rows) expect(row.own.equals(rows[0].own)).toBe(true);
  });

  /** The guide: the spousal part "stops growing at 67". */
  it('has the same spousal part from full retirement age on', () => {
    const at = (age: number) =>
      rows.find((r) => r.spousalStartAge.years() === age);
    expect(at(67)?.spousalPart.string()).toBe(at(70)?.spousalPart.string());
  });

  /** The guide: early, the two together are "less than half" of the PIA. */
  it('totals less than half of the spouse PIA after any early claim', () => {
    for (const row of rows) expect(row.total.lessThan(halfOfAlex)).toBe(true);
    const oneMonthEarly = MonthDuration.initFromYearsMonths({
      years: 66,
      months: 11,
    });
    const barelyEarly = ownThenSpousal(chris, alex, oneMonthEarly, years(67));
    expect(barelyEarly.total.lessThan(halfOfAlex)).toBe(true);
  });
});

describe('ownThenSpousal', () => {
  it('pays $1,200, half the spouse PIA, when both parts start at 67', () => {
    const r = ownThenSpousal(chris, alex, years(67), years(67));
    expect(r.own.string()).toBe('$800.00');
    expect(r.spousalPart.string()).toBe('$400.00');
    expect(r.total.equals(halfOfAlex)).toBe(true);
  });

  /**
   * The guide says that delayed credits are subtracted from the spousal
   * part, leaving the total at half of the spouse's PIA. Read a year after
   * filing, when every credit has been added.
   */
  it.each([68, 70])(
    'still totals $1,200 for an own claim at %i',
    (claimAge) => {
      const claimDate = chris.birthdate.dateAtSsaAge(years(claimAge));
      const own = benefitAtAge(chris, years(claimAge));
      const spousalPart = spousalBenefitOnDate(
        chris,
        alex,
        claimDate,
        claimDate,
        claimDate.addDuration(MonthDuration.OneYear())
      );
      expect(own.greaterThan(EXAMPLE_COUPLE.chrisPia)).toBe(true);
      expect(own.plus(spousalPart).equals(halfOfAlex)).toBe(true);
    }
  );

  /**
   * The guide types this example by hand: a $1,300 PIA pays $910 at 62,
   * below half of the spouse's PIA, and still nothing is added.
   */
  it('pays no spousal part when the own PIA is more than half the spouse PIA', () => {
    const higher = exampleCouple();
    higher.chris.setPia(Money.from(1300));
    const r = ownThenSpousal(higher.chris, higher.alex, years(62), years(67));
    expect(r.own.string()).toBe('$910.00');
    expect(r.own.lessThan(halfOfAlex)).toBe(true);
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
  const filesLater = claimingEarlyCost(chris, alex, years(67));
  const alreadyFiled = claimingEarlyCost(chris, alex, years(62));

  it('costs $240 a month when the spouse files once Chris is 67', () => {
    expect(filesLater.early.total.string()).toBe('$960.00');
    expect(filesLater.waiting.total.string()).toBe('$1,200.00');
    expect(filesLater.monthlyCost.string()).toBe('$240.00');
    expect(filesLater.receivedBeforeFra.string()).toBe('$33,600.00');
    expect(ym(filesLater.evenAge)).toEqual([78, 8]);
  });

  it('costs $380 a month when the spouse has already filed', () => {
    expect(alreadyFiled.early.total.string()).toBe('$820.00');
    expect(alreadyFiled.waiting.total.string()).toBe('$1,200.00');
    expect(alreadyFiled.monthlyCost.string()).toBe('$380.00');
    expect(alreadyFiled.receivedBeforeFra.string()).toBe('$49,200.00');
    expect(ym(alreadyFiled.evenAge)).toEqual([77, 10]);
  });

  /** The guide: "only Chris's own part is reduced", against "both parts are". */
  it('reduces only the own part when the spouse files later', () => {
    expect(filesLater.early.own.lessThan(EXAMPLE_COUPLE.chrisPia)).toBe(true);
    expect(filesLater.early.spousalPart.equals(fullSpousalPart)).toBe(true);
    expect(alreadyFiled.early.own.lessThan(EXAMPLE_COUPLE.chrisPia)).toBe(true);
    expect(alreadyFiled.early.spousalPart.lessThan(fullSpousalPart)).toBe(true);
  });

  /**
   * The guide's row label says waiting "has caught up" at this age. Adds up
   * the payments due before `age`, independently of the formula.
   */
  it.each<[string, ClaimingEarlyCost]>([
    ['files later', filesLater],
    ['has already filed', alreadyFiled],
  ])('waiting catches up at the printed age when the spouse %s', (_name, c) => {
    const lead = (ageMonths: number): Money => {
      let early = Money.zero();
      let waiting = Money.zero();
      for (let month = 62 * 12; month < ageMonths; month++) {
        const spousalStarted = month >= c.early.spousalStartAge.asMonths();
        early = early.plus(spousalStarted ? c.early.total : c.early.own);
        if (month >= 67 * 12) waiting = waiting.plus(c.waiting.total);
      }
      return waiting.sub(early);
    };
    const evenMonths = c.evenAge.asMonths();
    expect(lead(evenMonths).value()).toBeGreaterThanOrEqual(0);
    expect(lead(evenMonths - 1).value()).toBeLessThan(0);
  });

  it('handles only the two cases whose arithmetic it models', () => {
    expect(() => claimingEarlyCost(chris, alex, years(64))).toThrow(
      /62 or at full retirement age/
    );
  });
});

/**
 * The divorced spouse guide types this example by hand: a $900 PIA against
 * a former spouse's $2,400, both parts claimed at 62.
 */
describe('divorced spouse guide example', () => {
  it('pays $825 at 62: $630 own and $195 as a divorced spouse', () => {
    const claimant = new Recipient();
    claimant.birthdate = chris.birthdate;
    claimant.setPia(Money.from(900));
    const r = ownThenSpousal(claimant, alex, years(62), years(62));
    expect(r.own.string()).toBe('$630.00');
    expect(r.spousalPart.string()).toBe('$195.00');
    expect(r.total.string()).toBe('$825.00');
  });
});
