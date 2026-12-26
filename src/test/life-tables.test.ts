import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Birthdate } from '#lib/birthday.ts';
import {
  DataNotFoundError,
  getDeathProbabilityDistribution,
  getLifeTableData,
  isLifeTableDataAvailable,
  LifeTableError,
  modeledDeathDate,
} from '#lib/life-tables.ts';
import { MonthDate } from '#lib/month-time.ts';

/** `month(2025, 1)` is January 2025. */
function month(year: number, calendarMonth: number): MonthDate {
  return MonthDate.initFromYearsMonths({
    years: year,
    months: calendarMonth - 1,
  });
}

// Helper to build a minimal recipient-like object without importing Recipient (avoids potential circular deps in unit tests)
function makeRecipient(
  gender: 'male' | 'female' | 'blended',
  birthYear: number,
  healthMultiplier = 1.0,
  birthMonth = 1
) {
  return {
    gender,
    healthMultiplier,
    birthdate: Birthdate.FromYMD(birthYear, birthMonth - 1, 15),
  } as const;
}

// Mock fetch globally
global.fetch = vi.fn();

describe('Life Tables', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  describe('Input Validation', () => {
    it('throws error for invalid gender', async () => {
      await expect(getLifeTableData('invalid' as any, 1980)).rejects.toThrow(
        LifeTableError
      );
    });

    it('throws error for invalid birth year', async () => {
      await expect(getLifeTableData('male', 1800)).rejects.toThrow(
        LifeTableError
      );
    });

    it('throws error for future birth year beyond reasonable bounds', async () => {
      await expect(getLifeTableData('female', 2200)).rejects.toThrow(
        LifeTableError
      );
    });
  });

  describe('Data Fetching', () => {
    it('fetches male data successfully', async () => {
      const mockData = [
        { x: 0, q_x: 0.01 },
        { x: 1, q_x: 0.02 },
      ];

      vi.mocked(fetch).mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockData),
      } as Response);

      const result = await getLifeTableData('male', 1980);

      expect(result).toEqual([
        { age: 0, mortalityRate: 0.01 },
        { age: 1, mortalityRate: 0.02 },
      ]);
    });

    it('throws DataNotFoundError when data is not available', async () => {
      vi.mocked(fetch).mockResolvedValueOnce({
        ok: false,
        status: 404,
      } as Response);

      await expect(getLifeTableData('male', 1980)).rejects.toThrow(
        DataNotFoundError
      );
    });

    it('blends male and female data correctly', async () => {
      const maleData = [{ x: 25, q_x: 0.1 }];
      const femaleData = [{ x: 25, q_x: 0.2 }];

      vi.mocked(fetch)
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve(maleData),
        } as Response)
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve(femaleData),
        } as Response);

      const result = await getLifeTableData('blended', 1980);

      expect(result).toEqual([
        expect.objectContaining({
          age: 25,
          mortalityRate: expect.closeTo(0.15),
        }), // Average of 0.1 and 0.2
      ]);
    });
  });

  describe('Death Probability Distribution', () => {
    it('calculates probabilities correctly', async () => {
      const mockData = [
        { x: 25, q_x: 0.1 },
        { x: 26, q_x: 0.2 },
      ];

      vi.mocked(fetch).mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockData),
      } as Response);

      const result = await getDeathProbabilityDistribution(
        makeRecipient('male', 2000),
        month(2025, 1)
      );

      expect(result).toHaveLength(3); // Ages 25, 26, plus age 120
      expect(result[0]).toEqual({ age: 25, probability: expect.closeTo(0.1) });
      expect(result[1]).toEqual({ age: 26, probability: expect.closeTo(0.18) }); // 0.9 * 0.2
      expect(result[2]).toEqual({
        age: 120,
        probability: expect.closeTo(0.72),
      }); // 0.9 * 0.8

      // Verify probabilities sum to 1
      const total = result.reduce((sum, entry) => sum + entry.probability, 0);
      expect(total).toBeCloseTo(1.0);
    });

    it('throws error for negative current age', async () => {
      await expect(
        getDeathProbabilityDistribution(
          makeRecipient('male', 2030),
          month(2025, 1)
        ) // Born in future
      ).rejects.toThrow(LifeTableError);
    });

    it('throws error when life table data is not available', async () => {
      vi.mocked(fetch).mockResolvedValueOnce({
        ok: false,
        status: 404,
      } as Response);

      await expect(
        getDeathProbabilityDistribution(
          makeRecipient('male', 1980),
          month(2025, 1)
        )
      ).rejects.toThrow(DataNotFoundError);
    });
  });

  describe('the age someone is now', () => {
    /** 12% die in each year of age from 68 to 70, and the rest at 120. */
    const table = [68, 69, 70].map((x) => ({ x, q_x: 0.12 }));

    function distribution(
      birthMonth: number,
      now: MonthDate,
      healthMultiplier = 1
    ) {
      vi.mocked(fetch).mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(table),
      } as Response);
      return getDeathProbabilityDistribution(
        makeRecipient('male', 1957, healthMultiplier, birthMonth),
        now
      );
    }

    it('is a year less before the birthday than after it', async () => {
      expect((await distribution(7, month(2026, 6)))[0].age).toBe(68);
      expect((await distribution(7, month(2026, 7)))[0].age).toBe(69);
    });

    it('does not go up on January 1', async () => {
      expect((await distribution(12, month(2026, 12)))[0].age).toBe(69);
      expect((await distribution(12, month(2027, 1)))[0].age).toBe(69);
    });

    it('counts only the rest of the current year of age', async () => {
      // Nine months past 69. Of 100 alive at 69, 9 have died and 3 more will
      // before 70: 3 of the 91 still alive.
      const [first, second] = await distribution(1, month(2026, 10));
      expect(first).toEqual({
        age: 69,
        probability: expect.closeTo(3 / 91, 10),
        monthsElapsed: 9,
      });
      // The next year of age is whole.
      expect(second).toEqual({
        age: 70,
        probability: expect.closeTo((1 - 3 / 91) * 0.12, 10),
      });
    });

    it('counts the whole year in the month of the birthday', async () => {
      const [first] = await distribution(10, month(2026, 10));
      expect(first).toEqual({ age: 69, probability: expect.closeTo(0.12, 10) });
    });

    it.each([1, 2.5, 100])(
      'gives chances that add up to 1 at %s times the usual rates',
      async (healthMultiplier) => {
        for (let birthMonth = 1; birthMonth <= 12; birthMonth++) {
          const deaths = await distribution(
            birthMonth,
            month(2026, 11),
            healthMultiplier
          );
          for (const { probability } of deaths) {
            expect(probability).toBeGreaterThanOrEqual(0);
            expect(probability).toBeLessThanOrEqual(1);
          }
          expect(
            deaths.reduce((sum, { probability }) => sum + probability, 0)
          ).toBeCloseTo(1, 10);
        }
      }
    );
  });

  describe('modeledDeathDate', () => {
    const born = Birthdate.FromYMD(1957, 0, 15);

    it('is six months after the birthday', () => {
      expect(
        modeledDeathDate(born, { age: 80, probability: 1 }).toString()
      ).toBe('Jul 2037');
    });

    it('is halfway through what is left of the current year of age', () => {
      const dates = Array.from({ length: 12 }, (_, monthsElapsed) =>
        modeledDeathDate(born, {
          age: 69,
          probability: 1,
          monthsElapsed,
        }).toString()
      );
      expect(dates).toEqual([
        ...['Jul 2026', 'Jul 2026', 'Aug 2026', 'Aug 2026'],
        ...['Sep 2026', 'Sep 2026', 'Oct 2026', 'Oct 2026'],
        ...['Nov 2026', 'Nov 2026', 'Dec 2026', 'Dec 2026'],
      ]);
    });
  });

  describe('Utility Functions', () => {
    it('checks data availability', async () => {
      vi.mocked(fetch).mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve([]),
      } as Response);

      const available = await isLifeTableDataAvailable('male', 1980);
      expect(available).toBe(true);
    });

    it('returns false for unavailable data', async () => {
      vi.mocked(fetch).mockResolvedValueOnce({
        ok: false,
        status: 404,
      } as Response);

      const available = await isLifeTableDataAvailable('male', 1980);
      expect(available).toBe(false);
    });
  });
});
