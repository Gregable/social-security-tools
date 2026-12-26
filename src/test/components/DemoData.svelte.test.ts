/**
 * The sample couple. Their report must not change just because the sample
 * earnings, which are fixed, get older.
 */

import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import DemoData from '#lib/components/DemoData.svelte';
import EarningsReport from '#lib/components/EarningsReport.svelte';
import { CURRENT_YEAR } from '#lib/constants.ts';
import type { Recipient } from '#lib/recipient.ts';

describe('DemoData', () => {
  const cleanups: (() => void)[] = [];

  afterEach(() => {
    for (const cleanup of cleanups.splice(0)) cleanup();
  });

  function render(attach: (target: HTMLElement) => object): HTMLElement {
    const target = document.createElement('div');
    document.body.appendChild(target);
    const component = attach(target);
    cleanups.push(() => {
      unmount(component);
      target.remove();
    });
    flushSync();
    return target;
  }

  /** Alex, as "Try the Demo" loads them. */
  function loadAlex(): Recipient {
    const loaded: Recipient[] = [];
    const card = render((target) =>
      mount(DemoData, {
        target,
        props: { ondemo: ({ recipient }) => loaded.push(recipient) },
      })
    );
    card.querySelector('button')?.click();
    const [alex] = loaded;
    if (!alex) throw new Error('the demo did not load');
    return alex;
  }

  it('has Alex working through last year', () => {
    const records = loadAlex().earningsRecords;
    expect(records.at(-1)?.year).toBe(CURRENT_YEAR - 1);
    expect(records.at(-1)?.taxedEarnings.string()).toBe('$67,846.00');
    // Each year once.
    const years = records.map((record) => record.year);
    expect(new Set(years).size).toBe(years.length);
  });

  it('projects Alex’s last wage into the future', () => {
    const alex = loadAlex();
    render((target) =>
      mount(EarningsReport, { target, props: { recipient: alex } })
    );
    const wages = alex.futureEarningsRecords.map((r) => r.taxedEarnings);
    for (const wage of wages) expect(wage.string()).toBe('$67,846.00');
    // Past Alex's retirement there is nothing left to project.
    const retirementYear = alex.normalRetirementDate().year();
    expect(wages).toHaveLength(Math.max(0, retirementYear - CURRENT_YEAR + 1));
  });
});
