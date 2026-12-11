/**
 * Worked examples for the guide to withdrawing or suspending a retirement
 * claim.
 *
 * The guide follows one retiree with a round Primary Insurance Amount who
 * has already claimed and wants to change that. Withdrawal means repaying
 * every month received, after which the claim is treated as never filed
 * (20 CFR 404.640). Suspension, from full retirement age to 70, means going
 * without the benefit while it earns delayed retirement credits (20 CFR
 * 404.313). Every figure is derived from constants.ts and the benefit
 * calculator, so the guide's tables follow the annual update. The example
 * PIA and any sentence in the guide naming a percentage are hand-written
 * and still need a read each year.
 *
 * The comparisons are nominal and ignore mortality, like the break-even
 * guide's. They also ignore the January crediting rule (credits earned in a
 * year are paid from the following January unless the benefit restarts at
 * 70), which delays part of the larger check for a few months but does not
 * change which choice pays more in the long run.
 *
 * The result records are plain readonly interfaces produced only by the
 * functions beside them; they are not meant to be constructed by hand.
 */

import { benefitAtAge } from './benefit-calculator';
import {
  benefitCentsAtAge,
  benefitDimesAtAge,
  spousalOriginalBenefitCents,
} from './benefit-rounding';
import { Birthdate } from './birthday';
import * as constants from './constants';
import { Money } from './money';
import { MonthDuration } from './month-time';
import { Recipient } from './recipient';

/** A round Primary Insurance Amount the guide can reason about aloud. */
export const EXAMPLE_PIA: Money = Money.from(2500);

/**
 * A retirement application can be withdrawn only if the request is filed
 * within this many months of the first month of entitlement (20 CFR
 * 404.640(b)(4)(i)). Payment stops when the request arrives, so this is
 * also the most months of benefits there can be to repay.
 */
export const WITHDRAWAL_WINDOW_MONTHS = 12;

/** Age of the example retiree in the guide's year: full retirement age. */
const EXAMPLE_RETIREE_AGE = 67;

const EARLIEST_CLAIM_AGE = MonthDuration.initFromYearsMonths({
  years: 62,
  months: 0,
});

/** Delayed credits, and so suspensions, stop at 70. */
const LATEST_CREDIT_AGE = MonthDuration.initFromYearsMonths({
  years: 70,
  months: 0,
});

/**
 * A retiree who reaches full retirement age in the latest year the
 * constants cover, so the example stays current. The PIA is set directly
 * rather than computed from earnings, and a set PIA never has
 * cost-of-living adjustments applied, so the figures are in the guide
 * year's dollars. The birth year gives a full retirement age of 67, which
 * the guide states in prose.
 */
export function exampleRetiree(): Recipient {
  const retiree = new Recipient();
  retiree.birthdate = Birthdate.FromYMD(
    constants.MAX_YEAR - EXAMPLE_RETIREE_AGE,
    0,
    2
  );
  retiree.setPia(EXAMPLE_PIA);
  return retiree;
}

/** When a larger monthly check has made up for money given up to get it. */
export interface Payback {
  /** Months of the larger check needed to add up to the amount given up. */
  readonly time: MonthDuration;
  /** The age at which the larger check starts, plus that time. */
  readonly age: MonthDuration;
}

function paybackFrom(
  givenUp: Money,
  monthlyGain: Money,
  startAge: MonthDuration
): Payback {
  const time = new MonthDuration(Math.ceil(givenUp.div$(monthlyGain)));
  return { time, age: startAge.add(time) };
}

export interface Withdrawal {
  readonly claimAge: MonthDuration;
  /** Monthly payments received before the withdrawal request. */
  readonly monthsReceived: number;
  /** The benefit being paid on the claim. */
  readonly monthlyBenefit: Money;
  /**
   * What must be repaid: every month received, before any deduction for
   * Medicare premiums or tax withholding.
   */
  readonly repayment: Money;
  /** The benefit a new claim at full retirement age would pay. */
  readonly benefitAtFullRetirementAge: Money;
  /** The benefit a new claim at 70 would pay. */
  readonly benefitAtSeventy: Money;
}

/**
 * What withdrawing a claim made at `claimAge` costs after `monthsReceived`
 * monthly payments, and what a later claim would then pay.
 */
export function withdrawal(
  retiree: Recipient,
  claimAge: MonthDuration,
  monthsReceived: number
): Withdrawal {
  if (claimAge.lessThan(EARLIEST_CLAIM_AGE)) {
    throw new Error(
      `a retirement claim starts at 62 or later, got ${claimAge.toYearsAndMonthsString()}`
    );
  }
  if (
    !Number.isInteger(monthsReceived) ||
    monthsReceived < 0 ||
    monthsReceived > WITHDRAWAL_WINDOW_MONTHS
  ) {
    throw new Error(
      `a claim can be withdrawn within ${WITHDRAWAL_WINDOW_MONTHS} months, got ${monthsReceived} months of benefits`
    );
  }
  const monthlyBenefit = benefitAtAge(retiree, claimAge);
  return {
    claimAge,
    monthsReceived,
    monthlyBenefit,
    repayment: monthlyBenefit.times(monthsReceived),
    benefitAtFullRetirementAge: benefitAtAge(
      retiree,
      retiree.normalRetirementAge()
    ),
    benefitAtSeventy: benefitAtAge(retiree, LATEST_CREDIT_AGE),
  };
}

/** The months of benefits received that the guide tabulates. */
const WITHDRAWAL_ROW_MONTHS: readonly number[] = [3, 6, 9, 12];

/** Repayment by months received, for a claim made at `claimAge`. */
export function withdrawalRows(
  retiree: Recipient,
  claimAge: MonthDuration
): Withdrawal[] {
  return WITHDRAWAL_ROW_MONTHS.map((months) =>
    withdrawal(retiree, claimAge, months)
  );
}

export interface Suspension {
  readonly claimAge: MonthDuration;
  /** The first month with no payment. */
  readonly suspendAge: MonthDuration;
  /** The month payments resume. */
  readonly restartAge: MonthDuration;
  readonly monthsSuspended: number;
  /** The benefit being paid before the suspension. */
  readonly benefitBefore: Money;
  /** The benefit once every credit earned while suspended is paid. */
  readonly benefitAfter: Money;
  /** The payments given up while suspended. */
  readonly forgone: Money;
  /** How much larger every check is after the suspension. */
  readonly monthlyGain: Money;
  /** When the larger checks have made up for the suspended months. */
  readonly payback: Payback;
}

/**
 * What suspending a benefit claimed at `claimAge` earns, with payments
 * stopping at `suspendAge` and resuming at `restartAge`.
 *
 * Each suspended month earns one delayed retirement credit. The credits are
 * a percentage of the benefit amount (20 CFR 404.313(b)(1)): the PIA for
 * someone who claimed at or after full retirement age, and the reduced
 * benefit for someone who claimed before it (POMS RS 00615.692A). Either
 * way the sum is rounded down to the dime and the payment to the dollar.
 */
export function suspension(
  retiree: Recipient,
  claimAge: MonthDuration,
  suspendAge: MonthDuration,
  restartAge: MonthDuration
): Suspension {
  const fra = retiree.normalRetirementAge();
  if (suspendAge.lessThan(fra)) {
    throw new Error(
      `a suspension cannot start before full retirement age (${fra.toYearsAndMonthsString()}), got ${suspendAge.toYearsAndMonthsString()}`
    );
  }
  if (!suspendAge.greaterThan(claimAge)) {
    throw new Error(
      `a suspension starts after the claim (${claimAge.toYearsAndMonthsString()}), got ${suspendAge.toYearsAndMonthsString()}`
    );
  }
  if (restartAge.greaterThan(LATEST_CREDIT_AGE)) {
    throw new Error(
      `a suspension ends by 70, got ${restartAge.toYearsAndMonthsString()}`
    );
  }
  if (!restartAge.greaterThan(suspendAge)) {
    throw new Error('a suspension lasts at least one month');
  }

  const monthsSuspended = restartAge.subtract(suspendAge).asMonths();
  const benefitBefore = benefitAtAge(retiree, claimAge);
  const nraMonths = fra.asMonths();
  const creditRate = retiree.delayedRetirementIncrease();
  const piaCents = retiree.pia().primaryInsuranceAmount().cents();

  // Someone who claimed at or after full retirement age simply has more
  // credits on the PIA. Someone who claimed early has the credits applied
  // to the reduced benefit, which is the same arithmetic as delaying that
  // many months on a PIA equal to the reduced benefit.
  const claimedEarly = claimAge.lessThan(fra);
  const baseCents = claimedEarly
    ? benefitDimesAtAge(piaCents, nraMonths, creditRate, claimAge.asMonths())
    : piaCents;
  const creditMonths = claimedEarly
    ? monthsSuspended
    : claimAge.subtract(fra).asMonths() + monthsSuspended;
  const benefitAfter = Money.fromCents(
    benefitCentsAtAge(
      baseCents,
      nraMonths,
      creditRate,
      nraMonths + creditMonths
    )
  );

  const forgone = benefitBefore.times(monthsSuspended);
  const monthlyGain = benefitAfter.sub(benefitBefore);
  return {
    claimAge,
    suspendAge,
    restartAge,
    monthsSuspended,
    benefitBefore,
    benefitAfter,
    forgone,
    monthlyGain,
    payback: paybackFrom(forgone, monthlyGain, restartAge),
  };
}

/**
 * Suspending at full retirement age for each whole number of years up to
 * 70, for a benefit claimed at `claimAge`. Assumes a whole-year full
 * retirement age, which every birth year from 1960 on has.
 */
export function suspensionRows(
  retiree: Recipient,
  claimAge: MonthDuration
): Suspension[] {
  const fra = retiree.normalRetirementAge();
  const rows: Suspension[] = [];
  for (
    let years = fra.years() + 1;
    years <= LATEST_CREDIT_AGE.years();
    years++
  ) {
    rows.push(
      suspension(
        retiree,
        claimAge,
        fra,
        MonthDuration.initFromYearsMonths({ years, months: 0 })
      )
    );
  }
  return rows;
}

export interface SuspensionWithSpouse {
  readonly own: Suspension;
  /** The spouse's benefit on the retiree's record, stopped with it. */
  readonly spousalBenefit: Money;
  /** Both benefits, for every suspended month. */
  readonly householdForgone: Money;
  /**
   * When the retiree's larger check alone has made up for both benefits.
   * The spouse's benefit does not grow: delayed credits are never added to
   * a spousal benefit.
   */
  readonly payback: Payback;
}

/**
 * The same suspension for a retiree whose spouse draws a spousal benefit on
 * their record. The spouse is taken to have no retirement benefit of their
 * own and to have claimed at their own full retirement age, so they receive
 * half the retiree's PIA, and it stops for as long as the retiree's benefit
 * is suspended.
 */
export function suspensionWithSpouse(
  retiree: Recipient,
  claimAge: MonthDuration,
  suspendAge: MonthDuration,
  restartAge: MonthDuration
): SuspensionWithSpouse {
  const own = suspension(retiree, claimAge, suspendAge, restartAge);
  const spousalBenefit = Money.fromCents(
    spousalOriginalBenefitCents(retiree.pia().primaryInsuranceAmount().cents())
  ).floorToDollar();
  const householdForgone = own.forgone.plus(
    spousalBenefit.times(own.monthsSuspended)
  );
  return {
    own,
    spousalBenefit,
    householdForgone,
    payback: paybackFrom(householdForgone, own.monthlyGain, restartAge),
  };
}

export interface WithdrawOrSuspend {
  readonly withdrawal: Withdrawal;
  /** Suspending from the month after the last payment until 70 instead. */
  readonly suspension: Suspension;
  /** How much more a withdrawal and a new claim at 70 pays each month. */
  readonly monthlyDifference: Money;
  /** When that difference has made up for the repayment, counted from 70. */
  readonly payback: Payback;
}

/**
 * The choice facing someone who claimed at or after full retirement age,
 * has received `monthsReceived` payments, and now wants to wait until 70.
 * Suspending keeps the months already paid and earns credits from here on.
 * Withdrawing repays those months and earns credits for them too.
 */
export function withdrawOrSuspend(
  retiree: Recipient,
  claimAge: MonthDuration,
  monthsReceived: number
): WithdrawOrSuspend {
  const fra = retiree.normalRetirementAge();
  if (claimAge.lessThan(fra)) {
    throw new Error(
      `both options are open only to a claim at or past full retirement age (${fra.toYearsAndMonthsString()}), got ${claimAge.toYearsAndMonthsString()}`
    );
  }
  const withdrawn = withdrawal(retiree, claimAge, monthsReceived);
  const suspended = suspension(
    retiree,
    claimAge,
    claimAge.add(new MonthDuration(monthsReceived)),
    LATEST_CREDIT_AGE
  );
  const monthlyDifference = withdrawn.benefitAtSeventy.sub(
    suspended.benefitAfter
  );
  return {
    withdrawal: withdrawn,
    suspension: suspended,
    monthlyDifference,
    payback: paybackFrom(
      withdrawn.repayment,
      monthlyDifference,
      LATEST_CREDIT_AGE
    ),
  };
}
