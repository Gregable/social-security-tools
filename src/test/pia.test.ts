import { describe, expect, it, vi } from 'vitest';
import { benefitOnDateNominal } from '#lib/benefit-calculator.ts';
import { Birthdate } from '#lib/birthday.ts';
import { EarningRecord } from '#lib/earning-record.ts';
import { Money } from '#lib/money.ts';
import { MonthDate } from '#lib/month-time.ts';
import demo0 from '#lib/pastes/averagepaste.txt?raw';
import { applyColas, type PiaInput, PrimaryInsuranceAmount } from '#lib/pia.ts';
import { Recipient } from '#lib/recipient.ts';
import { parsePaste } from '#lib/ssa-parse.ts';

import * as constants from '../lib/constants';

describe('PrimaryInsuranceAmount with PiaInput', () => {
  it('calculates bend points from a plain object', () => {
    const input: PiaInput = {
      isPiaOnly: false,
      overridePia: null,
      indexingYear: () => 2017,
      birthdate: Birthdate.FromYMD(1957, 0, 2),
      monthlyIndexedEarnings: () => Money.from(0),
      isEligible: () => false,
    };
    const pia = new PrimaryInsuranceAmount(input);
    expect(pia.firstBendPoint().value()).toEqual(926);
    expect(pia.secondBendPoint().value()).toEqual(5583);
  });

  it('reproduces the 2027 bend points SSA published', () => {
    // https://www.ssa.gov/oact/cola/bendpoints.html: a worker first eligible
    // in 2027 indexes on the 2025 wage index.
    const input: PiaInput = {
      isPiaOnly: false,
      overridePia: null,
      indexingYear: () => 2025,
      birthdate: Birthdate.FromYMD(1965, 0, 15),
      monthlyIndexedEarnings: () => Money.from(0),
      isEligible: () => false,
    };
    const pia = new PrimaryInsuranceAmount(input);
    expect(pia.firstBendPoint().value()).toEqual(1340);
    expect(pia.secondBendPoint().value()).toEqual(8077);
  });

  it('calculates PIA from a plain object with earnings', () => {
    const input: PiaInput = {
      isPiaOnly: false,
      overridePia: null,
      indexingYear: () => 2017,
      birthdate: Birthdate.FromYMD(1957, 0, 2),
      monthlyIndexedEarnings: () => Money.from(3000),
      isEligible: () => true,
    };
    const pia = new PrimaryInsuranceAmount(input);
    // With AIME of $3000: 90% of $926 + 32% of ($3000-$926) = $833.4 + $663.68
    // = $1497.0 (floored to dime)
    expect(pia.primaryInsuranceAmountByBracket(0).value()).toEqual(833.4);
    expect(pia.primaryInsuranceAmountByBracket(1).value()).toEqual(663.68);
    expect(pia.primaryInsuranceAmountByBracket(2).value()).toEqual(0);
  });

  it('returns override PIA for PIA-only input', () => {
    const input: PiaInput = {
      isPiaOnly: true,
      overridePia: Money.from(1500),
      indexingYear: () => 2017,
      birthdate: Birthdate.FromYMD(1957, 0, 2),
      monthlyIndexedEarnings: () => Money.from(0),
      isEligible: () => true,
    };
    const pia = new PrimaryInsuranceAmount(input);
    expect(pia.primaryInsuranceAmount().value()).toEqual(1500);
  });
});

describe('Recipient', () => {
  it('calculates bendpoints', () => {
    const r = new Recipient();
    // Use Jan 2 rather than Jan 1 to avoid issues with "attaining an age" the
    // day before the birthday.
    r.birthdate = Birthdate.FromYMD(1957, 0, 2);

    expect(r.pia().firstBendPoint().value()).toEqual(926);
    expect(r.pia().secondBendPoint().value()).toEqual(5583);
  });

  it('calculates pia by bracket', () => {
    const r = new Recipient();
    r.birthdate = Birthdate.FromYMD(1950, 6, 1);
    r.earningsRecords = parsePaste(demo0);

    expect(r.pia().primaryInsuranceAmountByBracket(0).value()).toEqual(690.3);
    expect(r.pia().primaryInsuranceAmountByBracket(1).value()).toEqual(825.6);
    expect(r.pia().primaryInsuranceAmountByBracket(2).value()).toEqual(0);
    const sum: number = 690.3 + 825.6 + 0;
    expect(r.pia().primaryInsuranceAmountUnadjusted().value()).toEqual(sum);
  });

  it('calculates cola adjustments', () => {
    const r = new Recipient();
    r.birthdate = Birthdate.FromYMD(1950, 6, 1);
    r.earningsRecords = parsePaste(demo0);

    // There should be one adjustment per year from 2012 to MAX_COLA_YEAR.
    const adjustments = r.pia().colaAdjustments();
    expect(adjustments.length).toEqual(constants.MAX_COLA_YEAR - 2011);

    // Verify the first adjustment.
    expect(adjustments[0].year).toEqual(2012);
    expect(adjustments[0].cola).toEqual(1.7);
    expect(adjustments[0].start.value()).toEqual(1515.9);
    expect(adjustments[0].end.value()).toEqual(1541.6);

    // The last applied adjustment should end with the PIA.
    const appliedAdjustments = adjustments.filter((a) => a.applied);
    expect(
      appliedAdjustments[appliedAdjustments.length - 1].end.value()
    ).toEqual(r.pia().primaryInsuranceAmount().value());
  });

  it('calculates pia from AIME', () => {
    const r = new Recipient();
    r.birthdate = Birthdate.FromYMD(1950, 6, 1);
    r.earningsRecords = parsePaste(demo0);

    // Verify that piaFromAIME agrees with primaryInsuranceAmount using the
    // same AIME.
    expect(
      r.pia().piaFromAIME(r.monthlyIndexedEarnings().roundToDollar()).value()
    ).toEqual(r.pia().primaryInsuranceAmount().value());
  });
});

describe('primaryInsuranceAmount COLA cutoff (throughColaYear)', () => {
  // Born Sep 29, 1956 -> turns 62 in 2018, so COLAs 2018..present apply.
  const BIRTHDATE = Birthdate.FromYMD(1956, 8, 29);

  function earningsPia(): PrimaryInsuranceAmount {
    const r = new Recipient();
    r.birthdate = BIRTHDATE;
    r.earningsRecords = parsePaste(demo0);
    return r.pia();
  }

  it('default argument applies all COLAs through CURRENT_YEAR - 1', () => {
    const pia = earningsPia();
    expect(
      pia.primaryInsuranceAmount(constants.CURRENT_YEAR - 1).value()
    ).toEqual(pia.primaryInsuranceAmount().value());
  });

  it('a cutoff before age 62 applies no COLAs (equals unadjusted)', () => {
    const pia = earningsPia();
    const age62Year = BIRTHDATE.yearTurningSsaAge(62);
    expect(pia.primaryInsuranceAmount(age62Year - 1).value()).toEqual(
      pia.primaryInsuranceAmountUnadjusted().value()
    );
  });

  it('is monotonic non-decreasing as the cutoff year advances', () => {
    const pia = earningsPia();
    let prev = pia
      .primaryInsuranceAmount(BIRTHDATE.yearTurningSsaAge(62) - 1)
      .value();
    for (
      let year = BIRTHDATE.yearTurningSsaAge(62);
      year <= constants.CURRENT_YEAR - 1;
      year++
    ) {
      const current = pia.primaryInsuranceAmount(year).value();
      expect(current).toBeGreaterThanOrEqual(prev);
      prev = current;
    }
  });

  it('matches manual COLA application up to the cutoff year', () => {
    const pia = earningsPia();
    const cutoff = 2020;
    // Whole cents times whole tenths of a percent stays an exact integer.
    let cents = pia.primaryInsuranceAmountUnadjusted().cents();
    for (let year = BIRTHDATE.yearTurningSsaAge(62); year <= cutoff; year++) {
      if (constants.COLA[year] !== undefined) {
        const tenths = Math.round(constants.COLA[year] * 10);
        cents = Math.floor((cents * (1000 + tenths)) / 10000) * 10;
      }
    }
    expect(pia.primaryInsuranceAmount(cutoff).cents()).toEqual(cents);
  });

  it('excludes a COLA whose cutoff year has not been reached', () => {
    const pia = earningsPia();
    // 2024's COLA (effective for benefits starting Dec 2024) should be present
    // at cutoff 2024 but absent at cutoff 2023.
    expect(pia.primaryInsuranceAmount(2024).value()).toBeGreaterThan(
      pia.primaryInsuranceAmount(2023).value()
    );
  });

  it('ignores the cutoff for PIA-only recipients (returns the override)', () => {
    const r = new Recipient();
    r.birthdate = BIRTHDATE;
    r.setPia(Money.from(2000));
    const pia = r.pia();
    expect(pia.primaryInsuranceAmount(2019).value()).toEqual(2000);
    expect(pia.primaryInsuranceAmount().value()).toEqual(2000);
  });
});

describe('pendingColaAdjustment', () => {
  /** A worker who turned 62 in 2022, built from modules loaded on `date`. */
  async function workerOn(date: Date) {
    vi.useFakeTimers();
    vi.setSystemTime(date);
    vi.resetModules();
    try {
      const fresh = await import('#lib/max-earner.ts');
      const constantsNow = await import('#lib/constants.ts');
      return {
        currentYear: constantsNow.CURRENT_YEAR,
        maxColaYear: constantsNow.MAX_COLA_YEAR,
        pia: fresh.createMaxEarnerForBirthYear(1960).pia(),
      };
    } finally {
      vi.useRealTimers();
      vi.resetModules();
    }
  }

  it('reports the announced COLA that has not reached checks yet', async () => {
    // Between SSA's October announcement and January.
    const w = await workerOn(new Date(constants.MAX_COLA_YEAR, 9, 15));
    expect(w.currentYear).toBe(w.maxColaYear);
    const pending = w.pia.pendingColaAdjustment();
    expect(pending?.year).toBe(w.maxColaYear);
    expect(pending?.start.equals(w.pia.primaryInsuranceAmount())).toBe(true);
    expect(pending?.end.greaterThan(pending.start)).toBe(true);
  });

  it('reports nothing once that COLA is being paid', async () => {
    const w = await workerOn(new Date(constants.MAX_COLA_YEAR + 1, 0, 15));
    expect(w.pia.pendingColaAdjustment()).toBeNull();
  });

  /** A PIA-only recipient, built from modules loaded on `date`. */
  async function piaOnlyOn(date: Date) {
    vi.useFakeTimers();
    vi.setSystemTime(date);
    vi.resetModules();
    try {
      const { Recipient: FreshRecipient } = await import('#lib/recipient.ts');
      const { Birthdate: FreshBirthdate } = await import('#lib/birthday.ts');
      const { Money: FreshMoney } = await import('#lib/money.ts');
      const r = new FreshRecipient();
      r.birthdate = FreshBirthdate.FromYMD(1960, 3, 15);
      r.setPia(FreshMoney.from(2500));
      return r.pia();
    } finally {
      vi.useRealTimers();
      vi.resetModules();
    }
  }

  it('reports nothing for a provided PIA, which is already current', async () => {
    // Inside the pending window (October) and after it (January).
    for (const date of [
      new Date(constants.MAX_COLA_YEAR, 9, 15),
      new Date(constants.MAX_COLA_YEAR + 1, 0, 15),
    ]) {
      expect((await piaOnlyOn(date)).pendingColaAdjustment()).toBeNull();
    }
  });
});

// A COLA-adjusted amount that is not a multiple of $0.10 is decreased to the
// next lower one (42 U.S.C. 415(i)(2)(A)(ii)), so it is never rounded up to
// the cent first. https://github.com/Gregable/social-security-tools/issues/637
describe('COLA rounding within half a cent below a dime', () => {
  // Born 15 June 1961 with $32,000 of taxed earnings from 1990 through 2025.
  // SSA's Detailed Calculator 2026.2 gives an AIME of $4,510, a PIA of
  // $2,272.40 after the 2025 COLA and $2,019 a month filing in October 2026.
  function recipientFromIssue(): Recipient {
    const recipient = new Recipient();
    recipient.birthdate = Birthdate.FromYMD(1961, 5, 15);
    recipient.earningsRecords = Array.from(
      { length: 36 },
      (_, i) =>
        new EarningRecord({
          year: 1990 + i,
          taxedEarnings: Money.from(32000),
          taxedMedicareEarnings: Money.from(32000),
        })
    );
    return recipient;
  }

  it('floors the exact product in applyColas', () => {
    // 2210.60 * 1.028 = 2272.4968
    expect(applyColas(Money.from(2210.6), 2025, 2025).value()).toBe(2272.4);
  });

  it("matches SSA's PIA and benefit for a full record", () => {
    const recipient = recipientFromIssue();
    const october2026 = MonthDate.initFromYearsMonths({
      years: 2026,
      months: 9,
    });

    expect(recipient.monthlyIndexedEarnings().value()).toBe(4510);
    expect(recipient.pia().primaryInsuranceAmount(2025).value()).toBe(2272.4);
    expect(
      benefitOnDateNominal(recipient, october2026, october2026).value()
    ).toBe(2019);
  });

  it('shows the same amounts in the year by year breakdown', () => {
    const adjustment = recipientFromIssue()
      .pia()
      .colaAdjustments()
      .find((a) => a.year === 2025);

    expect(adjustment?.start.value()).toBe(2210.6);
    expect(adjustment?.end.value()).toBe(2272.4);
  });
});
