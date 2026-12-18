import posthog from 'posthog-js';
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Birthdate } from '#lib/birthday.ts';
import ReportEnd from '#lib/components/integrations/bridgetofi.com/ReportEnd.svelte';
import { recipientFilingDate, spouseFilingDate } from '#lib/context.ts';
import { Money } from '#lib/money.ts';
import { MonthDate } from '#lib/month-time.ts';
import { Recipient } from '#lib/recipient.ts';

vi.mock('posthog-js', () => ({ default: { capture: vi.fn() } }));

function month(years: number, months: number): MonthDate {
  return MonthDate.initFromYearsMonths({ years, months });
}

function person(name: string, pia: number, birthdate: Birthdate): Recipient {
  const r = new Recipient();
  r.name = name;
  r.setPia(Money.from(pia));
  r.birthdate = birthdate;
  return r;
}

/** Text with whitespace runs collapsed, independent of template layout. */
function text(el: Element | null): string {
  return (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
}

function link(target: HTMLElement): HTMLAnchorElement {
  const a = target.querySelector<HTMLAnchorElement>('.visit-link a');
  if (!a) throw new Error('no link');
  return a;
}

function settingsOf(target: HTMLElement): Record<string, unknown> {
  const share = new URL(link(target).href).searchParams.get('share') ?? '';
  return JSON.parse(decodeURIComponent(atob(share))).settings;
}

/** "label: value" for each field, per person block. */
function rows(target: HTMLElement): string[][] {
  return Array.from(target.querySelectorAll('.person')).map((block) =>
    Array.from(block.querySelectorAll('.field')).map(
      (field) =>
        `${text(field.querySelector('.label'))}: ${text(field.querySelector('.value'))}`
    )
  );
}

function notes(target: HTMLElement): string[] {
  return Array.from(target.querySelectorAll('.note')).map(text);
}

describe('BridgeToFI report end', () => {
  const cleanups: Array<() => void> = [];

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(Date.UTC(2026, 10, 15)));
    vi.mocked(posthog.capture).mockClear();
    recipientFilingDate.set(null);
    spouseFilingDate.set(null);
  });

  afterEach(() => {
    for (const cleanup of cleanups.splice(0)) cleanup();
    vi.useRealTimers();
  });

  function render(props: {
    recipient: Recipient;
    spouse: Recipient | null;
  }): HTMLElement {
    const target = document.createElement('div');
    document.body.appendChild(target);
    const component = mount(ReportEnd, { target, props });
    flushSync();
    cleanups.push(() => {
      unmount(component);
      target.remove();
    });
    return target;
  }

  it('links a single person with their benefit and claim age', () => {
    const alex = person('Alex', 2400, Birthdate.FromYMD(1965, 3, 15));
    recipientFilingDate.set(month(2033, 3)); // Alex at 68
    const target = render({ recipient: alex, spouse: null });

    expect(settingsOf(target)).toEqual({
      currentAge: '61',
      enableSS: true,
      ssAmount: '2400',
      ssStartAge: '68',
    });
    expect(rows(target)).toEqual([['Monthly Benefit: 2400', 'Claim Age: 68']]);
    expect(Array.from(target.querySelectorAll('.person h4')).map(text)).toEqual(
      ['Social Security (SS)']
    );
    expect(notes(target)).toEqual([]);
    expect(text(target)).not.toContain('Spousal/Survivor Benefit');
    expect(text(target)).toContain(
      'The link includes your age, benefit amount and claim age.'
    );
    expect(text(target)).toContain('Do not select Keep this plan');
    expect(text(target)).toContain('Select Back to my plan instead.');
    expect(text(target)).toContain(
      'For a claim age still ahead, BridgeToFI applies the early or late claiming adjustment itself.'
    );
    expect(text(target)).toContain(
      'It starts with sample accounts, spending and a retirement age; replace them with yours.'
    );
    expect(text(target)).toContain(
      'If BridgeToFI is in Simple mode, select Switch to Advanced.'
    );
  });

  it('records a click on the link', () => {
    const alex = person('Alex', 2400, Birthdate.FromYMD(1965, 3, 15));
    recipientFilingDate.set(month(2032, 3));
    const target = render({ recipient: alex, spouse: null });

    link(target).addEventListener('click', (e) => e.preventDefault());
    link(target).click();
    expect(posthog.capture).toHaveBeenCalledWith('Outbound: Clicked', {
      destination: 'bridgetofi',
      placement: 'integration-report-end',
    });
  });

  it('lists both people of a couple, the first as "you"', () => {
    const alex = person('Alex', 900, Birthdate.FromYMD(1966, 0, 10));
    const chris = person('Chris', 2600, Birthdate.FromYMD(1964, 7, 20));
    alex.markFirst();
    chris.markSecond();
    recipientFilingDate.set(month(2031, 0)); // Alex at 65
    spouseFilingDate.set(month(2034, 7)); // Chris at 70
    const target = render({ recipient: alex, spouse: chris });

    expect(settingsOf(target)).toMatchObject({
      ssAmount: '900',
      partnerSSAmount: '2600',
      enableSpousalSS: true,
    });
    expect(Array.from(target.querySelectorAll('.person h4')).map(text)).toEqual(
      ['Social Security (SS) · Alex', "Partner's Social Security (SS) · Chris"]
    );
    expect(rows(target)).toEqual([
      ['Monthly Benefit: 900', 'Claim Age: 65'],
      ['Monthly Benefit: 2600', 'Claim Age: 70 (Max)'],
    ]);
    expect(text(target)).toContain('Add Partner/Spouse (with Age 62)');
    expect(text(target)).toContain(
      'BridgeToFI also works out spousal and survivor benefits.'
    );
    expect(text(target)).toContain('Spousal/Survivor Benefit');
    expect(text(target)).toContain(
      'The link includes your ages, benefit amounts and claim ages.'
    );
  });

  it('names each copy button for its person and copies plain digits', () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });
    const alex = person('Alex', 900, Birthdate.FromYMD(1966, 0, 10));
    const chris = person('Chris', 2600, Birthdate.FromYMD(1964, 7, 20));
    alex.markFirst();
    chris.markSecond();
    recipientFilingDate.set(month(2031, 0));
    spouseFilingDate.set(month(2034, 7));
    const target = render({ recipient: alex, spouse: chris });
    flushSync();

    expect(
      Array.from(target.querySelectorAll('.copy-btn')).map((b) =>
        b.getAttribute('aria-label')
      )
    ).toEqual(['Copy Monthly Benefit (Alex)', 'Copy Monthly Benefit (Chris)']);
    for (const button of target.querySelectorAll<HTMLButtonElement>(
      '.copy-btn'
    )) {
      button.click();
    }
    expect(writeText.mock.calls).toEqual([['900'], ['2600']]);
  });

  it('explains a rounded claim age and an earlier full retirement age', () => {
    // Born June 1959: full retirement age 66 and 10 months.
    const alex = person('Alex', 2000, Birthdate.FromYMD(1959, 5, 15));
    recipientFilingDate.set(month(2028, 1)); // Alex at 68 and 8 months
    const target = render({ recipient: alex, spouse: null });

    expect(notes(target)).toEqual([
      'BridgeToFI takes claim ages in whole years, so a filing age of 68 years 8 months is entered as 69.',
      "BridgeToFI uses 67 as everyone's full retirement age. Your full retirement age is 66 years 10 months, so the amount above is the benefit for filing at 67.",
    ]);
  });

  it('explains the amount when the claim age is already reached', () => {
    // Born June 1958: 68 now, filing this month at 68 and 5 months.
    const alex = person('Alex', 2000, Birthdate.FromYMD(1958, 5, 15));
    recipientFilingDate.set(month(2026, 10));
    const target = render({ recipient: alex, spouse: null });

    expect(rows(target)).toEqual([['Monthly Benefit: 2280', 'Claim Age: 68']]);
    expect(notes(target)).toContain(
      'This claim age has been reached, so BridgeToFI uses the amount as the actual payment, with no claiming adjustment. It is the benefit for filing in November 2026. Check that Current Age there is 68.'
    );
    expect(text(target)).not.toContain('For a claim age still ahead');
  });

  it('asks for the age a benefit already paid depends on', () => {
    const alex = person('Alex', 2000, Birthdate.FromYMD(1958, 5, 15));
    recipientFilingDate.set(month(2022, 5)); // Alex at 64
    const target = render({ recipient: alex, spouse: null });

    expect(rows(target)).toEqual([['Monthly Benefit: 1644', 'Claim Age: 64']]);
    expect(notes(target)).toEqual([
      'BridgeToFI uses this amount as the payment being received, with no claiming adjustment. Check that Current Age there is 68.',
    ]);
    expect(text(target)).not.toContain('For a claim age still ahead');
  });

  it("asks for the partner's Age when the partner is already paid", () => {
    const alex = person('Alex', 2600, Birthdate.FromYMD(1964, 7, 20));
    const chris = person('Chris', 1000, Birthdate.FromYMD(1962, 2, 10));
    alex.markFirst();
    chris.markSecond();
    recipientFilingDate.set(month(2034, 7)); // Alex at 70
    spouseFilingDate.set(month(2024, 3)); // Chris at 62 and 1 month
    const target = render({ recipient: alex, spouse: chris });

    expect(notes(target)).toContain(
      "BridgeToFI uses this amount as the payment being received, with no claiming adjustment. Check that the partner's Age there is 64."
    );
  });

  it('explains a claim age lowered to the current age', () => {
    // Born April 1960: 66 now, filed last month at 66 and 6 months.
    const alex = person('Alex', 2000, Birthdate.FromYMD(1960, 3, 15));
    recipientFilingDate.set(month(2026, 9));
    const target = render({ recipient: alex, spouse: null });

    expect(notes(target)[0]).toBe(
      'BridgeToFI treats a claim age above the current age as not yet claimed, so a filing age of 66 years 6 months is entered as 66.'
    );
  });

  it('explains a claim age rounded down', () => {
    const alex = person('Alex', 2400, Birthdate.FromYMD(1965, 3, 15));
    recipientFilingDate.set(month(2033, 6)); // Alex at 68 and 3 months
    const target = render({ recipient: alex, spouse: null });

    expect(notes(target)).toEqual([
      'BridgeToFI takes claim ages in whole years, so a filing age of 68 years 3 months is entered as 68.',
    ]);
  });

  it('links a couple whose first person has a $0 PIA', () => {
    const alex = person('Alex', 0, Birthdate.FromYMD(1964, 7, 20));
    const chris = person('Chris', 2600, Birthdate.FromYMD(1966, 0, 10));
    alex.markFirst();
    chris.markSecond();
    recipientFilingDate.set(month(2031, 7)); // Alex at 67
    spouseFilingDate.set(month(2033, 0)); // Chris at 67
    const target = render({ recipient: alex, spouse: chris });

    expect(settingsOf(target)).toMatchObject({
      ssAmount: '0',
      partnerSSAmount: '2600',
    });
  });

  it('adds no amount note for a person with a $0 PIA', () => {
    // Sam, born June 1959, has a full retirement age before 67.
    const alex = person('Alex', 2600, Birthdate.FromYMD(1964, 7, 20));
    const sam = person('Sam', 0, Birthdate.FromYMD(1959, 5, 15));
    alex.markFirst();
    sam.markSecond();
    recipientFilingDate.set(month(2031, 7)); // Alex at 67
    spouseFilingDate.set(month(2028, 5)); // Sam at 69
    const target = render({ recipient: alex, spouse: sam });

    expect(rows(target)[1]).toEqual(['Monthly Benefit: 0', 'Claim Age: 69']);
    expect(notes(target)).toEqual([]);
  });

  it('follows a filing date changed after the report is shown', () => {
    const alex = person('Alex', 2400, Birthdate.FromYMD(1965, 3, 15));
    const target = render({ recipient: alex, spouse: null });

    recipientFilingDate.set(month(2032, 3)); // Alex at 67
    flushSync();
    expect(settingsOf(target).ssStartAge).toBe('67');

    recipientFilingDate.set(month(2035, 3)); // Alex at 70
    flushSync();
    expect(settingsOf(target).ssStartAge).toBe('70');
    expect(rows(target)[0][1]).toBe('Claim Age: 70 (Max)');
  });

  it("draws each person's checkboxes as checked, as BridgeToFI orders them", () => {
    const alex = person('Alex', 900, Birthdate.FromYMD(1966, 0, 10));
    const chris = person('Chris', 2600, Birthdate.FromYMD(1964, 7, 20));
    alex.markFirst();
    chris.markSecond();
    recipientFilingDate.set(month(2031, 0));
    spouseFilingDate.set(month(2034, 7));
    const target = render({ recipient: alex, spouse: chris });

    expect(
      Array.from(target.querySelectorAll('.person')).map((block) =>
        Array.from(block.querySelectorAll('.check')).map(text)
      )
    ).toEqual([
      ['Checked: Keeps up with inflation'],
      ['Checked: Keeps up with inflation', 'Checked: Spousal/Survivor Benefit'],
    ]);
  });

  it('says there is nothing to add with a $0 PIA', () => {
    const alex = person('Alex', 0, Birthdate.FromYMD(1965, 3, 15));
    recipientFilingDate.set(month(2032, 3));
    const target = render({ recipient: alex, spouse: null });

    expect(text(target)).toContain('there is no Social Security');
    expect(target.querySelector('.visit-link')).toBeNull();
  });

  it('asks for a filing date when none is chosen', () => {
    const alex = person('Alex', 2400, Birthdate.FromYMD(1965, 3, 15));
    const target = render({ recipient: alex, spouse: null });

    expect(text(target)).toContain('Choose a filing date');
    expect(target.querySelector('.visit-link')).toBeNull();
  });
});
