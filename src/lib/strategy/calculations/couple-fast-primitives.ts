/**
 * Raw-number benefit helpers shared by the two couple fast paths,
 * expectedNPVCoupleOptimized (expected-npv.ts) and optimalStrategyCoupleFast
 * (optimal-strategy-fast.ts).
 *
 * They replicate the arithmetic of the object-oriented implementations in
 * benefit-calculator.ts and strategy-calc.ts on raw `number` values (cents,
 * epoch months) so the hot loops allocate no Money / MonthDate /
 * MonthDuration objects. They MUST match those implementations to the last
 * rounding step; any divergence shows up as a golden-test failure
 * (grid-optimal-goldens.test.ts, expected-npv-couple-goldens.test.ts). The
 * rounding itself comes from the shared primitives in benefit-calculator.ts:
 * amounts are kept at the dime and only each final benefit is truncated to
 * the dollar, as SSA does.
 */

import {
  benefitDimesAtAge,
  floorToDollarCents,
  MAX_BENEFIT_AGE_MONTHS,
  reducedSpousalExcessDimes,
  reducedSurvivorDimes,
  spousalOriginalBenefitCents,
  widowLimitDimes,
} from '#lib/benefit-rounding.ts';
import { MonthDuration } from '#lib/month-time.ts';
import type { Recipient } from '#lib/recipient.ts';

/**
 * What the fast paths need to know about one spouse. Ages are in months and
 * dates in epoch months.
 */
export interface RecipientFacts {
  readonly piaCents: number;
  readonly nra: number;
  readonly delayedRetirementIncrease: number;
  /** The month of SSA age 0. */
  readonly ssaBirth: number;
  readonly nraEpoch: number;
  readonly age70Epoch: number;
  readonly survivorNra: number;
}

export function recipientFacts(recipient: Recipient): RecipientFacts {
  const nra = recipient.normalRetirementAge().asMonths();
  const ssaBirth = recipient.birthdate
    .dateAtSsaAge(new MonthDuration(0))
    .monthsSinceEpoch();
  const survivorNra = recipient.survivorNormalRetirementAge().asMonths();
  // survivorCentsCalc divides by (survivorNra - 720). It is 780 to 804 months
  // for everyone; this guards against a mistake in the data.
  if (survivorNra <= 720) {
    throw new Error(
      `survivorNormalRetirementAge must exceed 720 months; got ${survivorNra}`
    );
  }
  return {
    piaCents: recipient.pia().primaryInsuranceAmount().cents(),
    nra,
    delayedRetirementIncrease: recipient.delayedRetirementIncrease(),
    ssaBirth,
    nraEpoch: ssaBirth + nra,
    age70Epoch: ssaBirth + MAX_BENEFIT_AGE_MONTHS,
    survivorNra,
  };
}

/**
 * Personal benefit until the last delayed credits arrive, at the dime, in
 * cents. That is in January, or in the month of turning 70 if that is sooner:
 * see fullCreditsEpoch.
 *
 * Replicates benefitDimesOnDateCore(r, fd, fd, age) from
 * benefit-calculator.ts.
 *
 * The "January bump": for recipients filing after NRA but before age 70 in
 * a non-January month, SSA only grants delayed credits up to the previous
 * January. Full credits kick in later. This helper returns the *reduced*
 * amount that applies until then; the full amount is `benefitDimesAtAge` of
 * the filing age.
 *
 * When the bump doesn't apply (filed before/at NRA, at 70, or in January),
 * returns the same value as `benefitDimesAtAge`.
 */
export function filingYearDimes(
  piaCents: number,
  nraMonths: number,
  delayedRetirementIncrease: number,
  ageMonths: number,
  ssaBirthEpoch: number,
  nraEpoch: number
): number {
  const filingEpoch = ssaBirthEpoch + ageMonths;
  if (
    filingEpoch <= nraEpoch ||
    ageMonths >= MAX_BENEFIT_AGE_MONTHS ||
    filingEpoch % 12 === 0
  )
    return benefitDimesAtAge(
      piaCents,
      nraMonths,
      delayedRetirementIncrease,
      ageMonths
    );

  const thisJan = filingEpoch - (filingEpoch % 12);
  const compAge = Math.max(nraEpoch, thisJan) - ssaBirthEpoch;
  return benefitDimesAtAge(
    piaCents,
    nraMonths,
    delayedRetirementIncrease,
    compAge
  );
}

/**
 * Personal benefit paid until the last delayed credits arrive, in cents:
 * filingYearDimes truncated to the dollar. Same parameters.
 */
export function filingYearCents(
  piaCents: number,
  nraMonths: number,
  delayedRetirementIncrease: number,
  ageMonths: number,
  ssaBirthEpoch: number,
  nraEpoch: number
): number {
  return floorToDollarCents(
    filingYearDimes(
      piaCents,
      nraMonths,
      delayedRetirementIncrease,
      ageMonths,
      ssaBirthEpoch,
      nraEpoch
    )
  );
}

/**
 * Spousal benefit in cents for a given filing pair.
 *
 * Replicates spousalBenefitOnDate (benefit-calculator.ts). The original
 * benefit is half the earner's PIA, truncated to the dime, and the amount
 * paid is its excess over the dependent's own PIA:
 *
 *   - If the spousal period starts before the dependent's NRA, the excess is
 *     reduced for age.
 *   - If the dependent filed *after* their own NRA (accruing DRC), the
 *     amount paid is the original benefit minus the dependent's own benefit
 *     with credits, at the dime.
 *
 * `depPersonalDimes` is the dependent's own benefit at the dime, in the months
 * the amount is for: filingYearDimes at first, and benefitDimesAtAge once the
 * last delayed credits have arrived. With delayed credits the two differ, and
 * so does the spousal benefit.
 *
 * Returns 0 if the dependent has higher earnings or the excess is non-positive.
 */
export function spousalCentsForPair(
  depPiaCents: number,
  earnerPiaCents: number,
  depFilingEpoch: number,
  depNraEpoch: number,
  spousalStartEpoch: number,
  depPersonalDimes: number
): number {
  const original = spousalOriginalBenefitCents(earnerPiaCents);
  const excess = original - depPiaCents;
  if (excess <= 0) return 0;

  if (spousalStartEpoch >= depNraEpoch) {
    if (depFilingEpoch <= depNraEpoch) return floorToDollarCents(excess);
    const payable = original - depPersonalDimes;
    return payable <= 0 ? 0 : floorToDollarCents(payable);
  }

  return floorToDollarCents(
    reducedSpousalExcessDimes(excess, depNraEpoch - spousalStartEpoch)
  );
}

/** A recipient's own benefit, at the dime, when they file in `filingEpoch`. */
function ownBenefitDimes(facts: RecipientFacts, filingEpoch: number): number {
  return benefitDimesAtAge(
    facts.piaCents,
    facts.nra,
    facts.delayedRetirementIncrease,
    filingEpoch - facts.ssaBirth
  );
}

/**
 * Survivor benefit in cents. Replicates survivorBenefit (benefit-calculator.ts).
 * Either spouse can be the survivor.
 *
 * Base (what the survivor's age reduction applies to), at the dime:
 *   1. Deceased died before filing and before NRA: their PIA.
 *   2. Deceased died before filing but after NRA: their benefit as if they
 *      had filed at min(death age, 70).
 *   3. Deceased filed at or after NRA: their benefit at filing.
 *   4. Deceased filed before NRA: their PIA.
 *
 * The base is reduced if the survivor starts collecting before their own
 * survivor-NRA (71.5% at age 60, linearly to 100% at NRA). In case 4 the
 * result is then capped at the widow(er)'s limit, max(82.5% of PIA, the
 * deceased's reduced benefit); the cap applies after the age reduction, never
 * before it. Only the final amount is truncated to the dollar.
 */
export function survivorCentsCalc(
  deceased: RecipientFacts,
  deceasedFilingEpoch: number,
  deceasedDeathEpoch: number,
  survivor: RecipientFacts,
  survStartEpoch: number
): number {
  let base: number;
  let limit = Number.POSITIVE_INFINITY;
  if (deceasedFilingEpoch >= deceasedDeathEpoch) {
    if (deceasedDeathEpoch < deceased.nraEpoch) {
      base = deceased.piaCents;
    } else {
      base = ownBenefitDimes(
        deceased,
        Math.min(deceasedDeathEpoch, deceased.age70Epoch)
      );
    }
  } else {
    const benefit = ownBenefitDimes(deceased, deceasedFilingEpoch);
    if (deceasedFilingEpoch < deceased.nraEpoch) {
      base = deceased.piaCents;
      limit = widowLimitDimes(deceased.piaCents, benefit);
    } else {
      base = benefit;
    }
  }

  const survAge = survStartEpoch - survivor.ssaBirth;
  let reduced = base;
  if (survAge < survivor.survivorNra) {
    const reductionMonths = survivor.survivorNra - 720;
    // A claim before 60 is reduced as though made at 60.
    const monthsEarly = Math.min(
      reductionMonths,
      survivor.survivorNra - survAge
    );
    reduced = reducedSurvivorDimes(base, monthsEarly, reductionMonths);
  }
  return floorToDollarCents(Math.min(reduced, limit));
}
