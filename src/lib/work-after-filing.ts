/**
 * How working after filing changes a benefit in ways the filing date charts
 * do not show. The charts count every year of earnings from the first month
 * and pay every month. In fact:
 *
 * - Social Security counts a year's earnings from the following January, so
 *   the benefit starts lower and rises.
 * - Before normal retirement age the earnings test withholds payments, and
 *   the benefit is raised at that age to make up for them.
 */

import { benefitOnDateNominal } from './benefit-calculator';
import { EARNINGS_TEST_LIMITS, MAX_EARNINGS_TEST_YEAR } from './constants';
import { EarningRecord } from './earning-record';
import { earningsTest } from './earnings-test';
import { Money } from './money';
import { type MonthDate, MonthDuration } from './month-time';
import { Recipient } from './recipient';

export interface WorkAfterFiling {
  /** The benefit the chart shows for the filing month. */
  readonly shownBenefit: Money;
  /**
   * The benefit from the earnings counted when filing, or null if those do
   * not carry enough work credits for one.
   */
  readonly startingBenefit: Money | null;
  /** Months from filing until normal retirement age, 0 if filing later. */
  readonly monthsBeforeNra: number;
  /** About how many of those months' payments would be withheld. */
  readonly withheldMonths: number;
}

const MIN_EARNINGS_TEST_YEAR = Math.min(
  ...Object.keys(EARNINGS_TEST_LIMITS).map(Number)
);

/**
 * Describes the effects of working after filing, or returns null if there are
 * none to describe.
 *
 * Only earnings in a year after the filing year count as working after
 * filing. Someone with earnings in the filing year itself may well have
 * stopped before they filed.
 */
export function workAfterFiling(
  recipient: Recipient,
  filingDate: MonthDate
): WorkAfterFiling | null {
  if (recipient.isPiaOnly) return null;
  if (!isFilingAge(recipient, filingDate)) return null;

  const worksAfterFiling = allEarnings(recipient).some(
    (record) =>
      record.year > filingDate.year() && record.taxedEarnings.value() > 0
  );
  if (!worksAfterFiling) return null;

  const shownBenefit = benefitOnDateNominal(recipient, filingDate, filingDate);
  if (shownBenefit.value() === 0) return null;

  const monthsBeforeNra = Math.max(
    0,
    recipient.normalRetirementDate().subtractDate(filingDate).asMonths()
  );
  const atFiling = withEarningsBefore(recipient, filingDate.year());
  if (!atFiling.isEligible()) {
    return {
      shownBenefit,
      startingBenefit: null,
      monthsBeforeNra,
      withheldMonths: 0,
    };
  }

  const startingBenefit = benefitOnDateNominal(
    atFiling,
    filingDate,
    filingDate
  );
  const withheldMonths = countWithheldMonths(
    recipient,
    filingDate,
    startingBenefit
  );
  if (withheldMonths === 0 && !startingBenefit.lessThan(shownBenefit)) {
    return null;
  }
  return { shownBenefit, startingBenefit, monthsBeforeNra, withheldMonths };
}

/** A filing date can briefly be left over from another recipient. */
function isFilingAge(recipient: Recipient, filingDate: MonthDate): boolean {
  const minimumAge = MonthDuration.initFromYearsMonths({
    years: 62,
    months: 0,
  });
  return !recipient.birthdate.ageAtSsaDate(filingDate).lessThan(minimumAge);
}

function allEarnings(recipient: Recipient): EarningRecord[] {
  return [...recipient.earningsRecords, ...recipient.futureEarningsRecords];
}

/**
 * The same worker, with only the earnings of the years before `year`. The
 * records are copies, because indexing marks the ones it is given.
 */
function withEarningsBefore(recipient: Recipient, year: number): Recipient {
  const result = new Recipient();
  result.birthdate = recipient.birthdate;
  result.earningsRecords = allEarnings(recipient)
    .filter((record) => record.year < year)
    .map((record) => new EarningRecord(record));
  return result;
}

/**
 * The payments the earnings test would withhold before normal retirement age.
 *
 * An estimate: it assumes even pay through each year, for which the monthly
 * test of the first year gives the same result, and an unchanged monthly
 * benefit. Later years use the latest published limits, in today's dollars.
 * Years before the limits on record use the earliest of those, which is too
 * high for them, but it is too late to choose a filing date that far back.
 */
function countWithheldMonths(
  recipient: Recipient,
  filingDate: MonthDate,
  monthlyBenefit: Money
): number {
  const nra = recipient.normalRetirementDate();
  const earnings = allEarnings(recipient);
  let withheld = 0;
  for (let year = filingDate.year(); year <= nra.year(); year++) {
    const firstMonth = year === filingDate.year() ? filingDate.monthIndex() : 0;
    const endMonth = year === nra.year() ? nra.monthIndex() : 12;
    if (endMonth <= firstMonth) continue;

    const annualEarnings = earnings
      .filter((record) => record.year === year)
      .reduce((sum, record) => sum.plus(record.taxedEarnings), Money.zero());
    const amounts = {
      year: Math.min(
        MAX_EARNINGS_TEST_YEAR,
        Math.max(MIN_EARNINGS_TEST_YEAR, year)
      ),
      monthlyBenefit,
    };
    const { checksWithheld } =
      year === nra.year()
        ? earningsTest({
            ...amounts,
            period: 'fraYear',
            fraMonthIndex: endMonth,
            earnings: annualEarnings.times(endMonth / 12),
          })
        : earningsTest({
            ...amounts,
            period: 'underFra',
            earnings: annualEarnings,
          });
    withheld += Math.min(checksWithheld, endMonth - firstMonth);
  }
  return withheld;
}
