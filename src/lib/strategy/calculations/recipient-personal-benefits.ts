import { benefitOnDateOptimized } from '#lib/benefit-calculator.ts';
import { fullCreditsDate } from '#lib/delayed-credits.ts';
import type { Money } from '#lib/money.ts';
import { type MonthDate, MonthDuration } from '#lib/month-time.ts';
import type { Recipient } from '#lib/recipient.ts';
import { BenefitPeriod, BenefitType } from './benefit-period.js';

/**
 * Sums the total benefit amount from an array of BenefitPeriod objects.
 *
 * @param {BenefitPeriod[]} periods - An array of BenefitPeriod objects
 * @returns {number} Total benefit amount in cents across all periods
 */
export function sumBenefitPeriods(periods: BenefitPeriod[]): number {
  let totalCents = 0;
  for (const period of periods) {
    const durationMonths =
      period.endDate.subtractDate(period.startDate).asMonths() + 1;
    totalCents += period.amount.cents() * durationMonths;
  }
  return totalCents;
}

/**
 * Calculates the total sum of personal benefits a recipient would receive
 * between their filing date and final date.
 *
 * Instead of iterating through each month, this function calculates total
 * months in each period and multiplies by the appropriate benefit amount,
 * significantly improving performance.
 *
 * @param {Recipient} recipient - The Social Security benefit recipient
 * @param {MonthDate} filingDate - The date when the recipient files for
 *                                 benefits
 * @param {MonthDate} finalDate - The final date to calculate benefits through
 * @param {BenefitPeriod[]} periods - Array to append benefit periods to
 * @param {number} recipientIndex - Index of the recipient (0 or 1)
 */
export function PersonalBenefitPeriods(
  recipient: Recipient,
  filingDate: MonthDate,
  finalDate: MonthDate,
  periods: BenefitPeriod[],
  recipientIndex: number
): void {
  if (finalDate.lessThan(filingDate)) return;

  // The personal benefit is only one of 3 values at any given date:
  //  1) $0 prior to filing
  //  2) Benefit until the last delayed credits arrive (see fullCreditsDate and
  //     https://ssa.tools/guides/delayed-january-bump)
  //  3) Benefit for the rest of the time.
  // Working out these values and when they change avoids a loop over months,
  // which is a significant performance improvement.
  const addPeriod = (
    amount: Money,
    startDate: MonthDate,
    endDate: MonthDate
  ) => {
    const period = new BenefitPeriod();
    period.benefitType = BenefitType.Personal;
    period.recipientIndex = recipientIndex;
    period.amount = amount;
    period.startDate = startDate;
    period.endDate = endDate;
    periods.push(period);
  };

  // The first amount might be less than the eventual amount in the case of
  // delayed filing.
  const firstAmount = benefitOnDateOptimized(recipient, filingDate, filingDate);
  const creditsDate = fullCreditsDate(recipient, filingDate);
  const fullAmount = benefitOnDateOptimized(recipient, filingDate, creditsDate);
  if (creditsDate.greaterThan(finalDate) || fullAmount.equals(firstAmount)) {
    addPeriod(firstAmount, filingDate, finalDate);
    return;
  }
  // Periods include their last month.
  addPeriod(
    firstAmount,
    filingDate,
    creditsDate.subtractDuration(new MonthDuration(1))
  );
  addPeriod(fullAmount, creditsDate, finalDate);
}
