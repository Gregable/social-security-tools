import posthog from 'posthog-js';
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Birthdate } from '$lib/birthday';
import ReportEnd from '$lib/components/integrations/bridgetofi.com/ReportEnd.svelte';
import { recipientFilingDate, spouseFilingDate } from '$lib/context';
import { Money } from '$lib/money';
import { MonthDate } from '$lib/month-time';
import { Recipient } from '$lib/recipient';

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
    expect(rows(target)).toEqual([
      ['Monthly Benefit: $2,400', 'Claim Age: 68'],
    ]);
    expect(target.querySelector('.person h4')).toBeNull();
    expect(notes(target)).toEqual([]);
    expect(text(target)).not.toContain('Spousal/Survivor Benefit');
    expect(text(target)).toContain(
      'The link includes your age, benefit amount and claim age.'
    );
    expect(text(target)).toContain('Do not select Keep this plan');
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
      ['Alex (you)', 'Chris (your partner)']
    );
    expect(rows(target)).toEqual([
      ['Monthly Benefit: $900', 'Claim Age: 65'],
      ['Monthly Benefit: $2,600', 'Claim Age: 70 (Max)'],
    ]);
    expect(text(target)).toContain('Add Partner/Spouse');
    expect(text(target)).toContain('Spousal/Survivor Benefit');
    expect(text(target)).toContain(
      'The link includes your ages, benefit amounts and claim ages.'
    );
  });

  it('names each copy button for its person', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn() },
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

    expect(rows(target)).toEqual([
      ['Monthly Benefit: $2,280', 'Claim Age: 68'],
    ]);
    expect(notes(target)).toContain(
      'BridgeToFI treats a claim age that has been reached as a benefit being received, so the amount above is the benefit for filing in November 2026.'
    );
  });

  it('adds no amount note for a benefit already paid', () => {
    const alex = person('Alex', 2000, Birthdate.FromYMD(1958, 5, 15));
    recipientFilingDate.set(month(2022, 5)); // Alex at 64
    const target = render({ recipient: alex, spouse: null });

    expect(rows(target)).toEqual([
      ['Monthly Benefit: $1,644', 'Claim Age: 64'],
    ]);
    expect(notes(target)).toEqual([]);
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
