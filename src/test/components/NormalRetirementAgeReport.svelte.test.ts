/**
 * What the report says about the benefit at normal retirement age (NRA),
 * which depends on whether that age is past, whether cost-of-living
 * adjustments have followed it, and where the PIA came from.
 */

import { flushSync, mount, unmount } from 'svelte';
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';
import { Birthdate } from '#lib/birthday.ts';
import NormalRetirementAgeReport from '#lib/components/NormalRetirementAgeReport.svelte';
import { EarningRecord } from '#lib/earning-record.ts';
import { Money } from '#lib/money.ts';
import { Recipient } from '#lib/recipient.ts';

// The year is read once, as the modules above load, so this has to come first.
vi.hoisted(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 6, 15) });
});

const GREW = 'it has since grown';

// Normal retirement ages reached in July 2021, last month, and in the future.
const LONG_PAST = Birthdate.FromYMD(1955, 4, 15);
const LAST_MONTH = Birthdate.FromYMD(1959, 7, 15);
const FUTURE = Birthdate.FromYMD(1970, 5, 15);

function withPia(birthdate: Birthdate, pia: number): Recipient {
  const r = new Recipient();
  r.birthdate = birthdate;
  r.setPia(Money.from(pia));
  return r;
}

function withEarnings(birthdate: Birthdate, years: number): Recipient {
  const r = new Recipient();
  r.birthdate = birthdate;
  r.earningsRecords = Array.from({ length: years }, (_, i) => {
    const wage = Money.from(60000);
    return new EarningRecord({
      year: 1990 + i,
      taxedEarnings: wage,
      taxedMedicareEarnings: wage,
    });
  });
  return r;
}

/** The PIA in today's dollars, as the report shows a monthly benefit. */
function currentBenefit(r: Recipient): string {
  return r.pia().primaryInsuranceAmount().floorToDollar().wholeDollars();
}

describe('NormalRetirementAgeReport', () => {
  let cleanup: (() => void) | null = null;

  afterEach(() => {
    cleanup?.();
    cleanup = null;
  });
  afterAll(() => {
    vi.useRealTimers();
  });

  /** The report's first paragraph. */
  function render(recipient: Recipient): string {
    const target = document.createElement('div');
    document.body.appendChild(target);
    const component = mount(NormalRetirementAgeReport, {
      target,
      props: { recipient },
    });
    cleanup = () => {
      unmount(component);
      target.remove();
    };
    flushSync();
    const text = target.querySelector('p')?.textContent ?? '';
    return text.replace(/\s+/g, ' ').trim();
  }

  it('gives the amount payable then for an age reached years ago', () => {
    const r = withEarnings(LONG_PAST, 25);
    const text = render(r);
    expect(text).toContain('in July 2021 was');
    expect(text).toContain(GREW);
    expect(text).not.toContain(currentBenefit(r));
  });

  it('treats a PIA entered on its own as an amount in today’s dollars', () => {
    expect(render(withPia(LONG_PAST, 2000))).toBe(
      'The primary insurance amount rounded down ($2,000 / month) is the ' +
        'benefit you would be receiving now if you had begun collecting at ' +
        'your normal retirement age (NRA) in July 2021.'
    );
  });

  it('claims no growth when no adjustment has followed', () => {
    const r = withEarnings(LAST_MONTH, 25);
    const text = render(r);
    expect(text).not.toContain(GREW);
    expect(text).toContain(currentBenefit(r));
    expect(text).toContain('in June 2026.');
  });

  it.each([
    ['past, with too few credits', withEarnings(LONG_PAST, 3)],
    ['future, with too few credits', withEarnings(FUTURE, 3)],
    ['past, entered as $0', withPia(LONG_PAST, 0)],
  ])('says a PIA of zero pays nothing (%s)', (_name, r) => {
    expect(render(r)).toBe(
      'Since your primary insurance amount is $0, there is no benefit on ' +
        'your own record to collect at your normal retirement age (NRA).'
    );
  });

  it('gives the amount to expect for an age still to come', () => {
    const r = withEarnings(FUTURE, 25);
    const text = render(r);
    expect(text).toContain(currentBenefit(r));
    expect(text).toContain('is the benefit you will earn');
  });
});
