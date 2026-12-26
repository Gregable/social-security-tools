/**
 * Retirement age bracket synchronization tests.
 *
 * These tests ensure that FULL_RETIREMENT_AGE and FULL_RETIREMENT_AGE_SURVIVOR
 * brackets maintain their documented relationship (+2 year birth year offset)
 * and have complete year coverage.
 */
import { describe, expect, it } from 'vitest';
import {
  FULL_RETIREMENT_AGE,
  FULL_RETIREMENT_AGE_SURVIVOR,
} from '#lib/constants.ts';

describe('Retirement age bracket invariants', () => {
  // 20 CFR 404.313(b): the credit for each month, as a fraction of 1%.
  it.each([
    [1916, 1 / 12],
    [1917, 1 / 4],
    [1924, 1 / 4],
    [1925, 7 / 24],
    [1926, 7 / 24],
    [1927, 1 / 3],
    [1928, 1 / 3],
    [1929, 3 / 8],
    [1930, 3 / 8],
    [1931, 5 / 12],
    [1932, 5 / 12],
    [1933, 11 / 24],
    [1934, 11 / 24],
    [1935, 1 / 2],
    [1936, 1 / 2],
    [1937, 13 / 24],
    [1938, 13 / 24],
    [1939, 7 / 12],
    [1940, 7 / 12],
    [1941, 5 / 8],
    [1942, 5 / 8],
    [1943, 2 / 3],
    [1960, 2 / 3],
  ])(
    'gives someone born in %i the delayed credit in the regulation',
    (year, monthly) => {
      const bracket = FULL_RETIREMENT_AGE.find(
        ({ minYear, maxYear }) => minYear <= year && year <= maxYear
      );
      expect(bracket?.delayedIncreaseAnnual).toBeCloseTo(
        (monthly * 12) / 100,
        10
      );
    }
  );

  describe('FULL_RETIREMENT_AGE coverage', () => {
    it('should have complete year coverage with no gaps', () => {
      let expectedMinYear = 0;
      for (const bracket of FULL_RETIREMENT_AGE) {
        expect(bracket.minYear).toBe(expectedMinYear);
        expectedMinYear = bracket.maxYear + 1;
      }
    });

    it('should end at year 10000', () => {
      const lastBracket = FULL_RETIREMENT_AGE[FULL_RETIREMENT_AGE.length - 1];
      expect(lastBracket.maxYear).toBe(10000);
    });

    it('should have valid age values (62-70 years)', () => {
      for (const bracket of FULL_RETIREMENT_AGE) {
        expect(bracket.ageYears).toBeGreaterThanOrEqual(62);
        expect(bracket.ageYears).toBeLessThanOrEqual(70);
        expect(bracket.ageMonths).toBeGreaterThanOrEqual(0);
        expect(bracket.ageMonths).toBeLessThan(12);
      }
    });

    it('should have valid delayedIncreaseAnnual values', () => {
      for (const bracket of FULL_RETIREMENT_AGE) {
        expect(bracket.delayedIncreaseAnnual).toBeGreaterThan(0);
        expect(bracket.delayedIncreaseAnnual).toBeLessThanOrEqual(0.1);
      }
    });
  });

  describe('FULL_RETIREMENT_AGE_SURVIVOR coverage', () => {
    it('should have complete year coverage with no gaps', () => {
      let expectedMinYear = 0;
      for (const bracket of FULL_RETIREMENT_AGE_SURVIVOR) {
        expect(bracket.minYear).toBe(expectedMinYear);
        expectedMinYear = bracket.maxYear + 1;
      }
    });

    it('should end at year 10000', () => {
      const lastBracket =
        FULL_RETIREMENT_AGE_SURVIVOR[FULL_RETIREMENT_AGE_SURVIVOR.length - 1];
      expect(lastBracket.maxYear).toBe(10000);
    });

    it('should have valid age values (62-70 years)', () => {
      for (const bracket of FULL_RETIREMENT_AGE_SURVIVOR) {
        expect(bracket.ageYears).toBeGreaterThanOrEqual(62);
        expect(bracket.ageYears).toBeLessThanOrEqual(70);
        expect(bracket.ageMonths).toBeGreaterThanOrEqual(0);
        expect(bracket.ageMonths).toBeLessThan(12);
      }
    });
  });

  describe('Survivor FRA is +2 years birth year offset from personal FRA', () => {
    it('survivor brackets should match personal brackets with +2 year offset', () => {
      // Build a map of birth year -> FRA age for personal benefits
      const personalFraByYear = new Map<
        number,
        { years: number; months: number }
      >();
      for (const bracket of FULL_RETIREMENT_AGE) {
        for (
          let year = bracket.minYear;
          year <= Math.min(bracket.maxYear, 2000);
          year++
        ) {
          personalFraByYear.set(year, {
            years: bracket.ageYears,
            months: bracket.ageMonths,
          });
        }
      }

      // For each survivor bracket, the FRA should match the personal FRA
      // for someone born 2 years earlier
      for (const survivorBracket of FULL_RETIREMENT_AGE_SURVIVOR) {
        // Skip boundary brackets
        if (survivorBracket.minYear === 0 || survivorBracket.maxYear === 10000)
          continue;

        // For a survivor born in survivorBracket.minYear, their FRA should match
        // the personal FRA for someone born (survivorBracket.minYear - 2)
        const correspondingPersonalYear = survivorBracket.minYear - 2;
        const personalFra = personalFraByYear.get(correspondingPersonalYear);

        if (personalFra) {
          expect(
            survivorBracket.ageYears,
            `Survivor FRA for birth year ${survivorBracket.minYear} should match personal FRA for ${correspondingPersonalYear}`
          ).toBe(personalFra.years);
          expect(
            survivorBracket.ageMonths,
            `Survivor FRA months for birth year ${survivorBracket.minYear} should match personal FRA for ${correspondingPersonalYear}`
          ).toBe(personalFra.months);
        }
      }
    });
  });

  describe('Age progression', () => {
    it('FULL_RETIREMENT_AGE ages should increase or stay same over birth years', () => {
      let prevAgeInMonths = 0;
      for (const bracket of FULL_RETIREMENT_AGE) {
        const ageInMonths = bracket.ageYears * 12 + bracket.ageMonths;
        expect(ageInMonths).toBeGreaterThanOrEqual(prevAgeInMonths);
        prevAgeInMonths = ageInMonths;
      }
    });

    it('FULL_RETIREMENT_AGE_SURVIVOR ages should increase or stay same over birth years', () => {
      let prevAgeInMonths = 0;
      for (const bracket of FULL_RETIREMENT_AGE_SURVIVOR) {
        const ageInMonths = bracket.ageYears * 12 + bracket.ageMonths;
        expect(ageInMonths).toBeGreaterThanOrEqual(prevAgeInMonths);
        prevAgeInMonths = ageInMonths;
      }
    });
  });
});
