import { describe, expect, it } from 'vitest';
import type { DeathProbability } from '#lib/life-tables.ts';
import {
  cumulativeProbabilityAt,
  mortalityCurve,
} from '#lib/strategy/ui/mortality-curve.ts';

/** Nine months past 69. */
const DEATHS: DeathProbability[] = [
  { age: 69, probability: 0.1, monthsElapsed: 9 },
  { age: 70, probability: 0.4 },
  { age: 71, probability: 0.5 },
];

describe('mortalityCurve', () => {
  it('starts at 0 at the age someone is now', () => {
    expect(mortalityCurve(DEATHS, 62)).toEqual([
      { age: 69.75, cumulativeProb: 0 },
      { age: 70, cumulativeProb: 0.1 },
      { age: 71, cumulativeProb: 0.5 },
      { age: 72, cumulativeProb: 1 },
    ]);
  });

  it('is for those who reach a later starting age', () => {
    expect(mortalityCurve(DEATHS, 70)).toEqual([
      { age: 70, cumulativeProb: 0 },
      { age: 71, cumulativeProb: expect.closeTo(4 / 9, 10) },
      { age: 72, cumulativeProb: expect.closeTo(1, 10) },
    ]);
  });

  it('is empty without deaths to show', () => {
    expect(mortalityCurve([], 62)).toEqual([]);
    expect(mortalityCurve(DEATHS, 90)).toEqual([]);
  });
});

describe('cumulativeProbabilityAt', () => {
  const points = mortalityCurve(DEATHS, 62);

  it.each([
    ['before the line starts', 69, 0],
    ['where it starts', 69.75, 0],
    ['halfway to the first birthday', 69.875, 0.05],
    ['at a birthday', 70, 0.1],
    ['between birthdays', 70.5, 0.3],
    ['past the end', 80, 1],
  ])('is right %s', (_where, age, expected) => {
    expect(cumulativeProbabilityAt(points, age)).toBeCloseTo(expected, 10);
  });

  it('is null without a line', () => {
    expect(cumulativeProbabilityAt([], 70)).toBeNull();
  });
});
