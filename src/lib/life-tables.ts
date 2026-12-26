import type { Birthdate } from '#lib/birthday.ts';
import { type MonthDate, MonthDuration } from '#lib/month-time.ts';

export interface LifeTableEntry {
  age: number; // Renamed from 'x' for clarity
  mortalityRate: number; // Renamed from 'q_x' for clarity
}

export type GenderOption = 'male' | 'female' | 'blended';

/** The chance of dying at `age`, in whole years. */
export interface DeathProbability {
  age: number;
  probability: number;
  /**
   * For the age someone is now: how many months of that year of age are
   * already past. `probability` is for the rest of it. Left out for a whole
   * year.
   */
  monthsElapsed?: number;
}

const MONTHS_IN_YEAR = 12;

/**
 * The one month in which deaths at an age are modeled: halfway through the
 * year of age, or through what is left of it.
 */
export function modeledDeathDate(
  birthdate: Birthdate,
  { age, monthsElapsed = 0 }: DeathProbability
): MonthDate {
  return birthdate.dateAtLayAge(
    MonthDuration.initFromYearsMonths({
      years: age,
      months: Math.floor((monthsElapsed + MONTHS_IN_YEAR) / 2),
    })
  );
}

// Configuration constants
const CONFIG = {
  DATA_PATH_PREFIX: '/data/processed',
  MAX_AGE: 120,
  MIN_BIRTH_YEAR: 1900, // Reasonable bounds
  MAX_BIRTH_YEAR: 2100,
} as const;

// Custom error types
export class LifeTableError extends Error {
  constructor(
    message: string,
    public readonly cause?: unknown
  ) {
    super(message);
    this.name = 'LifeTableError';
  }
}

export class DataNotFoundError extends LifeTableError {
  constructor(gender: GenderOption, year: number) {
    super(`Life table data not found for ${gender} ${year}`);
    this.name = 'DataNotFoundError';
  }
}

// Input validation utilities
function validateGender(gender: GenderOption): void {
  if (!['male', 'female', 'blended'].includes(gender)) {
    throw new LifeTableError(`Invalid gender: ${gender}`);
  }
}

function validateBirthYear(year: number): void {
  if (
    !Number.isInteger(year) ||
    year < CONFIG.MIN_BIRTH_YEAR ||
    year > CONFIG.MAX_BIRTH_YEAR
  ) {
    throw new LifeTableError(
      `Invalid birth year: ${year}. Must be between ${CONFIG.MIN_BIRTH_YEAR} and ${CONFIG.MAX_BIRTH_YEAR}`
    );
  }
}

function validateCurrentAge(age: number): void {
  if (!Number.isInteger(age) || age < 0 || age > CONFIG.MAX_AGE) {
    throw new LifeTableError(
      `Invalid current age: ${age}. Must be between 0 and ${CONFIG.MAX_AGE}`
    );
  }
}

/**
 * Fetches raw life table data for a specific gender and birth year.
 * This is a low-level function that should typically not be called directly.
 */
async function fetchRawLifeTableData(
  gender: Exclude<GenderOption, 'blended'>,
  year: number
): Promise<LifeTableEntry[]> {
  validateGender(gender);
  validateBirthYear(year);

  const filePath = `${CONFIG.DATA_PATH_PREFIX}/${gender}_${year}.json`;

  try {
    const response = await fetch(filePath);

    if (!response.ok) {
      throw new DataNotFoundError(gender, year);
    }

    const rawData: { x: number; q_x: number }[] = await response.json();

    // Transform data to use clearer property names
    return rawData.map((entry) => ({
      age: entry.x,
      mortalityRate: entry.q_x,
    }));
  } catch (error) {
    if (error instanceof LifeTableError) {
      throw error;
    }
    throw new LifeTableError(
      `Failed to fetch life table data for ${gender} ${year}`,
      error
    );
  }
}

/**
 * Gets life table data for any gender, including blended data.
 * Blended data is calculated by averaging male and female mortality rates.
 * @param gender The gender ('male', 'female', or 'blended').
 * @param year The cohort year.
 * @returns A promise that resolves to an array of LifeTableEntry objects.
 */
export async function getLifeTableData(
  gender: GenderOption,
  year: number
): Promise<LifeTableEntry[]> {
  validateGender(gender);
  validateBirthYear(year);

  if (gender === 'blended') {
    const [maleData, femaleData] = await Promise.all([
      fetchRawLifeTableData('male', year),
      fetchRawLifeTableData('female', year),
    ]);

    // Ensure both datasets have the same length and age progression
    if (maleData.length !== femaleData.length) {
      throw new LifeTableError(
        'Male and female life table data have different lengths'
      );
    }

    return maleData.map((maleEntry, index) => {
      const femaleEntry = femaleData[index];

      if (maleEntry.age !== femaleEntry.age) {
        throw new LifeTableError(
          `Age mismatch at index ${index}: male=${maleEntry.age}, female=${femaleEntry.age}`
        );
      }

      return {
        age: maleEntry.age,
        mortalityRate:
          (maleEntry.mortalityRate + femaleEntry.mortalityRate) / 2,
      };
    });
  }

  return fetchRawLifeTableData(gender, year);
}

/**
 * Returns the probability of death at each age from now on, for someone alive
 * in `currentDate`. The first age is the one they are now, and counts only the
 * months of it still to come.
 */
export async function getDeathProbabilityDistribution(
  recipient: {
    gender: GenderOption;
    birthdate: Birthdate;
    healthMultiplier: number;
  },
  currentDate: MonthDate
): Promise<DeathProbability[]> {
  const gender = recipient.gender;
  const birthYear = recipient.birthdate.layBirthYear();
  const healthMultiplier = recipient.healthMultiplier;

  validateGender(gender);
  validateBirthYear(birthYear);

  const birthMonth = recipient.birthdate.dateAtLayAge(new MonthDuration(0));
  const ageMonths =
    currentDate.monthsSinceEpoch() - birthMonth.monthsSinceEpoch();
  const currentAge = Math.floor(ageMonths / MONTHS_IN_YEAR);
  validateCurrentAge(currentAge);

  // Get the life table data
  const lifeTableDataRaw = await getLifeTableData(gender, birthYear);

  // Apply health multiplier safely to mortality rates
  const multiplier = Number.isFinite(healthMultiplier)
    ? Math.max(0, healthMultiplier)
    : 1.0;
  const MAX_Q = 0.999; // Prevent 100% mortality within a year for stability
  const lifeTableData = lifeTableDataRaw.map((entry) => ({
    age: entry.age,
    mortalityRate: Math.min(MAX_Q, entry.mortalityRate * multiplier),
  }));

  // Filter to only include entries from current age through MAX_AGE - 1
  const relevantData = lifeTableData.filter((entry) => entry.age >= currentAge);

  if (relevantData.length === 0) {
    throw new LifeTableError(
      `No life table data available for current age ${currentAge}`
    );
  }

  return calculateDeathProbabilities(
    relevantData,
    ageMonths - currentAge * MONTHS_IN_YEAR
  );
}

/**
 * The chance of dying in the rest of a year of age, for someone who is alive
 * `monthsElapsed` months into it. Deaths are spread evenly over the year.
 */
function mortalityRateForRestOfYear(
  yearlyRate: number,
  monthsElapsed: number
): number {
  const elapsed = monthsElapsed / MONTHS_IN_YEAR;
  return (yearlyRate * (1 - elapsed)) / (1 - yearlyRate * elapsed);
}

/**
 * Pure function to calculate death probabilities from life table data that
 * starts at the current age, `monthsElapsed` months after the last birthday.
 */
function calculateDeathProbabilities(
  lifeTableData: LifeTableEntry[],
  monthsElapsed: number
): DeathProbability[] {
  const deathProbabilities: DeathProbability[] = [];
  let survivalProbability = 1.0;

  lifeTableData.forEach(({ age, mortalityRate }, index) => {
    const elapsed = index === 0 ? monthsElapsed : 0;
    const rate = mortalityRateForRestOfYear(mortalityRate, elapsed);
    // Probability of death at this age = P(survive to this age) × P(die in it)
    const probability = survivalProbability * rate;
    deathProbabilities.push(
      elapsed > 0
        ? { age, probability, monthsElapsed: elapsed }
        : { age, probability }
    );
    survivalProbability *= 1 - rate;
  });

  // Ensure any remaining probability goes to max age
  if (survivalProbability > 0) {
    deathProbabilities.push({
      age: CONFIG.MAX_AGE,
      probability: survivalProbability,
    });
  }

  return deathProbabilities;
}

/**
 * Utility function to validate if life table data is available for a given year and gender.
 */
export async function isLifeTableDataAvailable(
  gender: GenderOption,
  year: number
): Promise<boolean> {
  try {
    await getLifeTableData(gender, year);
    return true;
  } catch (error) {
    if (error instanceof DataNotFoundError) {
      return false;
    }
    throw error; // Re-throw other errors
  }
}
