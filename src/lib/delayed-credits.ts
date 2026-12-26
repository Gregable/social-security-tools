import { MAX_BENEFIT_AGE_MONTHS } from '#lib/benefit-rounding.ts';
import { MonthDate, MonthDuration } from '#lib/month-time.ts';
import type { Recipient } from '#lib/recipient.ts';

/**
 * When someone who files past full retirement age is first paid all of their
 * delayed credits. The first payments leave out the credits earned in the
 * year of filing. Those are added in January, or in the month the person
 * reaches 70 if that comes first (42 U.S.C. 402(w)(3)).
 *
 * This says only when. Nothing changes that month for someone who had every
 * credit from the start, for example because they filed at 70.
 */

/** `fullCreditsDate` in epoch months, for the optimizers' inner loops. */
export function fullCreditsEpoch(
  filingEpoch: number,
  age70Epoch: number
): number {
  const january = filingEpoch - (filingEpoch % 12) + 12;
  return filingEpoch < age70Epoch && age70Epoch < january
    ? age70Epoch
    : january;
}

/**
 * The month the credits from the year of filing are added: the January after
 * `filingDate`, or the month of reaching 70 if that is sooner. Someone who
 * files in January or at 70 has every credit already.
 */
export function fullCreditsDate(
  recipient: Recipient,
  filingDate: MonthDate
): MonthDate {
  return new MonthDate(
    fullCreditsEpoch(
      filingDate.monthsSinceEpoch(),
      recipient.birthdate
        .dateAtSsaAge(new MonthDuration(MAX_BENEFIT_AGE_MONTHS))
        .monthsSinceEpoch()
    )
  );
}
