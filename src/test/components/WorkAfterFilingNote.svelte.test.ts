import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import { Birthdate } from '#lib/birthday.ts';
import CombinedChart from '#lib/components/CombinedChart.svelte';
import FilingDateReport from '#lib/components/FilingDateReport.svelte';
import WorkAfterFilingNote from '#lib/components/WorkAfterFilingNote.svelte';
import { CURRENT_YEAR } from '#lib/constants.ts';
import { recipientFilingDate, spouseFilingDate } from '#lib/context.ts';
import { EarningRecord } from '#lib/earning-record.ts';
import { Money } from '#lib/money.ts';
import { MonthDuration } from '#lib/month-time.ts';
import { Recipient } from '#lib/recipient.ts';
import { workAfterFiling } from '#lib/work-after-filing.ts';
import { installInertCanvas } from '../helpers/inert-canvas';

// The charts draw as soon as they mount.
installInertCanvas();

describe('WorkAfterFilingNote', () => {
  let cleanup: (() => void) | null = null;

  afterEach(() => {
    cleanup?.();
    cleanup = null;
    recipientFilingDate.set(null);
    spouseFilingDate.set(null);
  });

  // Turns 62 in July of next year.
  function worker(futureWage: number, pastYears: number = 25): Recipient {
    const recipient = new Recipient();
    recipient.name = 'Alex';
    recipient.birthdate = Birthdate.FromYMD(CURRENT_YEAR - 61, 6, 2);
    recipient.earningsRecords = Array.from({ length: pastYears }, (_, i) => {
      const wage = Money.from(40000);
      return new EarningRecord({
        year: CURRENT_YEAR - pastYears + i,
        taxedEarnings: wage,
        taxedMedicareEarnings: wage,
      });
    });
    recipient.simulateFutureEarningsYears(10, Money.from(futureWage));
    return recipient;
  }

  function age(recipient: Recipient, years: number) {
    return recipient.birthdate.dateAtSsaAge(
      MonthDuration.initFromYearsMonths({ years, months: 0 })
    );
  }

  function render(recipient: Recipient, couple = false): () => string {
    const target = document.createElement('div');
    document.body.appendChild(target);
    const component = mount(WorkAfterFilingNote, {
      target,
      props: { recipient, couple },
    });
    cleanup = () => {
      unmount(component);
      target.remove();
    };
    return () => {
      flushSync();
      return (target.textContent ?? '').replace(/\s+/g, ' ').trim();
    };
  }

  it('shows nothing until there is a filing date', () => {
    expect(render(worker(150000))()).toBe('');
  });

  it('describes both effects', () => {
    const recipient = worker(150000);
    recipientFilingDate.set(age(recipient, 62));
    const text = render(recipient)();
    expect(text).toContain('You have earnings after filing.');
    const effects = workAfterFiling(recipient, age(recipient, 62));
    expect(text).toContain(
      `would withhold about ${effects?.withheldMonths} of the 60 monthly ` +
        `payments before normal retirement age (July ${CURRENT_YEAR + 6})`
    );
    expect(text).toContain(
      'Before any withholding, the monthly benefit would be about ' +
        `${effects?.startingBenefit?.wholeDollars()} at first, ` +
        `not ${effects?.shownBenefit.wholeDollars()}`
    );
    expect(text).toContain(`earnings from ${CURRENT_YEAR + 1} on`);
  });

  it('says when every payment is withheld', () => {
    // Normal retirement age is in January, so no month has the higher limit
    // of the year it is reached in.
    const recipient = worker(150000);
    recipient.birthdate = Birthdate.FromYMD(CURRENT_YEAR - 61, 0, 2);
    recipientFilingDate.set(age(recipient, 62));
    expect(render(recipient)()).toContain(
      'would withhold all of the monthly payments before'
    );
  });

  it('leaves out the earnings test when nothing is withheld', () => {
    const recipient = worker(20000);
    recipientFilingDate.set(age(recipient, 62));
    const text = render(recipient)();
    expect(text).toContain('The monthly benefit would be about');
    expect(text).not.toContain('earnings test');
  });

  it('says when there may not be enough work credits', () => {
    const recipient = worker(20000, 5);
    recipientFilingDate.set(age(recipient, 62));
    const text = render(recipient)();
    expect(text).toContain('You may not have enough work credits');
    expect(text).not.toContain('at first, not');
  });

  it('follows changes to the filing date and the earnings', () => {
    const recipient = worker(150000);
    recipientFilingDate.set(age(recipient, 62));
    const text = render(recipient);
    expect(text()).toContain('of the 60 monthly payments');
    recipientFilingDate.set(age(recipient, 64));
    expect(text()).toContain(`earnings from ${CURRENT_YEAR + 3} on`);
    recipient.simulateFutureEarningsYears(1, Money.from(150000));
    expect(text()).toBe('');
  });

  it('gives no amounts under the couple chart', () => {
    const recipient = worker(150000);
    recipient.markFirst();
    recipientFilingDate.set(age(recipient, 62));
    const text = render(recipient, true)();
    expect(text).toContain("under Alex's own filing date chart");
    expect(text).not.toMatch(/\$|withhold/);
  });

  it("uses the spouse's name and filing date for a spouse", () => {
    const spouse = worker(20000);
    spouse.name = 'Chris';
    spouse.markSecond();
    recipientFilingDate.set(age(spouse, 62));
    const text = render(spouse);
    expect(text()).toBe('');
    spouseFilingDate.set(age(spouse, 62));
    expect(text()).toContain('Chris has earnings after filing.');
  });

  /** The notes on a mounted component, once both people file at 62. */
  function notesAt62(target: HTMLElement, people: Recipient[]): string[] {
    flushSync();
    for (const person of people) {
      const store = person.first ? recipientFilingDate : spouseFilingDate;
      store.set(age(person, 62));
    }
    flushSync();
    return [...target.querySelectorAll('[role=note]')].map((note) =>
      (note.textContent ?? '').replace(/\s+/g, ' ').trim()
    );
  }

  it('is under the filing date chart, with its estimates', () => {
    const recipient = worker(150000);
    const target = document.createElement('div');
    document.body.appendChild(target);
    const component = mount(FilingDateReport, { target, props: { recipient } });
    cleanup = () => {
      unmount(component);
      target.remove();
    };
    const notes = notesAt62(target, [recipient]);
    expect(notes).toHaveLength(1);
    expect(notes[0]).toContain('would withhold');
  });

  it('is under the couple chart for each person, without estimates', () => {
    const recipient = worker(150000);
    recipient.markFirst();
    const spouse = worker(20000);
    spouse.name = 'Chris';
    spouse.markSecond();
    const target = document.createElement('div');
    document.body.appendChild(target);
    const component = mount(CombinedChart, {
      target,
      props: { recipient, spouse },
    });
    cleanup = () => {
      unmount(component);
      target.remove();
    };
    const notes = notesAt62(target, [recipient, spouse]);
    expect(notes).toHaveLength(2);
    expect(notes[0]).toContain("under Alex's own filing date chart");
    expect(notes[1]).toContain("under Chris's own filing date chart");
  });
});
