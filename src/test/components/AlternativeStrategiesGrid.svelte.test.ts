import { flushSync, mount, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { currentMonthDate } from '#lib/components/recommended-filing-card.ts';
import { Money } from '#lib/money.ts';
import { MonthDate, MonthDuration } from '#lib/month-time.ts';
import type { Recipient } from '#lib/recipient.ts';
import {
  type AlreadyFiled,
  NOT_FILED,
} from '#lib/strategy/calculations/already-filed.ts';
import { optimalStrategyCoupleFast } from '#lib/strategy/calculations/optimal-strategy-fast.ts';
import AlternativeStrategiesGrid from '../../routes/strategy/components/AlternativeStrategiesGrid.svelte';
import { createRecipient } from '../helpers/strategy-mocks';

/**
 * The optimizer lets someone past full retirement age backdate a claim by up
 * to six months, so its answer can be a month that has passed. The grid has
 * to offer those months too, or it has no cell for the answer.
 */
describe('AlternativeStrategiesGrid', () => {
  let cleanup: (() => void) | null = null;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 22, 12) });
  });

  afterEach(() => {
    cleanup?.();
    cleanup = null;
    vi.useRealTimers();
  });

  /** Alex, the older and higher earner, and Chris, who is 62. */
  function couple(alexBirthYear: number): [Recipient, Recipient] {
    return [
      createRecipient({
        birthYear: alexBirthYear,
        birthMonth: 9,
        birthDay: 15,
        piaAmount: 2500,
        name: 'Alex',
      }),
      createRecipient({
        birthYear: 1964,
        birthMonth: 4,
        birthDay: 15,
        piaAmount: 1000,
        name: 'Chris',
        markFirst: false,
        markSecond: true,
      }),
    ];
  }

  /** Renders the grid for the optimizer's own answer. */
  async function render(
    recipients: [Recipient, Recipient],
    deathYears1 = 85,
    deathYears2 = 85,
    alreadyFiled: AlreadyFiled = NOT_FILED
  ) {
    const deathAge1 = new MonthDuration(deathYears1 * 12);
    const deathAge2 = new MonthDuration(deathYears2 * 12);
    const [age1, age2, cents] = optimalStrategyCoupleFast(
      recipients,
      [
        recipients[0].birthdate.dateAtLayAge(deathAge1),
        recipients[1].birthdate.dateAtLayAge(deathAge2),
      ],
      currentMonthDate(),
      0.025,
      alreadyFiled
    );
    const target = document.createElement('div');
    document.body.appendChild(target);
    const component = mount(AlternativeStrategiesGrid, {
      target,
      props: {
        recipients,
        deathAge1,
        deathAge2,
        discountRate: 0.025,
        optimalNPV: Money.fromCents(cents),
        optimalFilingAges: [age1, age2],
        displayAsAges: true,
        alreadyFiled,
      },
    });
    cleanup = () => {
      unmount(component);
      target.remove();
    };
    await vi.waitFor(() => {
      flushSync();
      expect(target.querySelector('.data-cell')).not.toBeNull();
    });
    return target;
  }

  /** The text shown for the cell marked optimal. */
  function optimalCellText(target: HTMLElement): string {
    const cells = target.querySelectorAll<HTMLElement>('.data-cell.optimal');
    expect(cells).toHaveLength(1);
    cells[0].dispatchEvent(new MouseEvent('mouseenter'));
    flushSync();
    return (
      target
        .querySelector('.info-content')
        ?.textContent?.replace(/\s+/g, ' ')
        .trim() ?? ''
    );
  }

  it('marks the best cell when one spouse is 70 and 3 months', async () => {
    const target = await render(couple(1956));
    const text = optimalCellText(target);
    expect(text).toContain('Alex Age 70');
    expect(text).toContain('Optimal · $');
    // Alex can still choose any month from 69 and 9 months to 70.
    const rows = new Set(
      [...target.querySelectorAll<HTMLElement>('.data-cell')].map(
        (cell) => cell.style.gridRow
      )
    );
    expect(rows.size).toBe(4);
    expect(target.querySelector('.collapsed-note')).toBeNull();
  });

  it('marks the best cell when one spouse is well past 70', async () => {
    const target = await render(couple(1946));
    expect(optimalCellText(target)).toContain('Optimal · $');
    expect(target.querySelector('.collapsed-note')?.textContent).toContain(
      'filing date is'
    );
  });

  describe.each([
    { order: 'second', spouseFirst: false },
    { order: 'first', spouseFirst: true },
  ])('a spouse with no benefit of their own, $order', ({ spouseFirst }) => {
    /**
     * Alex, who does best to file near 70 and dies at 100, and Chris, three
     * years older, who has a $0 PIA.
     */
    function renderCouple(
      chrisDeathYears: number,
      chrisFiledAt: MonthDate | null = null
    ) {
      const alex = createRecipient({
        birthYear: 1964,
        birthDay: 15,
        piaAmount: 2500,
        markFirst: !spouseFirst,
        markSecond: spouseFirst,
      });
      const chris = createRecipient({
        birthYear: 1961,
        birthDay: 15,
        piaAmount: 0,
        name: 'Chris',
        markFirst: spouseFirst,
        markSecond: !spouseFirst,
      });
      return spouseFirst
        ? render([chris, alex], chrisDeathYears, 100, [chrisFiledAt, null])
        : render([alex, chris], 100, chrisDeathYears, [null, chrisFiledAt]);
    }

    it('marks a best cell that starts past 70, and names that age', async () => {
      const text = optimalCellText(await renderCouple(76));
      expect(text).toContain('Alex Age 69 and 9 months');
      expect(text).toContain('Chris Age 72 and 9 months');
      expect(text).toContain('Optimal · $');
    });

    it('says they never file when they die before the other files', async () => {
      const text = optimalCellText(await renderCouple(72));
      expect(text).toContain('Alex Age 70');
      expect(text).toContain('Chris Does not file');
      expect(text).toContain('Optimal · $');
    });

    it('names the age they filed at when they already have', async () => {
      const filedAt = MonthDate.initFromYearsMonths({ years: 2026, months: 2 });
      const text = optimalCellText(await renderCouple(76, filedAt));
      expect(text).toContain('Chris Age 65');
      expect(text).toContain('Optimal · $');
    });
  });
});
