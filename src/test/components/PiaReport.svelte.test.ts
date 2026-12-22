import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import { Birthdate } from '#lib/birthday.ts';
import PiaReport from '#lib/components/PiaReport.svelte';
import { EarningRecord } from '#lib/earning-record.ts';
import { Money } from '#lib/money.ts';
import { Recipient } from '#lib/recipient.ts';
import { installInertCanvas } from '../helpers/inert-canvas';

// The bend point chart draws as soon as it mounts.
installInertCanvas();

describe('PiaReport', () => {
  const cleanups: (() => void)[] = [];

  afterEach(() => {
    for (const cleanup of cleanups.splice(0)) cleanup();
  });

  function render(recipient: Recipient): HTMLElement {
    const target = document.createElement('div');
    document.body.appendChild(target);
    const component = mount(PiaReport, { target, props: { recipient } });
    cleanups.push(() => {
      unmount(component);
      target.remove();
    });
    flushSync();
    return target;
  }

  it('renders a provided PIA without computing its COLA history', () => {
    // The calculator's manual entry path: a PIA and a birthdate, no earnings.
    const r = new Recipient();
    r.birthdate = Birthdate.FromYMD(1960, 3, 15);
    r.setPia(Money.from(2500));

    const text = render(r).textContent ?? '';
    expect(text).toContain('$2,500.00');
    expect(text).toContain('The amount above is the value you provided.');
  });

  /** Every amount shown: the PIA, and the bracket table's four rows. */
  function amounts(report: HTMLElement): string[] {
    const cells = '.pia-banner b, .benefitBrackets td:nth-child(2)';
    return [...report.querySelectorAll(cells)].map(
      (cell) => cell.textContent?.trim() ?? ''
    );
  }

  it('updates every amount when future earnings change', () => {
    const r = new Recipient();
    r.birthdate = Birthdate.FromYMD(1970, 5, 15);
    r.earningsRecords = Array.from({ length: 10 }, (_, i) => {
      const wage = Money.from(30000);
      return new EarningRecord({
        year: 2010 + i,
        taxedEarnings: wage,
        taxedMedicareEarnings: wage,
      });
    });
    // Enough to lift the average past the first bend point, so that taking
    // it away changes the first bracket as well as the second.
    r.simulateFutureEarningsYears(12, Money.from(90000));
    const report = render(r);
    const before = amounts(report);
    expect(before).toHaveLength(5);

    r.simulateFutureEarningsYears(0, Money.from(0));
    flushSync();

    const after = amounts(report);
    expect(after[1]).not.toBe(before[1]);
    expect(after).toEqual(amounts(render(r)));
  });
});
