/**
 * The Social Security figures that the FI Calc, FIREProof, cFIREsim, FIRECalc
 * and Linopt report sections give for entry into those tools.
 *
 * Expected amounts are worked out by hand from SSA's rules: 2/3% of the PIA
 * more for each month after full retirement age (67 here, June 2031 for Alex);
 * 5/9% less for each of the first 36 months before it and 5/12% for each
 * month beyond those; each benefit rounded down to the dollar; and a spousal
 * benefit of half the higher PIA minus the lower earner's own PIA, or minus
 * their own benefit when that carries delayed credits.
 */

import type { Component } from 'svelte';
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { benefitOnDate } from '#lib/benefit-calculator.ts';
import { Birthdate } from '#lib/birthday.ts';
import CFireSim from '#lib/components/integrations/cfiresim.com/ReportEnd.svelte';
import FiCalc from '#lib/components/integrations/ficalc.app/ReportEnd.svelte';
import FireCalc from '#lib/components/integrations/firecalc.com/ReportEnd.svelte';
import FireProof from '#lib/components/integrations/fireproofme.com/ReportEnd.svelte';
import Linopt from '#lib/components/integrations/linopt.com/ReportEnd.svelte';
import { CURRENT_YEAR } from '#lib/constants.ts';
import { recipientFilingDate, spouseFilingDate } from '#lib/context.ts';
import { EarningRecord } from '#lib/earning-record.ts';
import { Money } from '#lib/money.ts';
import { MonthDate, MonthDuration } from '#lib/month-time.ts';
import { Recipient } from '#lib/recipient.ts';

vi.mock('posthog-js', () => ({ default: { capture: vi.fn() } }));

type ReportEnd = Component<{ recipient: Recipient; spouse: Recipient | null }>;

/** An annual amount and when it starts, in the tool's own terms. */
interface Figures {
  annual: number;
  start: number;
}

interface PersonalFigures {
  recipient: Figures;
  spouse: Figures;
}

/** `month(2031, 6)` is June 2031. */
function month(year: number, calendarMonth: number): MonthDate {
  return MonthDate.initFromYearsMonths({
    years: year,
    months: calendarMonth - 1,
  });
}

function person(name: string, pia: number, birthdate: Birthdate): Recipient {
  const r = new Recipient();
  r.name = name;
  r.setPia(Money.from(pia));
  r.birthdate = birthdate;
  return r;
}

function dollars(text: string | null | undefined): number {
  return Number((text ?? '').replace(/[$,\s]/g, ''));
}

/** Text with whitespace runs collapsed, independent of template layout. */
function text(el: Element | null | undefined): string {
  return (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
}

// ---------------------------------------------------------------------------
// Readers: what each section tells the user to enter.
// ---------------------------------------------------------------------------

function fiCalcIncome(target: HTMLElement, name: string): Figures {
  const href = target.querySelector<HTMLAnchorElement>('.visit-link a')?.href;
  const incomes = JSON.parse(
    new URL(href ?? '').searchParams.get('additionalIncome') ?? '[]'
  ) as { name: string; value: number; startYearNumber: number }[];
  const income = incomes.find((i) => i.name === name);
  if (!income) throw new Error(`FI Calc has no "${name}" income`);
  return { annual: income.value, start: income.startYearNumber };
}

function fireProofEntry(target: HTMLElement, name: string): Figures {
  for (const item of target.querySelectorAll('.entry-item')) {
    const [label, amount, year] = Array.from(
      item.querySelectorAll('.field-value')
    ).map(text);
    if (label === name) return { annual: dollars(amount), start: Number(year) };
  }
  throw new Error(`FIREProof has no "${name}" entry`);
}

function cFireSimCard(card: Element | null | undefined): Figures {
  const field = Array.from(card?.querySelectorAll('.field-grid > div') ?? []);
  const start = field.find((f) => /Start Year/.test(text(f)));
  return {
    annual: dollars(card?.querySelector('code')?.textContent),
    // The year is followed by a note in <small>.
    start: Number.parseInt(text(start?.querySelector('.field-value')), 10),
  };
}

/** Each section's figures for a couple's own benefits. */
const PERSONAL: ReadonlyArray<
  [string, ReportEnd, (target: HTMLElement) => PersonalFigures]
> = [
  [
    'FI Calc',
    FiCalc,
    (t) => ({
      recipient: fiCalcIncome(t, 'Alex – Personal benefit'),
      spouse: fiCalcIncome(t, 'Chris – Personal benefit'),
    }),
  ],
  [
    'FIREProof',
    FireProof,
    (t) => ({
      recipient: fireProofEntry(t, 'Alex SS Benefit'),
      spouse: fireProofEntry(t, 'Chris SS Benefit'),
    }),
  ],
  [
    'cFIREsim',
    CFireSim,
    (t) => ({
      recipient: cFireSimCard(t.querySelectorAll('.ss-card')[0]),
      spouse: cFireSimCard(t.querySelectorAll('.ss-card')[1]),
    }),
  ],
  ['FIRECalc', FireCalc, fireCalcFigures],
  ['Linopt', Linopt, linoptFigures],
];

/** The sections that list the spousal benefit on its own. */
const SPOUSAL: ReadonlyArray<
  [string, ReportEnd, (target: HTMLElement) => Figures]
> = [
  ['FI Calc', FiCalc, (t) => fiCalcIncome(t, 'Chris – Spousal benefit')],
  ['FIREProof', FireProof, (t) => fireProofEntry(t, 'Chris Spousal SS')],
  [
    'cFIREsim',
    CFireSim,
    (t) => cFireSimCard(t.querySelector('.adjustment-card')),
  ],
];

function fireCalcFigures(target: HTMLElement): PersonalFigures {
  const [annual1, year1, annual2, year2] = Array.from(
    target.querySelectorAll<HTMLInputElement>('.ss-table input')
  ).map((input) => Number(input.value));
  return {
    recipient: { annual: annual1, start: year1 },
    spouse: { annual: annual2, start: year2 },
  };
}

function setLinoptInflation(target: HTMLElement, percent: number): void {
  const input = target.querySelector<HTMLInputElement>('#inflation-rate');
  if (!input) throw new Error('Linopt has no inflation rate');
  input.value = String(percent);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  flushSync();
}

/**
 * Linopt takes ages, and thousands of dollars inflated to the start year.
 * Read with no inflation, the amounts are in today's dollars.
 */
function linoptFigures(target: HTMLElement): PersonalFigures {
  setLinoptInflation(target, 0);
  const [annual1, annual2, age1, age2] = Array.from(
    target.querySelectorAll('.readonly-field')
  ).map((field) => Number(text(field)));
  return {
    recipient: { annual: Math.round(annual1 * 1000), start: age1 },
    spouse: { annual: Math.round(annual2 * 1000), start: age2 },
  };
}

/** The "Combined Personal + Spousal Benefit" option's preview. */
function combinedPreview(target: HTMLElement): string {
  return text(target.querySelectorAll('.option-preview')[1]);
}

function chooseCombined(target: HTMLElement): void {
  target.querySelectorAll<HTMLInputElement>('input[type=radio]')[1].click();
  flushSync();
}

describe('report section figures', () => {
  let alex: Recipient;
  let cleanups: Array<() => void> = [];

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(Date.UTC(2026, 11, 15)));
    alex = person('Alex', 2500, Birthdate.FromYMD(1964, 5, 15));
    alex.markFirst();
  });

  afterEach(() => {
    for (const cleanup of cleanups) cleanup();
    cleanups = [];
    recipientFilingDate.set(null);
    spouseFilingDate.set(null);
    vi.useRealTimers();
  });

  function chrisBorn(year: number): Recipient {
    const chris = person('Chris', 600, Birthdate.FromYMD(year, 6, 10));
    chris.markSecond();
    return chris;
  }

  function render(component: ReportEnd, spouse: Recipient | null): HTMLElement {
    const target = document.createElement('div');
    document.body.appendChild(target);
    const instance = mount(component, {
      target,
      props: { recipient: alex, spouse },
    });
    cleanups.push(() => {
      unmount(instance);
      target.remove();
    });
    flushSync();
    return target;
  }

  function file(alexDate: MonthDate, chrisDate: MonthDate | null): void {
    recipientFilingDate.set(alexDate);
    spouseFilingDate.set(chrisDate);
    flushSync();
  }

  describe('after a filing date moves', () => {
    // Alex and Chris both file at 67, in June and July 2031, so Chris gets
    // $1,250 - $600 = $650 a month as a spouse from July 2031.
    beforeEach(() => file(month(2031, 6), month(2031, 7)));

    it.each(SPOUSAL)('%s follows the higher earner', (id, component, read) => {
      const target = render(component, chrisBorn(1964));
      // FI Calc counts years from now, December 2026.
      expect(read(target)).toEqual({
        annual: 650 * 12,
        start: id === 'FI Calc' ? 5 : 2031,
      });

      file(month(2034, 6), month(2031, 7));
      expect(read(target)).toEqual({
        annual: 650 * 12,
        start: id === 'FI Calc' ? 8 : 2034,
      });
    });

    it.each(SPOUSAL)('%s follows the lower earner', (id, component, read) => {
      const target = render(component, chrisBorn(1964));

      // At 70, Chris's own benefit is $600 * 1.24 = $744, which leaves $506.
      file(month(2031, 6), month(2034, 7));
      expect(read(target)).toEqual({
        annual: 506 * 12,
        start: id === 'FI Calc' ? 8 : 2034,
      });
    });

    it('FIRECalc follows either person with the combined benefit', () => {
      const target = render(FireCalc, chrisBorn(1964));
      chooseCombined(target);
      expect(fireCalcFigures(target).spouse).toEqual({
        annual: 1250 * 12,
        start: 2031,
      });

      file(month(2034, 6), month(2031, 7));
      expect(combinedPreview(target)).toBe('$1,250 / month at age 69y 11m');
      expect(fireCalcFigures(target).spouse).toEqual({
        annual: 1250 * 12,
        start: 2034,
      });

      file(month(2031, 6), month(2033, 7));
      expect(combinedPreview(target)).toBe('$1,250 / month at age 69');
      expect(fireCalcFigures(target).spouse).toEqual({
        annual: 1250 * 12,
        start: 2033,
      });
    });

    it('Linopt follows either person with the combined benefit', () => {
      const target = render(Linopt, chrisBorn(1964));
      chooseCombined(target);
      expect(linoptFigures(target).spouse).toEqual({
        annual: 1250 * 12,
        start: 67,
      });

      file(month(2034, 6), month(2031, 7));
      expect(linoptFigures(target).spouse).toEqual({
        annual: 1250 * 12,
        start: 70,
      });

      file(month(2031, 6), month(2033, 7));
      expect(linoptFigures(target).spouse).toEqual({
        annual: 1250 * 12,
        start: 69,
      });
    });
  });

  it.each(PERSONAL)('%s follows future earnings', (_id, component, read) => {
    alex = new Recipient();
    alex.name = 'Alex';
    alex.birthdate = Birthdate.FromYMD(1970, 5, 15);
    alex.earningsRecords = Array.from(
      { length: 20 },
      (_, i) =>
        new EarningRecord({
          year: 2006 + i,
          taxedEarnings: Money.from(60000),
          taxedMedicareEarnings: Money.from(60000),
        })
    );
    alex.markFirst();
    const filing = month(2037, 6); // Alex at 67
    file(filing, month(2031, 7));

    /** Alex's annual benefit once every delayed credit applies. */
    const expected = (): number =>
      benefitOnDate(
        alex,
        filing,
        filing.addDuration(MonthDuration.OneYear())
      ).value() * 12;

    const target = render(component, chrisBorn(1964));
    const before = expected();
    expect(read(target).recipient.annual).toBe(before);

    alex.simulateFutureEarningsYears(10, Money.from(150000));
    flushSync();
    expect(expected()).toBeGreaterThan(before);
    expect(read(target).recipient.annual).toBe(expected());
  });

  // Filing in November 2033 earns 29 months of credits, 19 1/3%, but the
  // ten from 2033 are paid only from January 2034. So the first two months
  // are $2,816 ($33,792 a year), and the lasting benefit is $2,983.
  describe('with delayed credits still to be added after filing', () => {
    beforeEach(() => file(month(2033, 11), null));

    it.each([
      ['FIRECalc', FireCalc, fireCalcFigures, 2033],
      ['Linopt', Linopt, linoptFigures, 69],
    ] as const)(
      '%s gives a single person the lasting benefit',
      (_id, component, read, start) => {
        const target = render(component, null);
        expect(read(target).recipient).toEqual({ annual: 35796, start });
      }
    );

    it.each([
      ['FIRECalc', FireCalc, fireCalcFigures],
      ['Linopt', Linopt, linoptFigures],
    ] as const)(
      '%s gives both members of a couple the lasting benefit',
      (_id, component, read) => {
        // Chris files for $600 in November 2033 too: 28 months of credits,
        // 18 2/3%, make $712. The first months would be $672 (18 months).
        file(month(2033, 11), month(2033, 11));
        const target = render(component, chrisBorn(1964));
        expect(read(target).recipient.annual).toBe(35796);
        expect(read(target).spouse.annual).toBe(712 * 12);
      }
    );
  });

  it('Linopt mentions a spousal benefit only when there is one', () => {
    file(month(2031, 6), month(2031, 7));
    const included = "The lower earner's amount includes both";

    const withBenefit = render(Linopt, chrisBorn(1964));
    chooseCombined(withBenefit);
    expect(text(withBenefit.querySelector('.caveats'))).toContain(included);

    // $1,500 is more than half of $2,500, so nothing is paid as a spouse.
    const chris = person('Chris', 1500, Birthdate.FromYMD(1964, 6, 10));
    chris.markSecond();
    const without = render(Linopt, chris);
    chooseCombined(without);
    expect(text(without.querySelector('.caveats'))).not.toContain(included);
  });

  it('Linopt inflates to the start year at the rate entered', () => {
    file(month(2031, 6), null); // Alex at 67, for $2,500 a month
    const target = render(Linopt, null);
    const yearly = (): string => text(target.querySelector('.readonly-field'));
    // CURRENT_YEAR is the real one, and nothing is inflated from the past.
    const years = Math.max(0, 2031 - CURRENT_YEAR);
    expect(yearly()).toBe((30 * 1.025 ** years).toFixed(3));

    setLinoptInflation(target, 4);
    expect(yearly()).toBe((30 * 1.04 ** years).toFixed(3));
  });

  describe.each([
    ['FIRECalc', FireCalc, fireCalcFigures],
    ['Linopt', Linopt, linoptFigures],
  ] as const)('%s combined benefit', (id, component, read) => {
    /** FIRECalc takes the start as a year, Linopt as an age. */
    const start = (year: number, age: number): number =>
      id === 'FIRECalc' ? year : age;

    it('renders when the lower earner is under 62 as the higher earner files', () => {
      // Chris is 58 when Alex files. Both file at 67.
      file(month(2031, 6), month(2039, 7));
      const target = render(component, chrisBorn(1972));
      expect(combinedPreview(target)).toBe('$1,250 / month at age 67');
      chooseCombined(target);
      expect(read(target)).toEqual({
        recipient: { annual: 2500 * 12, start: start(2031, 67) },
        spouse: { annual: 1250 * 12, start: start(2039, 67) },
      });
    });

    it("keeps the lower earner's own early filing reduction", () => {
      // Chris files in August 2026, 59 months early: 20% + 9.583% off $600
      // is $422. The $650 spousal benefit starts when Alex files at 70,
      // after Chris's full retirement age, so it is not reduced.
      file(month(2034, 6), month(2026, 8));
      const target = render(component, chrisBorn(1964));
      expect(combinedPreview(target)).toBe('$1,072 / month at age 69y 11m');
      chooseCombined(target);
      expect(read(target).spouse).toEqual({
        annual: 1072 * 12,
        start: start(2034, 70),
      });
    });

    it('starts when the lower earner files last', () => {
      file(month(2031, 6), month(2034, 7));
      const target = render(component, chrisBorn(1967));
      expect(combinedPreview(target)).toBe('$1,250 / month at age 67');
      chooseCombined(target);
      expect(read(target).spouse).toEqual({
        annual: 1250 * 12,
        start: start(2034, 67),
      });
    });

    it('works when the first person is the lower earner', () => {
      const chris = chrisBorn(1964);
      const higher = alex;
      alex = chris; // the first person, as `render` passes them
      recipientFilingDate.set(month(2026, 8));
      spouseFilingDate.set(month(2034, 6));
      const target = render(component, higher);
      chooseCombined(target);
      expect(read(target)).toEqual({
        recipient: { annual: 1072 * 12, start: start(2034, 70) },
        spouse: { annual: 3100 * 12, start: start(2034, 70) },
      });
    });

    it('is the own benefit, from its own start, without a spousal benefit', () => {
      // $1,500 is more than half of $2,500, so nothing is paid as a spouse.
      file(month(2034, 6), month(2031, 7));
      const chris = person('Chris', 1500, Birthdate.FromYMD(1964, 6, 10));
      chris.markSecond();
      const target = render(component, chris);
      expect(combinedPreview(target)).toBe('$1,500 / month at age 67');
      expect(text(target.querySelector('.spousal-toggle-section'))).toContain(
        'With these filing dates, Chris has no spousal benefit'
      );
      chooseCombined(target);
      expect(read(target).spouse).toEqual({
        annual: 1500 * 12,
        start: start(2031, 67),
      });
    });
  });
});
