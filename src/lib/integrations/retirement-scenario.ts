/**
 * Social Security inputs for Retirement Scenario Explorer
 * (retirementscenario.com).
 *
 * Retirement Scenario's Social Security section takes, for each person, a
 * monthly "Benefit at FRA" in today's dollars and a whole-year claim age, or,
 * for someone already paid, the current monthly benefit and the age they
 * started. It works out full retirement age from the calendar birth year, and
 * early and delayed amounts, spousal top-ups and survivor benefits itself.
 *
 * Its app reads a whole plan from `#plan=<base64 JSON>`, merging the fields
 * given over its defaults, and `?goto=social-security` opens its Inputs tab
 * at the Social Security section. The `&hoff=1&src=ssa-tools` hand-off tags
 * after the plan skip the shared-plan card: a new visitor gets a short setup
 * with the benefits filled in, and a visitor who already has a plan saved
 * sees what would change and can add the figures. The report also lists the
 * values to enter by hand.
 */

import { benefitOnDate } from '$lib/benefit-calculator';
import type { IntegrationContext } from '$lib/components/integrations/integration-context';
import type { Money } from '$lib/money';
import { type MonthDate, MonthDuration } from '$lib/month-time';
import type { Recipient } from '$lib/recipient';

export const RETIREMENT_SCENARIO_APP_URL =
  'https://app.retirementscenario.com/?goto=social-security';

/** Tags after the plan that mark the link as a hand-off from SSA.tools. */
const RS_HANDOFF_TAGS = '&hoff=1&src=ssa-tools';

/**
 * The full retirement age Retirement Scenario's claiming formula assumes for
 * a current benefit; it converts that amount to the person's own age itself.
 * It also caps the spousal-only claim age here.
 */
const RS_FRA_YEARS = 67;
const RS_MIN_CLAIM_AGE = 62;
const RS_MAX_CLAIM_AGE = 70;

/**
 * The two people in a Retirement Scenario household plan. The higher earner
 * is "you", since only the spouse can take Retirement Scenario's spousal-only
 * estimate.
 */
export type RsRole = 'you' | 'spouse';

/** How one person's Social Security is entered in Retirement Scenario. */
export type RsBenefitInput =
  | {
      /** Not yet paid: a benefit at full retirement age and a claim age. */
      readonly kind: 'planned';
      /**
       * Monthly benefit for filing at Retirement Scenario's full retirement
       * age (`RsPerson.fullRetirementAge`), in whole dollars.
       */
      readonly benefitAtFra: Money;
    }
  | {
      /** Already paid: the current benefit and the age it started. */
      readonly kind: 'claiming';
      /** Current monthly benefit, in whole dollars. */
      readonly currentBenefit: Money;
    }
  | {
      /**
       * No benefit on their own record: Retirement Scenario's "Estimate as
       * 50% of your FRA benefit" option. Only the spouse can use it.
       */
      readonly kind: 'spousal-only';
    };

export interface RsPerson {
  readonly role: RsRole;
  readonly recipient: Recipient;
  /** Calendar year of birth. */
  readonly birthYear: number;
  /** Calendar month of birth, January = 1, as Retirement Scenario stores it. */
  readonly birthMonth: number;
  /**
   * Full retirement age as Retirement Scenario works it out from the calendar
   * birth year. SSA's differs only for a January 1 birthday, which SSA counts
   * as the year before.
   */
  readonly fullRetirementAge: MonthDuration;
  /** SSA age at the filing month. */
  readonly filingAge: MonthDuration;
  /** The filing age in whole years, as Retirement Scenario takes it. */
  readonly claimAge: number;
  readonly benefit: RsBenefitInput;
}

export interface RsHousehold {
  readonly you: RsPerson;
  /** Null for a single person. */
  readonly spouse: RsPerson | null;
}

export interface RsHouseholdInputs {
  readonly context: IntegrationContext;
  /** The filing month of `context.recipient`, or null if none is chosen. */
  readonly recipientFilingDate: MonthDate | null;
  /** The filing month of `context.spouse`, or null if none or no spouse. */
  readonly spouseFilingDate: MonthDate | null;
  /**
   * The current month. Benefits that began earlier are already claiming,
   * except a $0-PIA spouse's, which is always the spousal-only estimate.
   */
  readonly now: MonthDate;
}

/**
 * Full retirement age by calendar birth year, as Retirement Scenario's table
 * has it: 65 through 1937, rising 2 months a year to 66 for 1943 to 1954, then
 * 2 months a year to 67 for 1960 and later.
 */
export function rsFullRetirementAge(birthYear: number): MonthDuration {
  return new MonthDuration(rsFullRetirementMonths(birthYear));
}

function rsFullRetirementMonths(birthYear: number): number {
  if (birthYear >= 1960) return 67 * 12;
  if (birthYear >= 1955) return 66 * 12 + 2 * (birthYear - 1954);
  if (birthYear >= 1943) return 66 * 12;
  if (birthYear >= 1938) return 65 * 12 + 2 * (birthYear - 1937);
  return 65 * 12;
}

/** A full retirement age as Retirement Scenario writes it: "66 and 8 months". */
export function rsAgeText(age: MonthDuration): string {
  const months = age.modMonths();
  if (months === 0) return String(age.years());
  return `${age.years()} and ${months} ${months === 1 ? 'month' : 'months'}`;
}

/**
 * Retirement Scenario's adjustment for claiming at a whole-year age, relative
 * to an age-67 benefit, as it applies to a stored current benefit: 5/9% a
 * month for the first 36 months early, 5/12% a month beyond that, and 2/3% a
 * month of delay up to 70.
 */
export function rsClaimAgeFactor(claimAge: number): number {
  const monthsFromFra = (claimAge - RS_FRA_YEARS) * 12;
  if (monthsFromFra >= 0) return 1 + (monthsFromFra * 2) / 3 / 100;
  const early = -monthsFromFra;
  return (
    1 -
    (Math.min(early, 36) * 5) / 9 / 100 -
    (Math.max(0, early - 36) * 5) / 12 / 100
  );
}

/** A filing age rounded to the nearest whole year, within 62 to 70. */
export function rsClaimAge(filingAge: MonthDuration): number {
  const years = Math.round(filingAge.asMonths() / 12);
  return Math.min(RS_MAX_CLAIM_AGE, Math.max(RS_MIN_CLAIM_AGE, years));
}

function hasZeroPia(r: Recipient): boolean {
  return r.pia().primaryInsuranceAmount().cents() <= 0;
}

function filingDateFor(
  inputs: RsHouseholdInputs,
  r: Recipient
): MonthDate | null {
  return r === inputs.context.recipient
    ? inputs.recipientFilingDate
    : inputs.spouseFilingDate;
}

/**
 * The benefit for filing at an age, evaluated a year later so delayed credits
 * for the filing year are included.
 */
function benefitAtAge(r: Recipient, filingAge: MonthDuration): Money {
  const filingDate = r.birthdate.dateAtSsaAge(filingAge);
  return benefitOnDate(
    r,
    filingDate,
    filingDate.addDuration(MonthDuration.OneYear())
  );
}

function benefitInput(
  inputs: RsHouseholdInputs,
  r: Recipient,
  role: RsRole,
  filingDate: MonthDate,
  fullRetirementAge: MonthDuration
): RsBenefitInput {
  const { context, now } = inputs;
  if (role === 'spouse' && hasZeroPia(r)) return { kind: 'spousal-only' };
  if (filingDate.lessThan(now)) {
    const currentBenefit =
      context.higherEarner() === r
        ? context.getHigherEarnerPersonalBenefit(filingDate)
        : context.getLowerEarnerPersonalBenefit(filingDate);
    return { kind: 'claiming', currentBenefit };
  }
  return {
    kind: 'planned',
    benefitAtFra: benefitAtAge(r, fullRetirementAge),
  };
}

function person(
  inputs: RsHouseholdInputs,
  r: Recipient,
  role: RsRole
): RsPerson | null {
  const filingDate = filingDateFor(inputs, r);
  if (filingDate === null) return null;
  const filingAge = r.birthdate.ageAtSsaDate(filingDate);
  const birthYear = r.birthdate.layBirthYear();
  const fullRetirementAge = rsFullRetirementAge(birthYear);
  const benefit = benefitInput(inputs, r, role, filingDate, fullRetirementAge);
  const claimAge = rsClaimAge(filingAge);
  return {
    role,
    recipient: r,
    birthYear,
    birthMonth: r.birthdate.layBirthMonth() + 1,
    fullRetirementAge,
    filingAge,
    // Retirement Scenario caps the spousal-only claim age at 67.
    claimAge:
      benefit.kind === 'spousal-only'
        ? Math.min(claimAge, RS_FRA_YEARS)
        : claimAge,
    benefit,
  };
}

/**
 * The household as Retirement Scenario takes it, for the chosen filing
 * dates. Returns null when there is nothing to enter: the higher (so every)
 * PIA is $0, or a filing date is missing.
 */
export function buildRsHousehold(
  inputs: RsHouseholdInputs
): RsHousehold | null {
  const { context } = inputs;
  const higher = context.higherEarner();
  const lower = context.lowerEarner();
  if (hasZeroPia(higher)) return null;

  const you = person(inputs, higher, 'you');
  if (you === null) return null;
  if (lower === null) return { you, spouse: null };

  const spouse = person(inputs, lower, 'spouse');
  return spouse === null ? null : { you, spouse };
}

/** Retirement Scenario plan fields for one person, by role. */
function personFields(p: RsPerson): Record<string, number | boolean> {
  const isYou = p.role === 'you';
  const key = (youKey: string, spouseKey: string) =>
    isYou ? youKey : spouseKey;
  const fields: Record<string, number | boolean> = {
    [key('birthYear', 'spouseBirthYear')]: p.birthYear,
    [key('birthMonth', 'spouseBirthMonth')]: p.birthMonth,
    [key('ssClaimAge', 'spouseSsClaimAge')]: p.claimAge,
  };
  const fraKey = key('ssFRABenefit', 'spouseSsFRABenefit');
  switch (p.benefit.kind) {
    case 'planned':
      fields[fraKey] = p.benefit.benefitAtFra.value();
      break;
    case 'claiming':
      // Retirement Scenario stores a current benefit as the age-67 amount
      // that its formula turns into that benefit at the claim age, whatever
      // the person's full retirement age. Cents are kept so it shows the
      // current benefit back to the dollar.
      fields[fraKey] = p.benefit.currentBenefit
        .div(rsClaimAgeFactor(p.claimAge))
        .value();
      fields[key('ssAlreadyClaiming', 'spouseSsAlreadyClaiming')] = true;
      break;
    case 'spousal-only':
      fields.spouseUse50pct = true;
      break;
  }
  return fields;
}

/** The `#plan=` JSON for a household: only its Social Security and ages. */
export function rsPlanFields(
  household: RsHousehold
): Record<string, string | number | boolean> {
  const { you, spouse } = household;
  return {
    planType: spouse === null ? 'solo_single' : 'household',
    filingStatus: spouse === null ? 'single' : 'married',
    ...personFields(you),
    ...(spouse === null ? {} : personFields(spouse)),
  };
}

/**
 * One setting in Retirement Scenario's Inputs, for entering a person by hand.
 * `copyValue` is set for amounts and ages worth copying.
 */
export interface RsField {
  readonly label: string;
  readonly value: string;
  readonly copyValue?: string;
}

/**
 * The Social Security settings to enter for a person in Retirement Scenario,
 * labeled as its Inputs tab labels them. Birthdays are left out: a plan the
 * visitor already has is assumed to have them.
 */
export function rsFields(p: RsPerson): readonly RsField[] {
  const isYou = p.role === 'you';
  const claimAge = String(p.claimAge);
  switch (p.benefit.kind) {
    case 'planned': {
      const amount = p.benefit.benefitAtFra;
      const fra = rsAgeText(p.fullRetirementAge);
      return [
        {
          label: isYou
            ? `Your Benefit at FRA (age ${fra})`
            : `Spouse Benefit at FRA (age ${fra})`,
          value: amount.wholeDollars(),
          copyValue: amount.value().toFixed(0),
        },
        {
          label: isYou ? 'Your Planned Claim Age' : 'Spouse Planned Claim Age',
          value: claimAge,
          copyValue: claimAge,
        },
      ];
    }
    case 'claiming': {
      const amount = p.benefit.currentBenefit;
      return [
        {
          label: isYou
            ? "I'm already receiving Social Security"
            : 'Spouse is already receiving Social Security',
          value: 'Checked',
        },
        {
          label: isYou
            ? 'Current Monthly Benefit'
            : 'Spouse Current Monthly Benefit',
          value: amount.wholeDollars(),
          copyValue: amount.value().toFixed(0),
        },
        {
          label: isYou
            ? 'Started Claiming at Age'
            : 'Spouse Started Claiming at Age',
          value: claimAge,
          copyValue: claimAge,
        },
      ];
    }
    case 'spousal-only':
      return [
        { label: 'Estimate as 50% of your FRA benefit', value: 'Checked' },
        {
          label: 'Spouse Planned Claim Age',
          value: claimAge,
          copyValue: claimAge,
        },
      ];
  }
}

/** A link that opens Retirement Scenario with the household's benefits. */
export function retirementScenarioUrl(household: RsHousehold): string {
  // Every field is ASCII, so btoa encodes the JSON directly.
  const json = JSON.stringify(rsPlanFields(household));
  return `${RETIREMENT_SCENARIO_APP_URL}#plan=${btoa(json)}${RS_HANDOFF_TAGS}`;
}
