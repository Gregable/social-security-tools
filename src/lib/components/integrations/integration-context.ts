/**
 * Shared context class for integration Report End components.
 * Provides common functionality for determining higher/lower earners
 * and their filing dates based on recipient and spouse data.
 */

import { get } from 'svelte/store';
import {
  allBenefitsOnDate,
  benefitOnDate,
  higherEarningsThan,
  spousalBenefitOnDate,
} from '#lib/benefit-calculator.ts';
import { recipientFilingDate, spouseFilingDate } from '#lib/context.ts';
import { Money } from '#lib/money.ts';
import { type MonthDate, MonthDuration } from '#lib/month-time.ts';
import type { Recipient } from '#lib/recipient.ts';

/** A spousal benefit and the month it begins. */
export interface SpousalBenefitInfo {
  /**
   * Positive monthly spousal benefit in today's dollars, truncated to the
   * dollar, as payable a year after startDate.
   */
  readonly monthlyBenefit: Money;
  /** The later of the two spouses' filing months. */
  readonly startDate: MonthDate;
}

/**
 * Context class for integration components that need to work with
 * recipient/spouse pairs and their filing dates.
 */
export class IntegrationContext {
  private _recipient: Recipient;
  private _spouse: Recipient | null;

  /**
   * @param spouse The spouse, or null or undefined if there is none. Svelte
   *   gives `$spouse` as undefined when the `spouse` store prop is null, so
   *   both mean "no spouse" and are stored as null.
   */
  constructor(recipient: Recipient, spouse: Recipient | null | undefined) {
    this._recipient = recipient;
    this._spouse = spouse ?? null;
  }

  /**
   * Returns the recipient.
   */
  get recipient(): Recipient {
    return this._recipient;
  }

  /**
   * Returns the spouse (or null if there is no spouse).
   */
  get spouse(): Recipient | null {
    return this._spouse;
  }

  /**
   * Returns the higher earner between recipient and spouse.
   * If there is no spouse, returns the recipient (single-user case).
   * If there is a spouse, returns whichever has higher earnings.
   */
  higherEarner(): Recipient {
    if (this._spouse === null) {
      return this._recipient;
    }
    return higherEarningsThan(this._recipient, this._spouse)
      ? this._recipient
      : this._spouse;
  }

  /**
   * Returns the lower earner between recipient and spouse.
   * Returns null if there is no spouse (single-user case).
   */
  lowerEarner(): Recipient | null {
    if (this._spouse === null) {
      return null;
    }
    return higherEarningsThan(this._recipient, this._spouse)
      ? this._spouse
      : this._recipient;
  }

  /**
   * Returns the filing date for the higher earner.
   * If there is no spouse, returns the recipient's filing date.
   * If there is a spouse, returns the filing date of whichever has higher earnings.
   */
  higherEarnerFilingDate(): MonthDate | null {
    if (this._spouse === null) {
      return get(recipientFilingDate);
    }
    return higherEarningsThan(this._recipient, this._spouse)
      ? get(recipientFilingDate)
      : get(spouseFilingDate);
  }

  /**
   * Returns the filing date for the lower earner.
   * Returns null if there is no spouse (single-user case).
   */
  lowerEarnerFilingDate(): MonthDate | null {
    if (this._spouse === null) {
      return null;
    }
    return higherEarningsThan(this._recipient, this._spouse)
      ? get(spouseFilingDate)
      : get(recipientFilingDate);
  }

  /**
   * Returns true if the recipient is the higher earner.
   * Returns false if there is no spouse or if the spouse is the higher earner.
   */
  isRecipientHigherEarner(): boolean {
    if (this._spouse === null) {
      return true;
    }
    return higherEarningsThan(this._recipient, this._spouse);
  }

  /**
   * Returns true if the recipient is the lower earner.
   * Returns false if there is no spouse or if the recipient is the higher earner.
   */
  isRecipientLowerEarner(): boolean {
    if (this._spouse === null) {
      return false;
    }
    return !higherEarningsThan(this._recipient, this._spouse);
  }

  /**
   * Get the lower earner's personal benefit only (in today's dollars).
   * Returns the rounded monthly benefit amount.
   *
   * @param filingDate The date when benefits begin
   * @returns Monthly benefit as Money (rounded to whole dollars)
   */
  getLowerEarnerPersonalBenefit(filingDate: MonthDate | null): Money {
    const lowerEarner = this.lowerEarner();
    if (lowerEarner === null || filingDate === null) {
      return Money.zero();
    }

    const evaluationDate = filingDate.addDuration(MonthDuration.OneYear());
    const monthlyBenefit = benefitOnDate(
      lowerEarner,
      filingDate,
      evaluationDate
    );
    return monthlyBenefit.roundToDollar();
  }

  /**
   * Get the lower earner's combined benefit (personal + spousal, in today's dollars).
   * Returns the rounded monthly benefit amount.
   *
   * @param filingDate The date when benefits begin for the lower earner
   * @returns Monthly benefit as Money (rounded to whole dollars)
   */
  getLowerEarnerCombinedBenefit(filingDate: MonthDate): Money {
    const lowerEarner = this.lowerEarner();
    if (lowerEarner === null) {
      return Money.zero();
    }

    const higherEarner = this.higherEarner();
    const higherEarnerFilingDate = this.higherEarnerFilingDate();
    if (higherEarnerFilingDate === null) {
      return Money.zero();
    }

    const evaluationDate = filingDate.addDuration(MonthDuration.OneYear());
    const monthlyBenefit = allBenefitsOnDate(
      lowerEarner,
      higherEarner,
      higherEarnerFilingDate,
      filingDate,
      evaluationDate
    );
    return monthlyBenefit.roundToDollar();
  }

  /**
   * Get the higher earner's personal benefit only (in today's dollars).
   * Returns the rounded monthly benefit amount.
   *
   * @param filingDate The date when benefits begin
   * @returns Monthly benefit as Money (rounded to whole dollars)
   */
  getHigherEarnerPersonalBenefit(filingDate: MonthDate | null): Money {
    const higherEarner = this.higherEarner();
    if (filingDate === null) {
      return Money.zero();
    }

    const evaluationDate = filingDate.addDuration(MonthDuration.OneYear());
    const monthlyBenefit = benefitOnDate(
      higherEarner,
      filingDate,
      evaluationDate
    );
    return monthlyBenefit.roundToDollar();
  }

  /**
   * Returns the lower earner's spousal benefit information, including
   * the monthly benefit (in today's dollars) and the month the spousal
   * benefit begins. Returns null when a spousal benefit does not apply
   * for the current filing selections.
   */
  getLowerEarnerSpousalBenefit(): SpousalBenefitInfo | null {
    const higherFilingDate = this.higherEarnerFilingDate();
    const lowerFilingDate = this.lowerEarnerFilingDate();

    if (higherFilingDate === null || lowerFilingDate === null) {
      return null;
    }
    return this.spousalBenefitFor(higherFilingDate, lowerFilingDate);
  }

  /**
   * The lower earner's spousal benefit for the given filing dates, payable
   * from the later of the two. Returns null when there is no spouse or the
   * spousal benefit would be $0. getLowerEarnerSpousalBenefit calls this
   * with the dates in the global filing date stores.
   *
   * The amount is the one payable a year after the start, matching the
   * personal benefit methods above. When the lower earner files for their
   * own benefit after full retirement age, some delayed credits apply only
   * the next January; the spousal benefit is reduced by those credits, so
   * its first months are slightly higher than the amount that continues.
   */
  spousalBenefitFor(
    higherFilingDate: MonthDate,
    lowerFilingDate: MonthDate
  ): SpousalBenefitInfo | null {
    const lowerEarner = this.lowerEarner();
    if (lowerEarner === null) return null;

    const higherEarner = this.higherEarner();
    const spousalStart = higherFilingDate.greaterThan(lowerFilingDate)
      ? higherFilingDate
      : lowerFilingDate;

    const monthlyBenefit = spousalBenefitOnDate(
      lowerEarner,
      higherEarner,
      higherFilingDate,
      lowerFilingDate,
      spousalStart.addDuration(MonthDuration.OneYear())
    );

    if (monthlyBenefit.cents() <= 0) {
      return null;
    }

    return { monthlyBenefit, startDate: spousalStart };
  }

  /**
   * Copy a value to the clipboard.
   * This is a static utility method for use in integration components.
   * @param value The string value to copy to the clipboard
   */
  static copyToClipboard(value: string): void {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(value).then(
        () => {
          // Success feedback could be added here
        },
        (err) => {
          console.error('Failed to copy:', err);
        }
      );
    }
  }
}
