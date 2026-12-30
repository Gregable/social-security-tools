import type { MonthDuration } from '#lib/month-time.ts';
import type { Recipient } from '#lib/recipient.ts';
import type { AlreadyFiled } from './already-filed';
import { classifyEarnerDependent } from './earner-dependent.js';

/** The filing ages of a couple, in the order of their recipients. */
export type CoupleFilingAges = [MonthDuration, MonthDuration];

/**
 * The ages at which a couple's benefits start, for the ages they file at.
 *
 * The two only differ for a dependent with a $0 PIA who files before the
 * earner. They have no benefit of their own, so while the earner lives nothing
 * starts for them until the earner files, and the model values every earlier
 * filing age the same. The optimizers would report the first of those tied ages; this gives the one to
 * show instead. It can be past 70, for a dependent older than the earner.
 *
 * A dependent recorded in `alreadyFiled` keeps their age: their filing month
 * is a fact the user entered.
 */
export function startingAges(
  recipients: [Recipient, Recipient],
  filingAges: CoupleFilingAges,
  alreadyFiled: AlreadyFiled
): CoupleFilingAges {
  const { earner, dependent, earnerIndex, dependentIndex } =
    classifyEarnerDependent(recipients);
  if (alreadyFiled[dependentIndex] !== null) return filingAges;
  if (dependent.pia().primaryInsuranceAmount().cents() !== 0) return filingAges;

  const earnerFiling = earner.birthdate.dateAtSsaAge(filingAges[earnerIndex]);
  const startingAge = dependent.birthdate.ageAtSsaDate(earnerFiling);
  if (!filingAges[dependentIndex].lessThan(startingAge)) return filingAges;
  return dependentIndex === 0
    ? [startingAge, filingAges[1]]
    : [filingAges[0], startingAge];
}
