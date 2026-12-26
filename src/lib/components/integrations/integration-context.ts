/**
 * Shared context class for integration Report End components.
 * Provides common functionality for determining higher/lower earners
 * and their filing dates based on recipient and spouse data.
 */

import {
  benefitOnDate,
  higherEarningsThan,
  spousalBenefitOnDate,
} from '#lib/benefit-calculator.ts';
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

/** The lower earner's own and spousal benefits, as one amount and start. */
export interface CombinedBenefitInfo {
  /** Monthly amount in today's dollars, after all delayed credits apply. */
  readonly monthlyBenefit: Money;
  /** The first month in which everything in monthlyBenefit is paid. */
  readonly startDate: MonthDate;
}

/**
 * Context class for integration components that need to work with
 * recipient/spouse pairs and their filing dates.
 *
 * Filing dates are always passed in, never read from the filing date stores
 * here. Svelte reruns a `$:` statement only for the stores and variables
 * named in it, so a store read inside one of these methods would leave the
 * component showing old figures after a filing date moves.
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
   * Returns whichever of the two filing dates is the higher earner's.
   * If there is no spouse, returns the recipient's filing date.
   */
  higherEarnerFilingDate(
    recipientFilingDate: MonthDate | null,
    spouseFilingDate: MonthDate | null
  ): MonthDate | null {
    return this.isRecipientHigherEarner()
      ? recipientFilingDate
      : spouseFilingDate;
  }

  /**
   * Returns whichever of the two filing dates is the lower earner's.
   * Returns null if there is no spouse (single-user case).
   */
  lowerEarnerFilingDate(
    recipientFilingDate: MonthDate | null,
    spouseFilingDate: MonthDate | null
  ): MonthDate | null {
    if (this._spouse === null) {
      return null;
    }
    return this.isRecipientHigherEarner()
      ? spouseFilingDate
      : recipientFilingDate;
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
   * Get the lower earner's combined benefit (personal + spousal, in today's
   * dollars), for tools that take one amount and one start per person.
   *
   * Both are being paid from the later of the two filing dates, so the
   * combined benefit starts then. The personal part is still the one for the
   * lower earner's own filing date. When there is no spousal benefit, this is
   * the personal benefit from the lower earner's own filing date.
   *
   * @returns The combined benefit, or null if there is no spouse or the lower
   *   earner has no filing date
   */
  getLowerEarnerCombinedBenefit(
    recipientFilingDate: MonthDate | null,
    spouseFilingDate: MonthDate | null
  ): CombinedBenefitInfo | null {
    const filingDate = this.lowerEarnerFilingDate(
      recipientFilingDate,
      spouseFilingDate
    );
    if (filingDate === null) {
      return null;
    }

    const personalBenefit = this.getLowerEarnerPersonalBenefit(filingDate);
    const spousal = this.getLowerEarnerSpousalBenefit(
      recipientFilingDate,
      spouseFilingDate
    );
    if (spousal === null) {
      return { monthlyBenefit: personalBenefit, startDate: filingDate };
    }
    return {
      monthlyBenefit: personalBenefit.plus(spousal.monthlyBenefit),
      startDate: spousal.startDate,
    };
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
   * for these filing dates.
   */
  getLowerEarnerSpousalBenefit(
    recipientFilingDate: MonthDate | null,
    spouseFilingDate: MonthDate | null
  ): SpousalBenefitInfo | null {
    const higherFilingDate = this.higherEarnerFilingDate(
      recipientFilingDate,
      spouseFilingDate
    );
    const lowerFilingDate = this.lowerEarnerFilingDate(
      recipientFilingDate,
      spouseFilingDate
    );

    if (higherFilingDate === null || lowerFilingDate === null) {
      return null;
    }
    return this.spousalBenefitFor(higherFilingDate, lowerFilingDate);
  }

  /**
   * The lower earner's spousal benefit for the given filing dates, payable
   * from the later of the two. Returns null when there is no spouse or the
   * spousal benefit would be $0. getLowerEarnerSpousalBenefit is the same for
   * dates given by person rather than by earner.
   *
   * The amount is the one payable a year after the start, matching the
   * personal benefit methods above. When the lower earner files for their
   * own benefit after full retirement age, some delayed credits are added
   * only later (see fullCreditsDate); the spousal benefit is reduced by those
   * credits, so its first months are slightly higher than the amount that
   * continues.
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
