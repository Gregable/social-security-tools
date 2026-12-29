import { Money } from '#lib/money.ts';
import { MonthDate, MonthDuration } from '#lib/month-time.ts';
import type { Recipient } from '#lib/recipient.ts';
import { earliestFiling, strategySumCentsSingle } from './strategy-calc';

export interface AlternativeResult {
  filingAge: MonthDuration;
  npv: Money;
  percentOfOptimal: number;
  isOptimal: boolean;
  isPlaceholder?: boolean;
  placeholderReason?: string;
}

export interface YearGroup {
  year: number;
  results: AlternativeResult[];
}

/**
 * Returns the color for a strategy box based on how close it is to optimal.
 */
export function getStrategyColor(
  percentOfOptimal: number,
  isOptimal: boolean
): string {
  if (isOptimal) return 'var(--color-scale-best)';
  if (percentOfOptimal >= 99) return 'var(--color-scale-close)';
  if (percentOfOptimal >= 95) return 'var(--color-scale-good)';
  if (percentOfOptimal >= 90) return 'var(--color-scale-fair)';
  if (percentOfOptimal >= 85) return 'var(--color-scale-low)';
  if (percentOfOptimal >= 80) return 'var(--color-scale-lower)';
  return 'var(--color-scale-poor)';
}

/**
 * Returns whether the color of a strategy box is one of the pale ones in the
 * middle of the scale, which need dark text on a light page.
 */
export function isPaleStrategyColor(
  percentOfOptimal: number,
  isOptimal: boolean
): boolean {
  return !isOptimal && percentOfOptimal >= 80 && percentOfOptimal < 99;
}

/**
 * Formats a filing age for display.
 * @param filingAge The filing age as a MonthDuration
 * @param displayAsAges If true, shows as "62y 3m", otherwise shows as date
 * @param birthdate The recipient's birthdate (required when displayAsAges is false)
 */
export function formatFilingAgeDisplay(
  filingAge: MonthDuration,
  displayAsAges: boolean,
  birthdate?: { dateAtSsaAge: (age: MonthDuration) => MonthDate }
): string {
  if (displayAsAges) {
    const years = filingAge.years();
    const months = filingAge.modMonths();
    if (months === 0) {
      return `${years}y`;
    }
    return `${years}y${months}m`;
  } else {
    if (!birthdate) {
      throw new Error('birthdate required when displayAsAges is false');
    }
    const date = birthdate.dateAtSsaAge(filingAge);
    const d = new Date(date.year(), date.monthIndex());
    return d.toLocaleString('default', { month: 'short', year: '2-digit' });
  }
}

/**
 * Calculates alternative filing strategies grouped by year.
 */
export function calculateAlternativeStrategies(
  recipient: Recipient,
  deathAge: MonthDuration,
  discountRate: number,
  optimalNPV: Money,
  optimalFilingAge: MonthDuration,
  currentDate?: MonthDate
): YearGroup[] {
  const now = currentDate
    ? currentDate
    : MonthDate.initFromYearsMonths({
        years: new Date().getFullYear(),
        months: new Date().getMonth(),
      });

  const finalDate = recipient.birthdate.dateAtLayAge(deathAge);
  const results: AlternativeResult[] = [];

  // The first age the optimizer considers. Someone past full retirement age
  // can backdate a claim, so this can be before their current age.
  const earliestAvailable = earliestFiling(recipient, now);

  // Generate all monthly filing ages from earliest eligible to 70
  const earliestFilingMonths = recipient.birthdate
    .earliestFilingMonth()
    .asMonths();
  const latestFilingMonths = 70 * 12; // Age 70

  for (
    let months = earliestFilingMonths;
    months <= latestFilingMonths;
    months++
  ) {
    const filingAge = new MonthDuration(months);

    // Skip if filing age is after death
    if (filingAge.greaterThan(deathAge)) continue;

    // Check if it is too late for this filing age
    if (filingAge.lessThan(earliestAvailable)) {
      results.push({
        filingAge,
        npv: Money.fromCents(0),
        percentOfOptimal: 0,
        isOptimal: false,
        isPlaceholder: true,
        placeholderReason: 'Already passed',
      });
      continue;
    }

    const npvCents = strategySumCentsSingle(
      recipient,
      finalDate,
      now,
      discountRate,
      filingAge
    );
    const npv = Money.fromCents(npvCents);
    const percentOfOptimal =
      optimalNPV.cents() > 0 ? (npvCents / optimalNPV.cents()) * 100 : 0;

    results.push({
      filingAge,
      npv,
      percentOfOptimal,
      isOptimal: filingAge.asMonths() === optimalFilingAge.asMonths(),
    });
  }

  // Group results by year
  const groups = new Map<number, AlternativeResult[]>();
  for (const result of results) {
    const year = result.filingAge.years();
    if (!groups.has(year)) {
      groups.set(year, []);
    }
    groups.get(year)!.push(result);
  }

  // Convert to array sorted by year
  const yearGroups = Array.from(groups.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([year, yearResults]) => ({ year, results: yearResults }));

  // Add placeholders for unavailable months at the start of the first year
  if (yearGroups.length > 0) {
    const firstGroup = yearGroups[0];
    const firstResult = firstGroup.results[0];
    const firstMonth = firstResult.filingAge.modMonths();

    if (firstMonth > 0) {
      const placeholders: AlternativeResult[] = [];
      for (let m = 0; m < firstMonth; m++) {
        placeholders.push({
          filingAge: new MonthDuration(firstGroup.year * 12 + m),
          npv: Money.fromCents(0),
          percentOfOptimal: 0,
          isOptimal: false,
          isPlaceholder: true,
          placeholderReason: 'Not yet eligible',
        });
      }
      firstGroup.results = [...placeholders, ...firstGroup.results];
    }
  }

  return yearGroups;
}
