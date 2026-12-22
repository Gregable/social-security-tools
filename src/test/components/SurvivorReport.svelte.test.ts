/**
 * The survivor section's filing age slider belongs to the higher earner. Who
 * that is can change while the page is open, as future earnings are adjusted.
 */

import { flushSync, mount, unmount } from 'svelte';
import { get } from 'svelte/store';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Birthdate } from '#lib/birthday.ts';
import SurvivorReport from '#lib/components/SurvivorReport.svelte';
import {
  recipient,
  recipientFilingDate,
  spouse,
  spouseFilingDate,
} from '#lib/context.ts';
import { EarningRecord } from '#lib/earning-record.ts';
import { Money } from '#lib/money.ts';
import { MonthDate } from '#lib/month-time.ts';
import { Recipient } from '#lib/recipient.ts';

function month(year: number, calendarMonth: number): MonthDate {
  return MonthDate.initFromYearsMonths({
    years: year,
    months: calendarMonth - 1,
  });
}

/** Someone who earned `wage` every year from 2000 through 2020. */
function earner(name: string, birthYear: number, wage: number): Recipient {
  const r = new Recipient();
  r.name = name;
  r.birthdate = Birthdate.FromYMD(birthYear, 5, 15);
  r.earningsRecords = Array.from(
    { length: 21 },
    (_, i) =>
      new EarningRecord({
        year: 2000 + i,
        taxedEarnings: Money.from(wage),
        taxedMedicareEarnings: Money.from(wage),
      })
  );
  return r;
}

describe('SurvivorReport', () => {
  let alex: Recipient;
  let chris: Recipient;
  let target: HTMLElement;
  let cleanup: () => void;

  function render(): void {
    target = document.createElement('div');
    document.body.appendChild(target);
    const component = mount(SurvivorReport, {
      target,
      props: { recipient: alex, spouse: chris },
    });
    cleanup = () => {
      unmount(component);
      target.remove();
    };
    flushSync();
  }

  beforeEach(() => {
    // Alex, seven years younger, starts out as the lower earner. Both turn 67
    // in June: Alex in 2044 and Chris in 2037.
    alex = earner('Alex', 1977, 50000);
    chris = earner('Chris', 1970, 60000);
    alex.markFirst();
    chris.markSecond();
    recipient.set(alex);
    spouse.set(chris);

    render();
    recipientFilingDate.set(month(2044, 6));
    spouseFilingDate.set(month(2037, 6));
    flushSync();
  });

  afterEach(() => {
    cleanup();
    recipient.set(null);
    spouse.set(null);
    recipientFilingDate.set(null);
    spouseFilingDate.set(null);
  });

  function filingSlider(): HTMLElement {
    const slider = target.querySelector<HTMLElement>('[role=slider]');
    if (!slider) throw new Error('no slider');
    return slider;
  }

  /** The slider's age, as in "67" or "63 6 mo". */
  function filingAge(): string | null {
    return filingSlider().getAttribute('aria-valuetext');
  }

  function press(key: string): void {
    filingSlider().focus();
    filingSlider().dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true })
    );
    flushSync();
  }

  /** Future earnings that make Alex the higher earner. */
  function raiseAlex(): void {
    alex.simulateFutureEarningsYears(15, Money.from(150000));
    flushSync();
  }

  function filingDates(): (string | undefined)[] {
    return [get(recipientFilingDate), get(spouseFilingDate)].map((date) =>
      date?.toString()
    );
  }

  it('follows the filing date of the higher earner', () => {
    expect(filingAge()).toBe('67');
    spouseFilingDate.set(month(2033, 12));
    flushSync();
    expect(filingAge()).toBe('63 6 mo');
  });

  it('starts at full retirement age whatever date was left behind', () => {
    cleanup();
    // The date of someone else, from when Chris is only 53.
    spouseFilingDate.set(month(2023, 12));
    render();
    expect(filingAge()).toBe('67');
    expect(filingDates()).toEqual(['Jun 2044', 'Jun 2037']);
  });

  it('moves the filing date of the higher earner', () => {
    press('ArrowRight');
    expect(filingDates()).toEqual(['Jun 2044', 'Jul 2037']);
  });

  it('keeps both filing dates when the higher earner changes', async () => {
    spouseFilingDate.set(month(2033, 12));
    flushSync();
    // Nothing may be left over from mounting that writes a date later on.
    await new Promise((resolve) => setTimeout(resolve, 0));

    raiseAlex();
    expect(filingDates()).toEqual(['Jun 2044', 'Dec 2033']);
    expect(filingAge()).toBe('67');

    alex.simulateFutureEarningsYears(0, Money.zero());
    flushSync();
    expect(filingDates()).toEqual(['Jun 2044', 'Dec 2033']);
    expect(filingAge()).toBe('63 6 mo');
  });

  it('works for the new higher earner after a change', () => {
    raiseAlex();

    recipientFilingDate.set(month(2041, 6));
    flushSync();
    expect(filingAge()).toBe('64');

    press('ArrowRight');
    expect(filingDates()).toEqual(['Jul 2041', 'Jun 2037']);

    // Chris's date is no longer the one shown.
    spouseFilingDate.set(month(2040, 6));
    flushSync();
    expect(filingAge()).toBe('64 1 mo');
  });
});
