import type { DeathProbability } from '#lib/life-tables.ts';

/** The chance of having died by `age`, in years, which need not be whole. */
export interface MortalityPoint {
  readonly age: number;
  readonly cumulativeProb: number;
}

/**
 * The points of the cumulative mortality line, for someone who reaches
 * `fromAge` or is already past it. `deaths` must be sorted by age.
 */
export function mortalityCurve(
  deaths: readonly DeathProbability[],
  fromAge: number
): MortalityPoint[] {
  const relevant = deaths.filter(({ age }) => age >= fromAge);
  if (relevant.length === 0) return [];
  const [first] = relevant;
  const total = relevant.reduce((sum, { probability }) => sum + probability, 0);

  const points: MortalityPoint[] = [
    { age: first.age + (first.monthsElapsed ?? 0) / 12, cumulativeProb: 0 },
  ];
  let sum = 0;
  for (const { age, probability } of relevant) {
    sum += probability;
    // The probability applies to the year following the birthday, so the
    // cumulative probability is reached at the next birthday.
    points.push({ age: age + 1, cumulativeProb: total > 0 ? sum / total : 0 });
  }
  return points;
}

/** The line's height at `age`, or null if there is no line. */
export function cumulativeProbabilityAt(
  points: readonly MortalityPoint[],
  age: number
): number | null {
  if (points.length === 0) return null;
  const next = points.findIndex((point) => point.age >= age);
  if (next === -1) return points[points.length - 1].cumulativeProb;
  const after = points[next];
  if (next === 0) return after.cumulativeProb;
  const before = points[next - 1];
  const ratio = (age - before.age) / (after.age - before.age);
  return (
    before.cumulativeProb +
    ratio * (after.cumulativeProb - before.cumulativeProb)
  );
}
