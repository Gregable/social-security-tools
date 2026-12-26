/**
 * Mounts every integration's ReportEnd for a single filer and for a couple.
 *
 * Each integration also has its own detailed tests where it needs them; this
 * one only checks that every ReportEnd renders without throwing in both
 * household shapes, so a new integration is covered as soon as it exists.
 */

import type { Component } from 'svelte';
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Birthdate } from '#lib/birthday.ts';
import { recipientFilingDate, spouseFilingDate } from '#lib/context.ts';
import { INTEGRATIONS } from '#lib/integrations/config.ts';
import { Money } from '#lib/money.ts';
import { MonthDate } from '#lib/month-time.ts';
import { Recipient } from '#lib/recipient.ts';

vi.mock('posthog-js', () => ({ default: { capture: vi.fn() } }));

type ReportEndProps = { recipient: Recipient; spouse: Recipient | null };

const modules = import.meta.glob<{ default: Component<ReportEndProps> }>(
  '/src/lib/components/integrations/*/ReportEnd.svelte',
  { eager: true }
);

/** Integration id (its directory name) mapped to its ReportEnd component. */
const REPORT_ENDS: ReadonlyMap<string, Component<ReportEndProps>> = new Map(
  Object.entries(modules).map(([path, module]) => [
    path.split('/').at(-2) ?? path,
    module.default,
  ])
);

function person(name: string, pia: number, birthdate: Birthdate): Recipient {
  const r = new Recipient();
  r.name = name;
  r.setPia(Money.from(pia));
  r.birthdate = birthdate;
  return r;
}

describe('every integration ReportEnd', () => {
  const cleanups: Array<() => void> = [];

  beforeEach(() => {
    recipientFilingDate.set(
      MonthDate.initFromYearsMonths({ years: 2032, months: 8 })
    );
    spouseFilingDate.set(
      MonthDate.initFromYearsMonths({ years: 2033, months: 2 })
    );
  });

  afterEach(() => {
    for (const cleanup of cleanups.splice(0)) cleanup();
    recipientFilingDate.set(null);
    spouseFilingDate.set(null);
  });

  function render(
    component: Component<ReportEndProps>,
    props: ReportEndProps
  ): HTMLElement {
    const target = document.createElement('div');
    document.body.appendChild(target);
    const instance = mount(component, { target, props });
    cleanups.push(() => {
      unmount(instance);
      target.remove();
    });
    flushSync();
    return target;
  }

  it('finds a ReportEnd for each registered integration that has one', () => {
    expect(REPORT_ENDS.size).toBeGreaterThan(0);
    for (const id of REPORT_ENDS.keys()) {
      expect(INTEGRATIONS[id], id).toBeDefined();
    }
  });

  describe.each([...REPORT_ENDS.entries()])('%s', (_id, component) => {
    it('renders for a single filer', () => {
      // Not marked first: that is only for someone with a spouse.
      const alex = person('Alex', 3000, Birthdate.FromYMD(1965, 8, 21));
      const target = render(component, { recipient: alex, spouse: null });
      expect(target.textContent?.trim()).not.toBe('');
    });

    it('renders for a couple', () => {
      const alex = person('Alex', 3000, Birthdate.FromYMD(1965, 8, 21));
      const chris = person('Chris', 1000, Birthdate.FromYMD(1966, 2, 2));
      alex.markFirst();
      chris.markSecond();
      const target = render(component, { recipient: alex, spouse: chris });
      expect(target.textContent?.trim()).not.toBe('');
    });
  });
});
