/**
 * Whose figures the FI Calc, FIREProof and Owl report sections say they are. A
 * single filer's name is usually replaced by "you" or "your" in the report, so
 * these labels have to say something in its place.
 */

import type { Component } from 'svelte';
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Birthdate } from '#lib/birthday.ts';
import FiCalc from '#lib/components/integrations/ficalc.app/ReportEnd.svelte';
import FireProof from '#lib/components/integrations/fireproofme.com/ReportEnd.svelte';
import Owl from '#lib/components/integrations/owlplanner.streamlit.app/ReportEnd.svelte';
import { recipientFilingDate, spouseFilingDate } from '#lib/context.ts';
import { Money } from '#lib/money.ts';
import { MonthDate } from '#lib/month-time.ts';
import { Recipient } from '#lib/recipient.ts';

vi.mock('posthog-js', () => ({ default: { capture: vi.fn() } }));

type ReportEnd = Component<{ recipient: Recipient; spouse: Recipient | null }>;

const SECTIONS: ReadonlyArray<[string, ReportEnd]> = [
  ['FI Calc', FiCalc],
  ['FIREProof', FireProof],
];

function person(name: string, pia: number, birthYear: number): Recipient {
  const r = new Recipient();
  r.name = name;
  r.setPia(Money.from(pia));
  r.birthdate = Birthdate.FromYMD(birthYear, 5, 10);
  return r;
}

function couple(): [Recipient, Recipient] {
  const alex = person('Alex', 3000, 1964);
  const chris = person('Chris', 1000, 1965);
  alex.markFirst();
  chris.markSecond();
  return [alex, chris];
}

const texts = (target: HTMLElement, selector: string) =>
  Array.from(target.querySelectorAll(selector)).map((el) =>
    (el.textContent ?? '').replace(/\s+/g, ' ').trim()
  );

const headings = (target: HTMLElement) => texts(target, '.entry-item h3');

/** FI Calc's name field is the first in each entry. */
const suggestedNames = (target: HTMLElement) =>
  texts(target, '.entry-item .field-grid > :first-child .field-value');

function linkNames(target: HTMLElement): string[] {
  const href = target.querySelector<HTMLAnchorElement>('.visit-link a')?.href;
  const incomes = JSON.parse(
    new URL(href ?? '').searchParams.get('additionalIncome') ?? '[]'
  ) as { name: string }[];
  return incomes.map((income) => income.name);
}

describe('names in the FI Calc, FIREProof and Owl sections', () => {
  let cleanup: (() => void) | null = null;

  beforeEach(() => {
    recipientFilingDate.set(
      MonthDate.initFromYearsMonths({ years: 2032, months: 8 })
    );
    spouseFilingDate.set(
      MonthDate.initFromYearsMonths({ years: 2033, months: 2 })
    );
  });

  afterEach(() => {
    cleanup?.();
    cleanup = null;
    recipientFilingDate.set(null);
    spouseFilingDate.set(null);
  });

  function render(
    component: ReportEnd,
    recipient: Recipient,
    spouse: Recipient | null = null
  ): HTMLElement {
    const target = document.createElement('div');
    document.body.appendChild(target);
    const section = mount(component, { target, props: { recipient, spouse } });
    cleanup = () => {
      unmount(section);
      target.remove();
    };
    flushSync();
    return target;
  }

  describe.each(SECTIONS)('%s', (_name, component) => {
    // 'Self' is the name of someone who did not give one.
    it.each(['Self', 'Alex'])(
      'titles the entry of a single filer called %s "Your"',
      (name) => {
        expect(headings(render(component, person(name, 3000, 1964)))).toEqual([
          'Your personal Social Security',
        ]);
      }
    );

    it('titles the entries of a couple with their names', () => {
      expect(headings(render(component, ...couple()))).toEqual([
        'Alex personal Social Security',
        'Chris personal Social Security',
        'Chris spousal Social Security',
      ]);
    });
  });

  it.each(['Self', 'Alex'])(
    'suggests the name in the FI Calc link for a single filer called %s',
    (name) => {
      const target = render(FiCalc, person(name, 3000, 1964));
      expect(suggestedNames(target)).toEqual([`${name} – Personal benefit`]);
      expect(linkNames(target)).toEqual(suggestedNames(target));
    }
  );

  it('suggests the names in the FI Calc link for a couple', () => {
    const target = render(FiCalc, ...couple());
    expect(suggestedNames(target)).toEqual([
      'Alex – Personal benefit',
      'Chris – Personal benefit',
      'Chris – Spousal benefit',
    ]);
    expect(linkNames(target)).toEqual(suggestedNames(target));
  });

  // Owl plans for one person, so nobody who pastes a record is asked for names.
  it.each([
    ['', 'Your PIA:'],
    ['Alex', "Alex's PIA:"],
  ])('labels the PIA for Owl of someone named %j as "%s"', (name, label) => {
    const target = render(Owl, person(name, 3000, 1964));
    expect(texts(target, '.pia-label')).toEqual([label]);
  });
});
