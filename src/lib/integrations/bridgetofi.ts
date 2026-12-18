/**
 * Social Security inputs for BridgeToFI (bridgetofi.com).
 *
 * BridgeToFI takes, for each person, a current age, a "Monthly Benefit" and a
 * whole-year "Claim Age" from 62 to 70. While the claim age is still ahead,
 * the benefit is the amount for filing at 67 (its full retirement age for
 * everyone) in today's dollars, and BridgeToFI applies the early or late
 * claiming adjustment. Once the current age has reached the claim age, it
 * reads the benefit as the payment actually received and applies none. It
 * works out spousal and survivor benefits itself.
 *
 * `?share=<base64 of percent-encoded JSON>` loads those settings over its
 * defaults. A visitor who already has a plan saved sees the result as a
 * temporary shared plan, so the report also lists the values to type in.
 */

import { benefitOnDate } from '#lib/benefit-calculator.ts';
import type { IntegrationContext } from '#lib/components/integrations/integration-context.ts';
import type { Money } from '#lib/money.ts';
import { MonthDate, MonthDuration } from '#lib/month-time.ts';
import type { Recipient } from '#lib/recipient.ts';

export const BRIDGETOFI_URL = 'https://bridgetofi.com/';

/** BridgeToFI's full retirement age, used for everyone. */
const BTF_FRA_YEARS = 67;
const BTF_MIN_CLAIM_AGE = 62;
const BTF_MAX_CLAIM_AGE = 70;

/** "You" and the partner, in BridgeToFI's terms. */
export type BtfRole = 'you' | 'partner';

/** Which benefit amount is entered. */
export type BtfBasis =
  /** The benefit for filing at SSA age 67; the claim age is still ahead. */
  | 'age-67'
  /**
   * Not yet paid, but the claim age is already reached, so BridgeToFI takes
   * the amount as the payment: the benefit at the chosen filing date.
   */
  | 'filing-date'
  /**
   * Filed before this month: the benefit a year after filing, so it includes
   * delayed credits that may not be paid until January.
   */
  | 'paid';

export interface BtfPerson {
  readonly role: BtfRole;
  readonly recipient: Recipient;
  /** Age in whole years this month, from the calendar birth month. */
  readonly currentAge: number;
  readonly filingDate: MonthDate;
  /** SSA age at the filing month. */
  readonly filingAge: MonthDuration;
  /** The filing age in whole years, as BridgeToFI takes it. */
  readonly claimAge: number;
  readonly basis: BtfBasis;
  /** Own-record monthly benefit in whole dollars; $0 with a $0 PIA. */
  readonly monthlyBenefit: Money;
}

export interface BtfHousehold {
  readonly you: BtfPerson;
  /** Null for a single person. */
  readonly partner: BtfPerson | null;
}

export interface BtfHouseholdInputs {
  readonly context: IntegrationContext;
  /** The filing month of `context.recipient`, or null if none is chosen. */
  readonly recipientFilingDate: MonthDate | null;
  /** The filing month of `context.spouse`, or null if none or no spouse. */
  readonly spouseFilingDate: MonthDate | null;
  /** The current month. Benefits that began earlier are already paid. */
  readonly now: MonthDate;
}

/** A filing age rounded to the nearest whole year, within 62 to 70. */
export function btfClaimAge(filingAge: MonthDuration): number {
  const years = Math.round(filingAge.asMonths() / 12);
  return Math.min(BTF_MAX_CLAIM_AGE, Math.max(BTF_MIN_CLAIM_AGE, years));
}

/** A claim age as BridgeToFI's "Claim Age" dropdown shows it. */
export function btfClaimAgeLabel(claimAge: number): string {
  switch (claimAge) {
    case BTF_MIN_CLAIM_AGE:
      return `${claimAge} (Early)`;
    case BTF_FRA_YEARS:
      return `${claimAge} (Full)`;
    case BTF_MAX_CLAIM_AGE:
      return `${claimAge} (Max)`;
    default:
      return String(claimAge);
  }
}

/** A benefit as typed into BridgeToFI's number box: plain digits. */
export function btfAmountInput(amount: Money): string {
  return amount.value().toFixed(0);
}

/** True when a person has no benefit on their own record. */
export function btfHasZeroPia(r: Recipient): boolean {
  return r.pia().primaryInsuranceAmount().cents() <= 0;
}

function currentAgeOf(r: Recipient, now: MonthDate): number {
  const birthMonth = MonthDate.initFromYearsMonths({
    years: r.birthdate.layBirthYear(),
    months: r.birthdate.layBirthMonth(),
  });
  return now.subtractDate(birthMonth).years();
}

/**
 * The benefit for filing in a month, evaluated a year later so delayed
 * credits for the filing year are included.
 */
function benefitFiledAt(r: Recipient, filingDate: MonthDate): Money {
  return benefitOnDate(
    r,
    filingDate,
    filingDate.addDuration(MonthDuration.OneYear())
  );
}

function benefitAt67(r: Recipient): Money {
  return benefitFiledAt(
    r,
    r.birthdate.dateAtSsaAge(
      MonthDuration.initFromYearsMonths({ years: BTF_FRA_YEARS, months: 0 })
    )
  );
}

function person(
  inputs: BtfHouseholdInputs,
  r: Recipient,
  role: BtfRole,
  filingDate: MonthDate
): BtfPerson {
  const currentAge = currentAgeOf(r, inputs.now);
  const filingAge = r.birthdate.ageAtSsaDate(filingDate);
  const rounded = btfClaimAge(filingAge);
  const paid = filingDate.lessThan(inputs.now);
  // Rounding up must not move a claim that has happened into the future.
  const claimAge = paid ? Math.min(rounded, currentAge) : rounded;
  let basis: BtfBasis = 'age-67';
  if (paid) {
    basis = 'paid';
  } else if (claimAge <= currentAge) {
    basis = 'filing-date';
  }
  return {
    role,
    recipient: r,
    currentAge,
    filingDate,
    filingAge,
    claimAge,
    basis,
    monthlyBenefit:
      basis === 'age-67' ? benefitAt67(r) : benefitFiledAt(r, filingDate),
  };
}

/**
 * The household as BridgeToFI takes it, for the chosen filing dates. The
 * first person is "you". Returns null when there is nothing to enter: every
 * PIA is $0, or a filing date is missing.
 */
export function buildBtfHousehold(
  inputs: BtfHouseholdInputs
): BtfHousehold | null {
  const { context, recipientFilingDate, spouseFilingDate } = inputs;
  const { recipient, spouse } = context;
  if (btfHasZeroPia(context.higherEarner())) return null;
  if (recipientFilingDate === null) return null;

  const you = person(inputs, recipient, 'you', recipientFilingDate);
  if (spouse === null) return { you, partner: null };
  if (spouseFilingDate === null) return null;
  return {
    you,
    partner: person(inputs, spouse, 'partner', spouseFilingDate),
  };
}

/** The household's people, "you" first. */
export function btfPeople(household: BtfHousehold): readonly BtfPerson[] {
  const { you, partner } = household;
  return partner === null ? [you] : [you, partner];
}

/** A share link's settings, by BridgeToFI's input ids. */
export type BtfSettings = Record<string, string | boolean>;

/**
 * The settings a share link sets. Numbers are strings because BridgeToFI
 * keeps its default for a numeric 0.
 */
export function btfShareSettings(household: BtfHousehold): BtfSettings {
  const { you, partner } = household;
  const settings: BtfSettings = {
    currentAge: String(you.currentAge),
    enableSS: true,
    ssAmount: btfAmountInput(you.monthlyBenefit),
    ssStartAge: String(you.claimAge),
  };
  if (partner === null) return settings;
  return {
    ...settings,
    enablePartner: true,
    partnerAge: String(partner.currentAge),
    partnerSSAmount: btfAmountInput(partner.monthlyBenefit),
    partnerSSAge: String(partner.claimAge),
    enableSpousalSS: true,
  };
}

/** A link that opens BridgeToFI with the household's Social Security. */
export function bridgeToFiUrl(household: BtfHousehold): string {
  const json = JSON.stringify({
    v: 2,
    region: 'US',
    dataCurrency: 'US',
    settings: btfShareSettings(household),
  });
  // Base64 can contain "+", which a query string would turn into a space.
  const share = encodeURIComponent(btoa(encodeURIComponent(json)));
  return `${BRIDGETOFI_URL}?share=${share}`;
}
