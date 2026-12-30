import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import { CalculationResults } from '#lib/strategy/ui/calculation-results.ts';
import { getMonthYearColor } from '#lib/strategy/ui/index.ts';
import StrategyMatrix from '../../routes/strategy/components/StrategyMatrix.svelte';
import {
  createBucket,
  createRecipientPair,
  createStrategyResult,
} from '../helpers/strategy-mocks';

const AGE_62 = 62 * 12;

describe('StrategyMatrix colors', () => {
  let cleanup: (() => void) | null = null;

  afterEach(() => {
    cleanup?.();
    cleanup = null;
  });

  /** The light color of each cell of the second person's one-row matrix. */
  function cellColors(filingAges2: number[]): string[] {
    const results = new CalculationResults(1, filingAges2.length);
    filingAges2.forEach((filingAgeMonths2, j) => {
      results.set(
        0,
        j,
        createStrategyResult({
          filingAgeMonths1: 80 * 12,
          filingAgeMonths2,
          bucket1: createBucket(90),
          bucket2: createBucket(85 + j),
        })
      );
    });
    const target = document.createElement('div');
    document.body.appendChild(target);
    const component = mount(StrategyMatrix, {
      target,
      props: {
        recipientIndex: 1,
        recipients: createRecipientPair(),
        calculationResults: results,
        deathProbDistribution1: [{ age: 90, probability: 1 }],
        deathProbDistribution2: filingAges2.map((_, j) => ({
          age: 85 + j,
          probability: 1 / filingAges2.length,
        })),
      },
    });
    cleanup = () => {
      unmount(component);
      target.remove();
    };
    flushSync();
    return Array.from(
      target.querySelectorAll<HTMLElement>('.strategy-cell'),
      (cell) => cell.style.getPropertyValue('--cell-light')
    );
  }

  const colorOnScaleTo = (months: number, latest: number) =>
    getMonthYearColor(months, AGE_62, latest).light;

  it('ends the scale at 70 when nobody files later', () => {
    // The other person's ages, here 80, do not stretch the scale.
    expect(cellColors([67 * 12, 69 * 12])).toEqual([
      colorOnScaleTo(67 * 12, 70 * 12),
      colorOnScaleTo(69 * 12, 70 * 12),
    ]);
  });

  it('stretches the scale to the latest age past 70', () => {
    expect(cellColors([70 * 12, 75 * 12])).toEqual([
      colorOnScaleTo(70 * 12, 75 * 12),
      colorOnScaleTo(75 * 12, 75 * 12),
    ]);
  });
});
