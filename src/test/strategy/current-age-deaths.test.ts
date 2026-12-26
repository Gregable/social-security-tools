/**
 * Expected values with SSA's life tables, against a month-by-month sum.
 *
 * The app models one death per year of age. Here every month gets its own
 * chance of death, spread evenly over each year of age and starting from the
 * person's age in months, which needs none of the app's shortcuts. The two
 * should stay close whatever month it is and whatever month someone was born.
 */

import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { Birthdate } from '#lib/birthday.ts';
import {
  type DeathProbability,
  getDeathProbabilityDistribution,
  modeledDeathDate,
} from '#lib/life-tables.ts';
import { Money } from '#lib/money.ts';
import { MonthDate, MonthDuration } from '#lib/month-time.ts';
import { Recipient } from '#lib/recipient.ts';
import {
  expectedNPVCouple,
  expectedNPVCoupleOptimized,
  expectedNPVSingle,
} from '#lib/strategy/calculations/expected-npv.ts';
import { NOT_FILED_WIDOWED } from '#lib/strategy/calculations/late-spouse.ts';
import {
  strategySumCentsCouple,
  strategySumCentsSingle,
} from '#lib/strategy/calculations/strategy-calc.ts';
import {
  createWidowedContext,
  expectedNPVWidowed,
  widowedNPVCents,
} from '#lib/strategy/calculations/widowed-optimizer.ts';

const RATE = 0.025;

beforeAll(() => {
  vi.stubGlobal(
    'fetch',
    async (path: string) => new Response(readFileSync(`static${path}`))
  );
});

afterAll(() => {
  vi.unstubAllGlobals();
});

function month(year: number, calendarMonth: number): MonthDate {
  return MonthDate.initFromYearsMonths({
    years: year,
    months: calendarMonth - 1,
  });
}

function person(
  gender: 'male' | 'female',
  pia: number,
  birthYear: number,
  birthMonth: number
): Recipient {
  const r = new Recipient();
  r.birthdate = Birthdate.FromYMD(birthYear, birthMonth - 1, 15);
  r.setPia(Money.from(pia));
  r.gender = gender;
  return r;
}

interface MonthlyDeath {
  readonly date: MonthDate;
  readonly probability: number;
}

/**
 * The chance of dying in each month from `now` on. `step` groups that many
 * months at the middle one, for sums over two people.
 */
function monthlyDeaths(r: Recipient, now: MonthDate, step = 1): MonthlyDeath[] {
  const table: { x: number; q_x: number }[] = JSON.parse(
    readFileSync(
      `static/data/processed/${r.gender}_${r.birthdate.layBirthYear()}.json`,
      'utf8'
    )
  );
  const birthday = r.birthdate.dateAtLayAge(new MonthDuration(0));
  const nowAge = now.monthsSinceEpoch() - birthday.monthsSinceEpoch();
  const byMonth: number[] = [];
  let alive = 1;
  for (let age = nowAge; age < 120 * 12; age++) {
    const yearly = Math.min(0.999, table[Math.floor(age / 12)].q_x);
    // Equal numbers die in each month of a year of age.
    const dying = yearly / 12 / (1 - (yearly * (age % 12)) / 12);
    byMonth.push(alive * dying);
    alive *= 1 - dying;
  }
  const out: MonthlyDeath[] = [];
  for (let i = 0; i < byMonth.length; i += step) {
    const group = byMonth.slice(i, i + step);
    out.push({
      date: now.addDuration(new MonthDuration(i + Math.floor(step / 2))),
      probability: group.reduce((sum, p) => sum + p, 0),
    });
  }
  return out;
}

/** Months of the calculation, and months of birth, across the year. */
const NOWS = [month(2026, 1), month(2026, 6), month(2026, 12), month(2027, 1)];
const BIRTH_MONTHS = [1, 4, 7, 10, 12];

/** How far the app's value may be from the monthly sum: 0.3%. */
function expectClose(actual: number, expected: number, label: string) {
  expect(Math.abs(actual / expected - 1), label).toBeLessThan(0.003);
}

describe('the expected value from a person’s real age', () => {
  it('is close to a monthly sum for one person', async () => {
    for (const now of NOWS) {
      for (const birthMonth of BIRTH_MONTHS) {
        for (const birthYear of [1957, 1963]) {
          const r = person('male', 2000, birthYear, birthMonth);
          const [best] = expectedNPVSingle(
            r,
            now,
            RATE,
            await getDeathProbabilityDistribution(r, now)
          );
          const filed = r.birthdate.dateAtSsaAge(best.filingAge);
          const expected = monthlyDeaths(r, now)
            .filter(({ date }) => !date.lessThan(filed))
            .reduce(
              (sum, { date, probability }) =>
                sum +
                probability *
                  strategySumCentsSingle(r, date, now, RATE, best.filingAge),
              0
            );
          expectClose(
            best.expectedNPVCents,
            expected,
            `born ${birthYear}-${birthMonth}, in ${now}`
          );
        }
      }
    }
  });

  it('is close to a monthly sum for a widow(er)', async () => {
    for (const now of NOWS) {
      for (const birthMonth of BIRTH_MONTHS) {
        const r = person('female', 1800, 1960, birthMonth);
        const context = createWidowedContext(
          r,
          {
            recipient: person('male', 2400, 1957, 3),
            deathDate: month(2025, 2),
            claim: { kind: 'none' },
          },
          now,
          RATE,
          NOT_FILED_WIDOWED
        );
        const best = expectedNPVWidowed(
          context,
          await getDeathProbabilityDistribution(r, now)
        );
        const expected = monthlyDeaths(r, now).reduce(
          (sum, { date, probability }) =>
            sum + probability * widowedNPVCents(context, best.strategy, date),
          0
        );
        expectClose(best.npvCents, expected, `born 1960-${birthMonth}, ${now}`);
      }
    }
  });

  it('is close to a monthly sum for a couple', async () => {
    // Both birthdays just gone and both about to come, where the year of age
    // makes the most difference.
    for (const [now, birthMonth] of [
      [month(2026, 12), 1],
      [month(2027, 1), 12],
    ] as const) {
      const couple: [Recipient, Recipient] = [
        person('male', 2400, 1957, birthMonth),
        person('female', 1200, 1959, birthMonth),
      ];
      const [best] = expectedNPVCoupleOptimized(couple, now, RATE, [
        await getDeathProbabilityDistribution(couple[0], now),
        await getDeathProbabilityDistribution(couple[1], now),
      ]);
      // Every pair of months would take too long, so these are half-years.
      const [first, second] = couple.map((r) => monthlyDeaths(r, now, 6));
      let expected = 0;
      for (const a of first) {
        for (const b of second) {
          expected +=
            a.probability *
            b.probability *
            strategySumCentsCouple(
              couple,
              [a.date, b.date],
              now,
              RATE,
              best.filingAges
            );
        }
      }
      expectClose(best.expectedNPVCents, expected, `born in ${birthMonth}`);
    }
  });

  it('barely changes on January 1', async () => {
    const r = person('male', 2000, 1957, 12);
    const value = async (now: MonthDate) =>
      expectedNPVSingle(
        r,
        now,
        RATE,
        await getDeathProbabilityDistribution(r, now)
      )[0].expectedNPVCents;
    const december = await value(month(2026, 12));
    const january = await value(month(2027, 1));
    // Each month alive is worth a little; the jump used to be 2.1%.
    expect(january / december - 1).toBeGreaterThan(0);
    expect(january / december - 1).toBeLessThan(0.005);
  });

  it('has no modeled death in the past', async () => {
    for (const now of NOWS) {
      for (let birthMonth = 1; birthMonth <= 12; birthMonth++) {
        const r = person('male', 2000, 1957, birthMonth);
        for (const death of await getDeathProbabilityDistribution(r, now)) {
          expect(
            modeledDeathDate(r.birthdate, death).lessThan(now),
            `born in month ${birthMonth}, ${now}, age ${death.age}`
          ).toBe(false);
        }
      }
    }
  });
});

describe('a death in the rest of the current year of age', () => {
  // Nine months past 69 in October 2026, so halfway to 70 is November.
  const now = month(2026, 10);
  const soon: DeathProbability = {
    age: 69,
    probability: 0.5,
    monthsElapsed: 9,
  };
  const later: DeathProbability = { age: 80, probability: 0.5 };
  const deathMonths = [month(2026, 11), month(2037, 7)];

  it('is modeled in that month for one person', () => {
    const r = person('male', 2000, 1957, 1);
    const results = expectedNPVSingle(r, now, RATE, [soon, later]);
    expect(results.length).toBeGreaterThan(1);
    for (const { filingAge, expectedNPVCents } of results) {
      const filed = r.birthdate.dateAtSsaAge(filingAge);
      const expected = deathMonths
        .filter((date) => !date.lessThan(filed))
        .reduce(
          (sum, date) =>
            sum + 0.5 * strategySumCentsSingle(r, date, now, RATE, filingAge),
          0
        );
      expect(expectedNPVCents).toBeCloseTo(expected, 4);
    }
  });

  it('is modeled in that month for a widow(er)', () => {
    const context = createWidowedContext(
      person('female', 1800, 1957, 1),
      {
        recipient: person('male', 2400, 1955, 3),
        deathDate: month(2025, 2),
        claim: { kind: 'none' },
      },
      now,
      RATE,
      NOT_FILED_WIDOWED
    );
    const { strategy, npvCents } = expectedNPVWidowed(context, [soon, later]);
    const expected = deathMonths.reduce(
      (sum, date) => sum + 0.5 * widowedNPVCents(context, strategy, date),
      0
    );
    expect(npvCents).toBeCloseTo(expected, 4);
  });
});

describe('the fast couple optimizer', () => {
  it('places the first, partial year of age like the exact one', () => {
    const now = month(2026, 10);
    const couple: [Recipient, Recipient] = [
      person('male', 2400, 1957, 1),
      person('female', 900, 1957, 3),
    ];
    const deaths = (monthsElapsed: number): DeathProbability[] => [
      { age: 69, probability: 0.4, monthsElapsed },
      { age: 70, probability: 0.2 },
      { age: 85, probability: 0.4 },
    ];
    const distributions: [DeathProbability[], DeathProbability[]] = [
      deaths(9),
      deaths(7),
    ];
    const key = (ages: MonthDuration[]) => ages.map((a) => a.asMonths()).join();
    const fast = new Map(
      expectedNPVCoupleOptimized(couple, now, RATE, distributions).map((r) => [
        key(r.filingAges),
        r.expectedNPVCents,
      ])
    );
    const exact = expectedNPVCouple(couple, now, RATE, distributions);
    expect(fast.size).toBe(exact.length);
    for (const r of exact) {
      expect(fast.get(key(r.filingAges)), key(r.filingAges)).toBeCloseTo(
        r.expectedNPVCents,
        0
      );
    }
  });
});
