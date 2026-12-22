/**
 * Worked examples for the guide to claiming your own retirement benefit
 * first and having a spousal benefit added later.
 *
 * The guide follows a couple of the same age. Chris has the smaller record
 * and claims at 62; Alex files later. A spousal benefit cannot start until
 * Alex files, and from that month the law treats Chris as having applied
 * for it (42 U.S.C. 402(r)(1)), so Chris's age in that month sets its size.
 * The reduction on Chris's own benefit was set at 62 and stays.
 *
 * Both Primary Insurance Amounts are set directly, and a set PIA never has
 * cost-of-living adjustments applied, so the figures are in today's
 * dollars. The benefit amounts come from the same calculator the rest of
 * the site uses. The guide types its claiming ages by hand, and also the
 * $1,300 PIA and $910 benefit under "When nothing is added", which the
 * golden test pins.
 *
 * The result records are plain readonly interfaces produced only by the
 * functions beside them; they are not meant to be constructed by hand.
 */

import { benefitAtAge, spousalBenefitOnDate } from './benefit-calculator';
import { Birthdate } from './birthday';
import * as constants from './constants';
import { Money } from './money';
import { MonthDuration } from './month-time';
import { Recipient } from './recipient';

const EARLIEST_CLAIM_AGE_YEARS = 62;

/** The same two PIAs as the example in the spousal benefits guide. */
export const EXAMPLE_COUPLE = {
  chrisPia: Money.from(800),
  alexPia: Money.from(2400),
} as const;

const years = (n: number): MonthDuration =>
  MonthDuration.initFromYearsMonths({ years: n, months: 0 });

const EARLIEST_CLAIM_AGE = years(EARLIEST_CLAIM_AGE_YEARS);

/**
 * Someone who turns 62 in the latest year the constants cover. Born on the
 * 2nd because only then can benefits start at exactly 62 (see
 * Birthdate.earliestFilingMonth).
 */
function personTurning62(pia: Money): Recipient {
  const r = new Recipient();
  r.birthdate = Birthdate.FromYMD(
    constants.MAX_YEAR - EARLIEST_CLAIM_AGE_YEARS,
    0,
    2
  );
  r.setPia(pia);
  return r;
}

export interface Couple {
  /** The spouse with the smaller record, who claims first. */
  readonly chris: Recipient;
  /** The spouse whose record the spousal benefit is paid on. */
  readonly alex: Recipient;
}

export function exampleCouple(): Couple {
  return {
    chris: personTurning62(EXAMPLE_COUPLE.chrisPia),
    alex: personTurning62(EXAMPLE_COUPLE.alexPia),
  };
}

export interface OwnThenSpousal {
  /** The claimant's age when their own benefit starts. */
  readonly ownClaimAge: MonthDuration;
  /**
   * The claimant's age when the spousal part starts: the month the spouse
   * files, or the month of the claimant's own claim if that is later.
   */
  readonly spousalStartAge: MonthDuration;
  readonly own: Money;
  /** What the spouse's record adds, zero if the own PIA is half or more. */
  readonly spousalPart: Money;
  readonly total: Money;
}

/**
 * What `claimant` is paid each month, once both parts have started, after
 * claiming their own benefit at `ownClaimAge` with the spousal part
 * starting at `spousalStartAge`.
 *
 * @throws Error if the own claim is past full retirement age (its delayed
 *   credits would offset the spousal part, which the guide does not cover)
 *   or if the spousal part would start before the own claim
 */
export function ownThenSpousal(
  claimant: Recipient,
  spouse: Recipient,
  ownClaimAge: MonthDuration,
  spousalStartAge: MonthDuration
): OwnThenSpousal {
  if (ownClaimAge.greaterThan(claimant.normalRetirementAge())) {
    throw new Error(
      `the guide covers own claims up to full retirement age, got ${ownClaimAge.toYearsAndMonthsString()}`
    );
  }
  if (spousalStartAge.lessThan(ownClaimAge)) {
    throw new Error(
      `the spousal part cannot start before the own claim at ${ownClaimAge.toYearsAndMonthsString()}, got ${spousalStartAge.toYearsAndMonthsString()}`
    );
  }
  const ownClaimDate = claimant.birthdate.dateAtSsaAge(ownClaimAge);
  const spousalStartDate = claimant.birthdate.dateAtSsaAge(spousalStartAge);
  const own = benefitAtAge(claimant, ownClaimAge);
  const spousalPart = spousalBenefitOnDate(
    claimant,
    spouse,
    spousalStartDate,
    ownClaimDate,
    spousalStartDate
  );
  return {
    ownClaimAge,
    spousalStartAge,
    own,
    spousalPart,
    total: own.plus(spousalPart),
  };
}

/** The claimant's ages, when the spouse files, that the guide tabulates. */
const SPOUSAL_START_ROW_AGES: readonly number[] = [62, 63, 64, 65, 66, 67, 70];

/** An own claim at 62, by the claimant's age when the spouse files. */
export function ownThenSpousalRows(
  claimant: Recipient,
  spouse: Recipient
): OwnThenSpousal[] {
  return SPOUSAL_START_ROW_AGES.map((age) =>
    ownThenSpousal(claimant, spouse, EARLIEST_CLAIM_AGE, years(age))
  );
}

export interface ClaimingEarlyCost {
  /** Claiming the own benefit at 62. */
  readonly early: OwnThenSpousal;
  /** Claiming the own benefit at full retirement age instead. */
  readonly waiting: OwnThenSpousal;
  /** How much less a month the early claim pays from full retirement age. */
  readonly monthlyCost: Money;
  /** Everything the early claim is paid before full retirement age. */
  readonly receivedBeforeFra: Money;
  /** The age at which the larger checks have made up for that amount. */
  readonly evenAge: MonthDuration;
}

/**
 * An own claim at 62 against one at full retirement age, for a spouse who
 * files when the claimant is `spouseFilesAtAge`. In today's dollars, with no
 * discounting and no allowance for mortality.
 *
 * @throws Error unless the spouse files when the claimant is 62 (standing for
 *   "has already filed") or at full retirement age. At any other age the
 *   early claim's payments change partway, which this does not add up.
 */
export function claimingEarlyCost(
  claimant: Recipient,
  spouse: Recipient,
  spouseFilesAtAge: MonthDuration
): ClaimingEarlyCost {
  const fra = claimant.normalRetirementAge();
  const alreadyFiled =
    spouseFilesAtAge.asMonths() === EARLIEST_CLAIM_AGE.asMonths();
  if (!alreadyFiled && spouseFilesAtAge.asMonths() !== fra.asMonths()) {
    throw new Error(
      `the spouse must file when the claimant is 62 or at full retirement age, got ${spouseFilesAtAge.toYearsAndMonthsString()}`
    );
  }
  const early = ownThenSpousal(
    claimant,
    spouse,
    EARLIEST_CLAIM_AGE,
    spouseFilesAtAge
  );
  const waiting = ownThenSpousal(claimant, spouse, fra, fra);
  const monthlyCost = waiting.total.sub(early.total);
  const monthsBeforeFra = fra.subtract(EARLIEST_CLAIM_AGE).asMonths();
  const receivedBeforeFra = (alreadyFiled ? early.total : early.own).times(
    monthsBeforeFra
  );
  return {
    early,
    waiting,
    monthlyCost,
    receivedBeforeFra,
    evenAge: fra.add(
      new MonthDuration(Math.ceil(receivedBeforeFra.div$(monthlyCost)))
    ),
  };
}
