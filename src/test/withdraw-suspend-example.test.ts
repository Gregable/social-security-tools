import { describe, expect, it } from 'vitest';
import { MAX_YEAR } from '$lib/constants';
import { MonthDuration } from '$lib/month-time';
import {
  EXAMPLE_PIA,
  exampleRetiree,
  suspension,
  suspensionRows,
  suspensionWithSpouse,
  WITHDRAWAL_WINDOW_MONTHS,
  withdrawal,
  withdrawalRows,
  withdrawOrSuspend,
} from '$lib/withdraw-suspend-example';

const age = (years: number, months = 0) =>
  MonthDuration.initFromYearsMonths({ years, months });
const ym = (d: MonthDuration) => [d.years(), d.modMonths()];

describe('exampleRetiree', () => {
  it('reaches full retirement age in the latest year the constants cover', () => {
    expect(exampleRetiree().birthdate.yearTurningSsaAge(67)).toBe(MAX_YEAR);
  });

  it('has a full retirement age of exactly 67', () => {
    expect(ym(exampleRetiree().normalRetirementAge())).toEqual([67, 0]);
  });

  it('carries the example PIA unchanged', () => {
    expect(
      exampleRetiree().pia().primaryInsuranceAmount().equals(EXAMPLE_PIA)
    ).toBe(true);
  });
});

/**
 * The guide renders these exact figures and writes prose around them. When
 * a constants update moves them, update these tables and re-read the prose
 * in withdraw-or-suspend-benefits/+page.svelte together.
 */
describe('withdrawal', () => {
  it('claimed at 62, nine months in: $15,750 to repay', () => {
    const w = withdrawal(exampleRetiree(), age(62), 9);
    expect(w.monthlyBenefit.string()).toBe('$1,750.00');
    // The guide says the benefit at 62 is 70% of the full benefit.
    expect(w.monthlyBenefit.cents() / EXAMPLE_PIA.cents()).toBe(0.7);
    expect(w.repayment.string()).toBe('$15,750.00');
    expect(w.benefitAtFullRetirementAge.string()).toBe('$2,500.00');
    expect(w.benefitAtSeventy.string()).toBe('$3,100.00');
  });

  it('nothing is owed when no payment has been made', () => {
    expect(withdrawal(exampleRetiree(), age(62), 0).repayment.string()).toBe(
      '$0.00'
    );
  });

  it('tabulates repayment by months of benefits received', () => {
    const rows = withdrawalRows(exampleRetiree(), age(62));
    expect(rows.map((r) => r.monthsReceived)).toEqual([3, 6, 9, 12]);
    expect(rows.map((r) => r.repayment.string())).toEqual([
      '$5,250.00',
      '$10,500.00',
      '$15,750.00',
      '$21,000.00',
    ]);
  });

  it('rejects more months than the withdrawal window allows', () => {
    expect(WITHDRAWAL_WINDOW_MONTHS).toBe(12);
    expect(() => withdrawal(exampleRetiree(), age(62), 13)).toThrow(
      /12 months/
    );
    expect(() => withdrawal(exampleRetiree(), age(62), -1)).toThrow(
      /12 months/
    );
    expect(() => withdrawal(exampleRetiree(), age(62), 1.5)).toThrow(
      /12 months/
    );
  });

  it('rejects a claim before 62', () => {
    expect(() => withdrawal(exampleRetiree(), age(61, 11), 3)).toThrow(/62/);
  });
});

describe('suspension', () => {
  it('claimed at 62, suspended from 67 to 70: $1,750 becomes $2,170', () => {
    const s = suspension(exampleRetiree(), age(62), age(67), age(70));
    expect(s.monthsSuspended).toBe(36);
    expect(s.benefitBefore.string()).toBe('$1,750.00');
    expect(s.benefitAfter.string()).toBe('$2,170.00');
    expect(s.forgone.string()).toBe('$63,000.00');
    expect(s.monthlyGain.string()).toBe('$420.00');
    expect(s.payback.time.asMonths()).toBe(150);
    expect(ym(s.payback.age)).toEqual([82, 6]);
  });

  it('credits are a percentage of the reduced benefit, not of the PIA', () => {
    // 36 months at two-thirds of 1% is 24%. On the reduced $1,750 that is
    // $420; on the $2,500 PIA it would have been $600. The guide's "86.8%
    // of the full benefit" is 70% x 124%.
    const s = suspension(exampleRetiree(), age(62), age(67), age(70));
    expect(s.monthlyGain.cents()).toBe(s.benefitBefore.cents() * 0.24);
    expect(s.benefitAfter.cents() / EXAMPLE_PIA.cents()).toBeCloseTo(0.868, 6);
  });

  it('claimed at full retirement age, suspended from 68 to 70: $2,500 becomes $2,900', () => {
    const s = suspension(exampleRetiree(), age(67), age(68), age(70));
    expect(s.monthsSuspended).toBe(24);
    expect(s.benefitBefore.string()).toBe('$2,500.00');
    expect(s.benefitAfter.string()).toBe('$2,900.00');
    expect(s.forgone.string()).toBe('$60,000.00');
    expect(s.monthlyGain.string()).toBe('$400.00');
    expect(s.payback.time.asMonths()).toBe(150);
    expect(ym(s.payback.age)).toEqual([82, 6]);
  });

  it('credits earned before a late claim are kept and added to', () => {
    // Claimed at 68 with 12 credits ($2,700), then 12 more while suspended.
    const s = suspension(exampleRetiree(), age(68), age(69), age(70));
    expect(s.benefitBefore.string()).toBe('$2,700.00');
    expect(s.benefitAfter.string()).toBe('$2,900.00');
  });

  it('tabulates one, two and three years of suspension from 67', () => {
    const rows = suspensionRows(exampleRetiree(), age(62));
    expect(rows.map((r) => ym(r.restartAge))).toEqual([
      [68, 0],
      [69, 0],
      [70, 0],
    ]);
    expect(rows.map((r) => r.benefitAfter.string())).toEqual([
      '$1,890.00',
      '$2,030.00',
      '$2,170.00',
    ]);
    expect(rows.map((r) => r.forgone.string())).toEqual([
      '$21,000.00',
      '$42,000.00',
      '$63,000.00',
    ]);
    // The guide says the payback is the same 12 and a half years however
    // long the suspension runs.
    expect(rows.map((r) => r.payback.time.asMonths())).toEqual([150, 150, 150]);
    expect(rows.map((r) => ym(r.payback.age))).toEqual([
      [80, 6],
      [81, 6],
      [82, 6],
    ]);
  });

  it('rejects a suspension that starts before full retirement age', () => {
    expect(() =>
      suspension(exampleRetiree(), age(62), age(66, 11), age(70))
    ).toThrow(/full retirement age/);
  });

  it('rejects a suspension that runs past 70', () => {
    expect(() =>
      suspension(exampleRetiree(), age(62), age(67), age(70, 1))
    ).toThrow(/70/);
  });

  it('rejects a suspension that starts before the claim or ends before it starts', () => {
    expect(() =>
      suspension(exampleRetiree(), age(68), age(67, 6), age(70))
    ).toThrow(/after the claim/);
    expect(() =>
      suspension(exampleRetiree(), age(62), age(68), age(68))
    ).toThrow(/at least one month/);
  });
});

describe('suspensionWithSpouse', () => {
  it('a spouse on the record more than doubles what the household gives up', () => {
    const s = suspensionWithSpouse(exampleRetiree(), age(62), age(67), age(70));
    expect(s.spousalBenefit.string()).toBe('$1,250.00');
    expect(s.householdForgone.string()).toBe('$108,000.00');
    expect(s.own.monthlyGain.string()).toBe('$420.00');
    expect(s.payback.time.asMonths()).toBe(258);
    expect(ym(s.payback.age)).toEqual([91, 6]);
  });
});

describe('withdrawOrSuspend', () => {
  it('claimed at 67, eight months in: repaying $20,000 buys $134 a month more at 70', () => {
    const c = withdrawOrSuspend(exampleRetiree(), age(67), 8);
    expect(c.withdrawal.repayment.string()).toBe('$20,000.00');
    expect(ym(c.suspension.suspendAge)).toEqual([67, 8]);
    expect(c.suspension.benefitAfter.string()).toBe('$2,966.00');
    expect(c.withdrawal.benefitAtSeventy.string()).toBe('$3,100.00');
    expect(c.monthlyDifference.string()).toBe('$134.00');
    expect(c.payback.time.asMonths()).toBe(150);
    expect(ym(c.payback.age)).toEqual([82, 6]);
  });

  it('rejects a claim before full retirement age, when only withdrawal is open', () => {
    expect(() => withdrawOrSuspend(exampleRetiree(), age(62), 8)).toThrow(
      /full retirement age/
    );
  });
});
