import { describe, expect, it } from 'vitest';

import { benefitOnDateNominal } from '#lib/benefit-calculator.ts';
import { Birthdate } from '#lib/birthday.ts';
import {
  CURRENT_YEAR,
  EARNINGS_TEST_LIMITS,
  MAX_EARNINGS_TEST_YEAR,
} from '#lib/constants.ts';
import { EarningRecord } from '#lib/earning-record.ts';
import { Money } from '#lib/money.ts';
import { type MonthDate, MonthDuration } from '#lib/month-time.ts';
import { Recipient } from '#lib/recipient.ts';
import { workAfterFiling } from '#lib/work-after-filing.ts';

// The worker turns 63 in July of this year, after the last published limits,
// and reaches normal retirement age, 67, in July four years later.
const FILING_YEAR = Math.max(CURRENT_YEAR, MAX_EARNINGS_TEST_YEAR) + 1;
const LIMIT = EARNINGS_TEST_LIMITS[MAX_EARNINGS_TEST_YEAR].underFra.value();

interface Career {
  /** Years worked before the current year. */
  pastYears?: number;
  /** Pay in each of those years. */
  pastPay?: number;
  /** Pay from the filing year on, by year. */
  payAfter: number;
  lastYear: number;
}

function worker({
  pastYears = 25,
  pastPay = 40000,
  payAfter,
  lastYear,
}: Career): Recipient {
  const recipient = new Recipient();
  recipient.birthdate = Birthdate.FromYMD(FILING_YEAR - 63, 6, 2);
  recipient.earningsRecords = Array.from({ length: pastYears }, (_, i) => {
    const wage = Money.from(pastPay);
    return new EarningRecord({
      year: CURRENT_YEAR - pastYears + i,
      taxedEarnings: wage,
      taxedMedicareEarnings: wage,
    });
  });
  const records: Array<{ year: number; wage: Money }> = [];
  for (let year = CURRENT_YEAR; year <= lastYear; year++) {
    const wage = year < FILING_YEAR ? 40000 : payAfter;
    records.push({ year, wage: Money.from(wage) });
  }
  recipient.setCustomFutureEarnings(records);
  return recipient;
}

function atAge(recipient: Recipient, years: number): MonthDate {
  return recipient.birthdate.dateAtSsaAge(
    MonthDuration.initFromYearsMonths({ years, months: 0 })
  );
}

/** The benefit at 63 of someone who stops work before the filing year. */
function benefitWithoutLaterWork(): Money {
  const recipient = worker({ payAfter: 0, lastYear: FILING_YEAR - 1 });
  const filing = atAge(recipient, 63);
  return benefitOnDateNominal(recipient, filing, filing);
}

describe('workAfterFiling', () => {
  it('is null when work stops before or during the filing year', () => {
    for (const lastYear of [FILING_YEAR - 1, FILING_YEAR]) {
      const recipient = worker({ payAfter: 90000, lastYear });
      expect(workAfterFiling(recipient, atAge(recipient, 63))).toBeNull();
    }
  });

  it('is null when the years after filing have no pay', () => {
    const recipient = worker({ payAfter: 0, lastYear: FILING_YEAR + 5 });
    expect(workAfterFiling(recipient, atAge(recipient, 63))).toBeNull();
  });

  it('is null for a recipient entered by PIA', () => {
    const recipient = new Recipient();
    recipient.birthdate = Birthdate.FromYMD(1965, 6, 2);
    recipient.setPia(Money.from(2000));
    expect(workAfterFiling(recipient, atAge(recipient, 63))).toBeNull();
  });

  it('is null for a date before the recipient can file', () => {
    const recipient = worker({ payAfter: 90000, lastYear: FILING_YEAR + 5 });
    expect(workAfterFiling(recipient, atAge(recipient, 61))).toBeNull();
  });

  it('starts from the earnings before the filing year', () => {
    const recipient = worker({ payAfter: 20000, lastYear: FILING_YEAR + 5 });
    const filing = atAge(recipient, 63);
    const effects = workAfterFiling(recipient, filing);
    expect(effects?.startingBenefit?.value()).toBe(
      benefitWithoutLaterWork().value()
    );
    expect(effects?.shownBenefit.value()).toBe(
      benefitOnDateNominal(recipient, filing, filing).value()
    );
    expect(effects?.shownBenefit.value()).toBeGreaterThan(
      benefitWithoutLaterWork().value()
    );
  });

  it('withholds nothing from pay at the limit', () => {
    const recipient = worker({ payAfter: LIMIT, lastYear: FILING_YEAR + 5 });
    const effects = workAfterFiling(recipient, atAge(recipient, 63));
    expect(effects?.withheldMonths).toBe(0);
    expect(effects?.monthsBeforeNra).toBe(48);
  });

  it('withholds a payment for each benefit owed over the limit', () => {
    // $1 for every $2 over the limit: four payments a year. The filing year
    // and three full years are charged; the year of normal retirement age has
    // a higher limit.
    const pay = LIMIT + 2 * 4 * benefitWithoutLaterWork().value();
    const recipient = worker({ payAfter: pay, lastYear: FILING_YEAR + 5 });
    const effects = workAfterFiling(recipient, atAge(recipient, 63));
    expect(effects?.withheldMonths).toBe(16);
  });

  it('withholds no more than the payments of each year', () => {
    // Everything through December before the year of normal retirement age,
    // where half a year of this pay is under the higher limit.
    const recipient = worker({ payAfter: 100000, lastYear: FILING_YEAR + 5 });
    const effects = workAfterFiling(recipient, atAge(recipient, 63));
    expect(effects?.withheldMonths).toBe(42);
  });

  it('withholds nothing when filing at normal retirement age or later', () => {
    const recipient = worker({ payAfter: 100000, lastYear: FILING_YEAR + 9 });
    for (const age of [67, 68]) {
      const effects = workAfterFiling(recipient, atAge(recipient, age));
      expect(effects?.withheldMonths).toBe(0);
      expect(effects?.monthsBeforeNra).toBe(0);
    }
  });

  it('has no starting benefit without enough credits when filing', () => {
    const recipient = worker({
      pastYears: 5,
      payAfter: 40000,
      lastYear: FILING_YEAR + 8,
    });
    expect(recipient.isEligible()).toBe(true);
    const effects = workAfterFiling(recipient, atAge(recipient, 63));
    expect(effects?.startingBenefit).toBeNull();
    expect(effects?.withheldMonths).toBe(0);
  });

  it('withholds nothing when filing later in the year of that age', () => {
    const recipient = worker({ payAfter: 100000, lastYear: FILING_YEAR + 9 });
    const filing = atAge(recipient, 67).addDuration(new MonthDuration(3));
    const effects = workAfterFiling(recipient, filing);
    expect(effects?.withheldMonths).toBe(0);
    expect(effects?.monthsBeforeNra).toBe(0);
  });

  describe('with 36 earlier years of higher pay', () => {
    const career = { pastYears: 36, pastPay: 90000, lastYear: FILING_YEAR + 5 };

    it('is null when the later pay changes nothing', () => {
      const recipient = worker({ ...career, payAfter: 5000 });
      expect(workAfterFiling(recipient, atAge(recipient, 63))).toBeNull();
    });

    it('still withholds payments when the benefit is unchanged', () => {
      const recipient = worker({ ...career, payAfter: 40000 });
      const effects = workAfterFiling(recipient, atAge(recipient, 63));
      expect(effects?.withheldMonths).toBeGreaterThan(0);
      expect(effects?.startingBenefit?.value()).toBe(
        effects?.shownBenefit.value()
      );
    });
  });

  it('estimates filing dates before the first limits on record', () => {
    const recipient = worker({ payAfter: 0, lastYear: CURRENT_YEAR });
    recipient.birthdate = Birthdate.FromYMD(1958, 6, 2);
    const effects = workAfterFiling(recipient, atAge(recipient, 62));
    expect(effects?.withheldMonths).toBeGreaterThan(0);
  });

  it('is null for someone who never has enough credits', () => {
    const recipient = worker({
      pastYears: 2,
      payAfter: 40000,
      lastYear: FILING_YEAR + 1,
    });
    expect(recipient.isEligible()).toBe(false);
    expect(workAfterFiling(recipient, atAge(recipient, 63))).toBeNull();
  });

  it('leaves the recipient as it was', () => {
    // More than 35 years, so that which of them count depends on the rest.
    const recipient = worker({
      pastYears: 36,
      payAfter: 100000,
      lastYear: FILING_YEAR + 5,
    });
    const snapshot = () => ({
      pia: recipient.pia().primaryInsuranceAmount().cents(),
      records: [
        ...recipient.earningsRecords,
        ...recipient.futureEarningsRecords,
      ].map((record) => [record.year, record.isTop35EarningsYear]),
    });
    const before = snapshot();
    workAfterFiling(recipient, atAge(recipient, 63));
    expect(snapshot()).toEqual(before);
  });
});
