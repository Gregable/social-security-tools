import { describe, expect, it } from 'vitest';
import { Birthdate } from '#lib/birthday.ts';
import { IntegrationContext } from '#lib/components/integrations/integration-context.ts';
import {
  type BtfHousehold,
  type BtfHouseholdInputs,
  bridgeToFiUrl,
  btfClaimAge,
  btfClaimAgeLabel,
  btfShareSettings,
  buildBtfHousehold,
} from '#lib/integrations/bridgetofi.ts';
import { Money } from '#lib/money.ts';
import { MonthDate, MonthDuration } from '#lib/month-time.ts';
import { Recipient } from '#lib/recipient.ts';

/** November 2026. */
const NOW = MonthDate.initFromYearsMonths({ years: 2026, months: 10 });

function age(years: number, months: number): MonthDuration {
  return MonthDuration.initFromYearsMonths({ years, months });
}

function person(name: string, pia: number, birthdate: Birthdate): Recipient {
  const r = new Recipient();
  r.name = name;
  r.setPia(Money.from(pia));
  r.birthdate = birthdate;
  return r;
}

function atAge(r: Recipient, years: number, months = 0): MonthDate {
  return r.birthdate.dateAtSsaAge(age(years, months));
}

function single(
  r: Recipient,
  filingDate: MonthDate | null,
  now = NOW
): BtfHouseholdInputs {
  return {
    context: new IntegrationContext(r, null),
    recipientFilingDate: filingDate,
    spouseFilingDate: null,
    now,
  };
}

function couple(
  recipient: Recipient,
  recipientFilingDate: MonthDate | null,
  spouse: Recipient,
  spouseFilingDate: MonthDate | null
): BtfHouseholdInputs {
  return {
    context: new IntegrationContext(recipient, spouse),
    recipientFilingDate,
    spouseFilingDate,
    now: NOW,
  };
}

function build(inputs: BtfHouseholdInputs): BtfHousehold {
  const household = buildBtfHousehold(inputs);
  if (household === null) throw new Error('expected a household');
  return household;
}

describe('btfClaimAge', () => {
  it('rounds to the nearest whole year', () => {
    expect(btfClaimAge(age(66, 5))).toBe(66);
    expect(btfClaimAge(age(66, 6))).toBe(67);
    expect(btfClaimAge(age(67, 0))).toBe(67);
  });

  it('stays within 62 to 70', () => {
    expect(btfClaimAge(age(61, 11))).toBe(62);
    expect(btfClaimAge(age(70, 6))).toBe(70);
  });
});

describe('btfClaimAgeLabel', () => {
  it("matches BridgeToFI's Claim Age choices", () => {
    expect([62, 63, 67, 69, 70].map(btfClaimAgeLabel)).toEqual([
      '62 (Early)',
      '63',
      '67 (Full)',
      '69',
      '70 (Max)',
    ]);
  });
});

describe('buildBtfHousehold', () => {
  it('sends the age-67 amount for a claim age still ahead', () => {
    const alex = person('Alex', 2000, Birthdate.FromYMD(1965, 3, 15));
    const household = build(single(alex, atAge(alex, 68, 3)));

    expect(household.partner).toBeNull();
    expect(household.you).toMatchObject({
      role: 'you',
      recipient: alex,
      currentAge: 61,
      claimAge: 68,
      basis: 'age-67',
    });
    expect(household.you.monthlyBenefit.value()).toBe(2000);
    expect(household.you.filingAge).toEqual(age(68, 3));
  });

  it('includes delayed credits up to 67 when full retirement age is earlier', () => {
    // Born June 1959: full retirement age 66 and 10 months. Filing at 67 earns
    // 2 months of 2/3% credits: $2,000 * 1.01333 = $2,026.67, paid as $2,026.
    const alex = person('Alex', 2000, Birthdate.FromYMD(1959, 5, 15));
    const household = build(single(alex, atAge(alex, 69)));

    expect(household.you).toMatchObject({ basis: 'age-67', claimAge: 69 });
    expect(household.you.monthlyBenefit.value()).toBe(2026);
  });

  it('sends the current benefit for someone already paid', () => {
    // Born June 1958, filed at 64: 32 months early, 17.78% reduction.
    const alex = person('Alex', 2000, Birthdate.FromYMD(1958, 5, 15));
    const household = build(single(alex, atAge(alex, 64)));

    expect(household.you).toMatchObject({
      currentAge: 68,
      claimAge: 64,
      basis: 'paid',
    });
    expect(household.you.monthlyBenefit.value()).toBe(1644);
  });

  it('keeps a paid claim age from passing the current age', () => {
    // Born April 1960, filed last month at 66 and 6 months. Rounding gives 67,
    // which BridgeToFI would treat as not yet claimed for a 66 year old.
    const alex = person('Alex', 2000, Birthdate.FromYMD(1960, 3, 15));
    const household = build(single(alex, atAge(alex, 66, 6)));

    expect(household.you).toMatchObject({
      currentAge: 66,
      claimAge: 66,
      basis: 'paid',
    });
    expect(household.you.monthlyBenefit.value()).toBe(1933);
  });

  it('sends the filing-date benefit when the claim age is already reached', () => {
    // Born June 1958, filing this month at 68 and 5 months: 21 months of
    // credits past 66 and 8 months, $2,000 * 1.14 = $2,280. BridgeToFI reads
    // the amount as the payment itself, so it is not the age-67 amount.
    const alex = person('Alex', 2000, Birthdate.FromYMD(1958, 5, 15));
    const household = build(single(alex, NOW));

    expect(household.you).toMatchObject({
      currentAge: 68,
      claimAge: 68,
      basis: 'filing-date',
    });
    expect(household.you.monthlyBenefit.value()).toBe(2280);
  });

  it('counts the current age from the calendar birth month', () => {
    // Born April 1, 1965. In March 2027 SSA counts 62, the calendar says 61.
    const alex = person('Alex', 2000, Birthdate.FromYMD(1965, 3, 1));
    const now = MonthDate.initFromYearsMonths({ years: 2027, months: 2 });
    const household = build(single(alex, atAge(alex, 67), now));
    expect(household.you.currentAge).toBe(61);
  });

  it('keeps the first person as "you", whoever earns more', () => {
    const alex = person('Alex', 900, Birthdate.FromYMD(1966, 0, 10));
    const chris = person('Chris', 2600, Birthdate.FromYMD(1964, 7, 20));
    const household = build(
      couple(alex, atAge(alex, 65), chris, atAge(chris, 70))
    );

    expect(household.you).toMatchObject({ recipient: alex, claimAge: 65 });
    expect(household.partner).toMatchObject({
      role: 'partner',
      recipient: chris,
      claimAge: 70,
    });
    expect(household.you.monthlyBenefit.value()).toBe(900);
    expect(household.partner?.monthlyBenefit.value()).toBe(2600);
  });

  it('sends $0 for a spouse with a $0 PIA', () => {
    const alex = person('Alex', 2600, Birthdate.FromYMD(1964, 7, 20));
    const chris = person('Chris', 0, Birthdate.FromYMD(1966, 0, 10));
    const household = build(
      couple(alex, atAge(alex, 67), chris, atAge(chris, 66))
    );

    expect(household.partner).toMatchObject({ claimAge: 66 });
    expect(household.partner?.monthlyBenefit.value()).toBe(0);
  });

  it('returns null when every PIA is $0', () => {
    const alex = person('Alex', 0, Birthdate.FromYMD(1964, 7, 20));
    const chris = person('Chris', 0, Birthdate.FromYMD(1966, 0, 10));
    expect(
      buildBtfHousehold(couple(alex, atAge(alex, 67), chris, atAge(chris, 67)))
    ).toBeNull();
    expect(buildBtfHousehold(single(alex, atAge(alex, 67)))).toBeNull();
  });

  it('returns null without a filing date', () => {
    const alex = person('Alex', 2000, Birthdate.FromYMD(1965, 3, 15));
    const chris = person('Chris', 1200, Birthdate.FromYMD(1966, 0, 10));
    expect(buildBtfHousehold(single(alex, null))).toBeNull();
    expect(
      buildBtfHousehold(couple(alex, atAge(alex, 67), chris, null))
    ).toBeNull();
    expect(
      buildBtfHousehold(couple(alex, null, chris, atAge(chris, 67)))
    ).toBeNull();
  });

  it('builds a household when only the partner has a benefit', () => {
    const alex = person('Alex', 0, Birthdate.FromYMD(1964, 7, 20));
    const chris = person('Chris', 2600, Birthdate.FromYMD(1966, 0, 10));
    const household = build(
      couple(alex, atAge(alex, 67), chris, atAge(chris, 67))
    );

    expect(household.you.monthlyBenefit.value()).toBe(0);
    expect(household.partner?.monthlyBenefit.value()).toBe(2600);
  });

  it('goes by age, not date, for a claim age already reached', () => {
    // Born October 1960: 66 in November 2026. Filing in March 2027 at 66 and
    // 5 months rounds to 66, which BridgeToFI already reads as being paid.
    const alex = person('Alex', 2000, Birthdate.FromYMD(1960, 9, 15));
    const march2027 = MonthDate.initFromYearsMonths({ years: 2027, months: 2 });
    const household = build(single(alex, march2027));

    expect(household.you).toMatchObject({
      currentAge: 66,
      claimAge: 66,
      basis: 'filing-date',
    });
    expect(household.you.monthlyBenefit.value()).toBe(1922);
  });

  it('includes delayed credits not yet paid for a recent claim', () => {
    // Born June 1958, filed August 2026, 18 months past full retirement age:
    // $2,240 from January 2027, though less is paid before then.
    const alex = person('Alex', 2000, Birthdate.FromYMD(1958, 5, 15));
    const august2026 = MonthDate.initFromYearsMonths({
      years: 2026,
      months: 7,
    });
    const household = build(single(alex, august2026));

    expect(household.you.basis).toBe('paid');
    expect(household.you.monthlyBenefit.value()).toBe(2240);
  });
});

describe('btfShareSettings', () => {
  it('describes a single person, with numbers as strings', () => {
    const alex = person('Alex', 2000, Birthdate.FromYMD(1965, 3, 15));
    expect(btfShareSettings(build(single(alex, atAge(alex, 67))))).toEqual({
      currentAge: '61',
      enableSS: true,
      ssAmount: '2000',
      ssStartAge: '67',
    });
  });

  it('adds the partner and the spousal option for a couple', () => {
    // A $0 amount must be the string "0": BridgeToFI keeps its default for a
    // numeric 0.
    const alex = person('Alex', 2600, Birthdate.FromYMD(1964, 7, 20));
    const chris = person('Chris', 0, Birthdate.FromYMD(1966, 0, 10));
    const household = build(
      couple(alex, atAge(alex, 70), chris, atAge(chris, 66))
    );

    expect(btfShareSettings(household)).toEqual({
      currentAge: '62',
      enableSS: true,
      ssAmount: '2600',
      ssStartAge: '70',
      enablePartner: true,
      partnerAge: '60',
      partnerSSAmount: '0',
      partnerSSAge: '66',
      enableSpousalSS: true,
    });
  });
});

describe('bridgeToFiUrl', () => {
  it('is read back by the steps BridgeToFI uses', () => {
    const alex = person('Alex', 2000, Birthdate.FromYMD(1965, 3, 15));
    const chris = person('Chris', 1200, Birthdate.FromYMD(1966, 0, 10));
    const household = build(
      couple(alex, atAge(alex, 67), chris, atAge(chris, 67))
    );
    const url = new URL(bridgeToFiUrl(household));

    expect(url.origin + url.pathname).toBe('https://bridgetofi.com/');
    const share = url.searchParams.get('share') ?? '';
    expect(JSON.parse(decodeURIComponent(atob(share)))).toEqual({
      v: 2,
      region: 'US',
      dataCurrency: 'US',
      settings: btfShareSettings(household),
    });
  });
});
