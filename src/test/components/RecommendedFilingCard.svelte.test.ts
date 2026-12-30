/**
 * When the calculator's recommendation card loads its life tables (whenever
 * something they depend on changes, and not for each change to the earnings),
 * and what it says about its discount rate.
 */

import { flushSync, mount, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Birthdate } from '#lib/birthday.ts';
import RecommendedFilingCard from '#lib/components/RecommendedFilingCard.svelte';
import { Money } from '#lib/money.ts';
import { Recipient } from '#lib/recipient.ts';

vi.mock('#lib/life-tables.ts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('#lib/life-tables.ts')>();
  return { ...actual, getDeathProbabilityDistribution: vi.fn() };
});

vi.mock('#lib/strategy/data/index.ts', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('#lib/strategy/data/index.ts')>();
  return { ...actual, fetchRecommendedDiscountRate: vi.fn() };
});

import { getDeathProbabilityDistribution } from '#lib/life-tables.ts';
import { fetchRecommendedDiscountRate } from '#lib/strategy/data/index.ts';

function recipient(pia: number, birthMonth: number): Recipient {
  const r = new Recipient();
  r.birthdate = Birthdate.FromYMD(1962, birthMonth - 1, 15);
  r.setPia(Money.from(pia));
  return r;
}

describe('the recommendation card', () => {
  let cleanup: (() => void) | null = null;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 9, 20) });
    vi.mocked(fetchRecommendedDiscountRate).mockResolvedValue({
      rate: 0.031,
      success: true,
    });
    vi.mocked(getDeathProbabilityDistribution).mockResolvedValue([
      { age: 90, probability: 1 },
    ]);
  });

  afterEach(() => {
    cleanup?.();
    cleanup = null;
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  /** Shows the card, and returns a way to change who it is for. */
  function render(first: Recipient): (next: Recipient) => void {
    const target = document.createElement('div');
    document.body.appendChild(target);
    const props = $state({ recipient: first, spouse: null });
    const component = mount(RecommendedFilingCard, { target, props });
    cleanup = () => {
      unmount(component);
      target.remove();
    };
    flushSync();
    return (next) => {
      props.recipient = next;
      flushSync();
    };
  }

  /** The month and year each load was for, and the birthdate. */
  const loads = () =>
    vi
      .mocked(getDeathProbabilityDistribution)
      .mock.calls.map(([person, now]) => [
        person.birthdate.layBirthMonth() + 1,
        now.toString(),
      ]);

  it('has life tables that are for the current month', () => {
    render(recipient(2000, 3));
    expect(loads()).toEqual([[3, 'Oct 2026']]);
  });

  it('has life tables that are loaded again for another birth month in the same year', () => {
    const show = render(recipient(2000, 3));
    show(recipient(2000, 11));
    expect(loads()).toEqual([
      [3, 'Oct 2026'],
      [11, 'Oct 2026'],
    ]);
  });

  it('has life tables that are loaded again once the month is over', () => {
    const show = render(recipient(2000, 3));
    vi.setSystemTime(new Date(2026, 10, 1));
    show(recipient(2100, 3));
    expect(loads()).toEqual([
      [3, 'Oct 2026'],
      [3, 'Nov 2026'],
    ]);
  });

  it('has life tables that are kept when only the benefit changes', () => {
    const show = render(recipient(2000, 3));
    show(recipient(2100, 3));
    expect(loads()).toHaveLength(1);
  });

  it.each([
    [true, 'Based on the current 20-year Treasury rate (3.1%)'],
    [false, "Treasury rate couldn't be loaded, so this uses a 2.5%"],
  ])(
    'names its discount rate when loading it gives %s',
    async (success, copy) => {
      vi.mocked(fetchRecommendedDiscountRate).mockResolvedValue({
        rate: success ? 0.031 : 0.025,
        success,
      });
      render(recipient(2000, 3));
      await vi.waitFor(() =>
        expect(document.body.textContent?.replace(/\s+/g, ' ')).toContain(copy)
      );
    }
  );
});
