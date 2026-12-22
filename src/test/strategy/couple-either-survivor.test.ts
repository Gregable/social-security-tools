/**
 * Either spouse can outlive the other. When the higher earner is the one
 * left, their own benefit can still be smaller than the survivor benefit: an
 * early claim reduces it, while delayed credits raise the other's. The law
 * compares the benefit they receive, not their primary insurance amount, with
 * the late spouse's record (42 U.S.C. 402(e)(1)(D); 20 CFR 404.335(d)).
 *
 * Widowed mode plans for the same person after the death, through separate
 * code, so the two must agree on what is paid each month.
 */

import { describe, expect, it } from 'vitest';
import { filedBeforeDeath } from '#lib/benefit-calculator.ts';
import { Birthdate } from '#lib/birthday.ts';
import type { DeathProbability } from '#lib/life-tables.ts';
import { Money } from '#lib/money.ts';
import { MonthDate, MonthDuration } from '#lib/month-time.ts';
import { Recipient } from '#lib/recipient.ts';
import type { AlreadyFiled } from '#lib/strategy/calculations/already-filed.ts';
import {
  type BenefitPeriod,
  BenefitType,
} from '#lib/strategy/calculations/benefit-period.ts';
import {
  type CoupleFilingAgeResult,
  expectedNPVCouple,
  expectedNPVCoupleOptimized,
} from '#lib/strategy/calculations/expected-npv.ts';
import type { LateSpouse } from '#lib/strategy/calculations/late-spouse.ts';
import { optimalStrategyCoupleFast } from '#lib/strategy/calculations/optimal-strategy-fast.ts';
import {
  optimalStrategyCouple,
  strategySumPeriodsCouple,
} from '#lib/strategy/calculations/strategy-calc.ts';
import { strategySumPeriodsWidowed } from '#lib/strategy/calculations/widowed-benefits.ts';

function person(pia: number, birthYear: number, birthMonth: number): Recipient {
  const r = new Recipient();
  r.birthdate = Birthdate.FromYMD(birthYear, birthMonth - 1, 15);
  r.setPia(Money.from(pia));
  return r;
}

function month(year: number, calendarMonth: number): MonthDate {
  return MonthDate.initFromYearsMonths({
    years: year,
    months: calendarMonth - 1,
  });
}

function age(years: number, months = 0): MonthDuration {
  return MonthDuration.initFromYearsMonths({ years, months });
}

/** What `who` is paid for the month `date`. */
function paidIn(periods: BenefitPeriod[], who: number, date: MonthDate) {
  return periods
    .filter(
      (p) =>
        p.recipientIndex === who &&
        !date.lessThan(p.startDate) &&
        !date.greaterThan(p.endDate)
    )
    .reduce((total, p) => total.plus(p.amount), Money.zero());
}

// Seedable PRNG (mulberry32), as in the golden generators.
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('the higher earner as the survivor', () => {
  // Alex files at 62 and 1 month: 70.4% of $2,000. Chris waits until 70, for
  // 124% of $1,600.
  const alex = person(2000, 1962, 6);
  const chris = person(1600, 1962, 10);
  const strats: [MonthDuration, MonthDuration] = [age(62, 1), age(70)];

  it('moves to the survivor benefit when it is larger', () => {
    const periods = strategySumPeriodsCouple(
      [alex, chris],
      [month(2050, 1), month(2040, 3)],
      strats
    );
    expect(paidIn(periods, 0, month(2040, 3)).string()).toBe('$1,408.00');
    expect(paidIn(periods, 0, month(2040, 4)).string()).toBe('$1,984.00');
    expect(paidIn(periods, 0, month(2050, 1)).string()).toBe('$1,984.00');
    expect(
      periods.filter((p) => p.benefitType === BenefitType.Survivor)
    ).toHaveLength(1);
  });

  it('keeps their own benefit when it is larger', () => {
    const periods = strategySumPeriodsCouple(
      [alex, chris],
      [month(2050, 1), month(2040, 3)],
      [age(67), age(62, 1)]
    );
    expect(paidIn(periods, 0, month(2045, 1)).string()).toBe('$2,000.00');
    expect(periods.some((p) => p.benefitType === BenefitType.Survivor)).toBe(
      false
    );
  });

  it('gives the same plan whichever spouse is entered first', () => {
    // With equal primary insurance amounts, neither is the higher earner.
    const one = person(2000, 1962, 3);
    const other = person(2000, 1964, 9);
    const ends: [MonthDate, MonthDate] = [month(2030, 6), month(2055, 6)];
    const now = month(2026, 6);
    const [a, b, value] = optimalStrategyCoupleFast(
      [one, other],
      ends,
      now,
      0.02
    );
    const [b2, a2, value2] = optimalStrategyCoupleFast(
      [other, one],
      [ends[1], ends[0]],
      now,
      0.02
    );
    expect([a2.asMonths(), b2.asMonths()]).toEqual([
      a.asMonths(),
      b.asMonths(),
    ]);
    expect(value2).toBeCloseTo(value, 0);
  });

  it('pays what widowed mode would pay', () => {
    const rng = mulberry32(2026);
    const int = (lo: number, hi: number) =>
      lo + Math.floor(rng() * (hi - lo + 1));
    let survivorPlans = 0;
    for (let n = 0; n < 2000; n++) {
      const lowPia = int(500, 3500);
      const couple: [Recipient, Recipient] = [
        person(lowPia + int(0, 500), int(1950, 1975), int(1, 12)),
        person(lowPia, int(1950, 1975), int(1, 12)),
      ];
      const filing: [MonthDuration, MonthDuration] = [
        new MonthDuration(int(62 * 12 + 1, 70 * 12)),
        new MonthDuration(int(62 * 12 + 1, 70 * 12)),
      ];
      const filed = filing.map((f, i) => couple[i].birthdate.dateAtSsaAge(f));
      const death = couple[1].birthdate.dateAtLayAge(
        new MonthDuration(int(62 * 12, 95 * 12))
      );
      const end = MonthDate.max(death, filed[0]).addDuration(
        new MonthDuration(int(24, 300))
      );
      const start = MonthDate.max(
        death.addDuration(new MonthDuration(1)),
        filed[0]
      );
      const lateSpouse: LateSpouse = {
        recipient: couple[1],
        deathDate: death,
        claim: filedBeforeDeath(filed[1], death)
          ? { kind: 'retirement', startedAt: filed[1] }
          : { kind: 'none' },
      };

      const together = strategySumPeriodsCouple(couple, [end, death], filing);
      const widowed = strategySumPeriodsWidowed(couple[0], lateSpouse, end, {
        survivorStart: couple[0].birthdate.ageAtSsaDate(start),
        ownStart: filing[0],
      });
      if (
        together.some(
          (p) => p.recipientIndex === 0 && p.benefitType === 'Survivor'
        )
      ) {
        survivorPlans++;
      }
      // From the January after the own benefit has all of its delayed
      // credits: until then, widowed mode can pay the survivor benefit for a
      // few months to someone whose own benefit ends up larger.
      const settled = MonthDate.max(start, month(filed[0].year() + 1, 1));
      for (const at of [settled, end]) {
        if (at.greaterThan(end)) continue;
        expect(paidIn(together, 0, at).string(), `case ${n} in ${at}`).toBe(
          paidIn(widowed, 0, at).string()
        );
      }
    }
    expect(survivorPlans).toBeGreaterThan(300);
  });
});

/** Equal chances of death at every seventh age from 62. */
function deaths(from = 62): DeathProbability[] {
  const ages = Array.from({ length: 9 }, (_, i) => from + 7 * i);
  return ages.map((a) => ({ age: a, probability: 1 / ages.length }));
}

function byAges(results: CoupleFilingAgeResult[]): Map<string, number> {
  return new Map(
    results.map((r) => [
      r.filingAges.map((a) => a.asMonths()).join('/'),
      r.expectedNPVCents,
    ])
  );
}

describe('the fast optimizers, when the higher earner can be the survivor', () => {
  // One of each couple has filed, which leaves few enough plans to compare
  // every one of them with the slow reference.
  const now = month(2026, 6);
  const couples: [string, [Recipient, Recipient], AlreadyFiled][] = [
    [
      'the higher earner filed early',
      [person(2000, 1959, 4), person(1900, 1959, 10)],
      [month(2021, 5), null],
    ],
    [
      'the higher earner is entered second',
      [person(1600, 1959, 10), person(2000, 1959, 4)],
      [null, month(2021, 5)],
    ],
    [
      'the lower earner waited until 70',
      [person(2100, 1962, 2), person(1800, 1955, 8)],
      [null, month(2025, 8)],
    ],
    [
      'both have the same record',
      [person(2000, 1963, 7), person(2000, 1956, 1)],
      [null, month(2025, 11)],
    ],
    [
      'the higher earner is under survivor full retirement age',
      [person(1500, 1964, 1), person(1500, 1957, 3)],
      [null, month(2027 - 1, 3)],
    ],
  ];

  describe.each(couples)('and %s', (_name, recipients, alreadyFiled) => {
    it.each([0, 0.025])(
      'match the reference over every age of death at a rate of %s',
      (rate) => {
        const dists: [DeathProbability[], DeathProbability[]] = [
          deaths(),
          deaths(64),
        ];
        const args = [recipients, now, rate, dists, alreadyFiled] as const;
        const exact = expectedNPVCouple(...args);
        const fast = byAges(expectedNPVCoupleOptimized(...args));
        expect(fast.size).toBe(exact.length);
        for (const [key, cents] of byAges(exact)) {
          expect(fast.get(key), `filing at ${key}`).toBeCloseTo(cents, 0);
        }
      }
    );

    it.each([
      [month(2033, 4), month(2048, 4)],
      [month(2048, 4), month(2033, 4)],
      [month(2048, 4), month(2027, 2)],
    ])('match the reference for deaths in %s and %s', (death0, death1) => {
      const args = [
        recipients,
        [death0, death1] as [MonthDate, MonthDate],
        now,
        0.025,
        alreadyFiled,
      ] as const;
      const [a0, a1, value] = optimalStrategyCouple(...args);
      const [f0, f1, fastValue] = optimalStrategyCoupleFast(...args);
      expect([f0.asMonths(), f1.asMonths()]).toEqual([
        a0.asMonths(),
        a1.asMonths(),
      ]);
      expect(fastValue).toBeCloseTo(value, 0);
    });
  });

  it('compare the survivor benefit with all of the delayed credits', () => {
    // Alex is paid $2,253 in the year they file, and $2,293 from the January
    // after. The survivor benefit, $2,269, is more than the first but less
    // than the second, so Alex keeps their own.
    const alex = person(2000, 1962, 6);
    const chris = person(1830, 1962, 10);
    const args = [
      [alex, chris] as [Recipient, Recipient],
      [month(2050, 1), month(2040, 3)] as [MonthDate, MonthDate],
      month(2035, 1),
      0,
      [month(2031, 4), month(2032, 10)] as AlreadyFiled,
    ] as const;
    const periods = strategySumPeriodsCouple(args[0], args[1], [
      age(68, 10),
      age(70),
    ]);
    expect(paidIn(periods, 0, month(2031, 4)).string()).toBe('$2,253.00');
    expect(paidIn(periods, 0, month(2045, 1)).string()).toBe('$2,293.00');

    const [, , value] = optimalStrategyCouple(...args);
    expect(optimalStrategyCoupleFast(...args)[2]).toBeCloseTo(value, 0);
  });

  it('advise the lower earner to wait when that protects the survivor', () => {
    // The higher earner took $1,400 at 62. The other's delayed credits now
    // raise what either of them would keep.
    const [recipients, alreadyFiled] = [couples[0][1], couples[0][2]];
    const best = expectedNPVCoupleOptimized(
      recipients,
      now,
      0.01,
      [
        [{ age: 95, probability: 1 }],
        [
          { age: 80, probability: 0.9 },
          { age: 95, probability: 0.1 },
        ],
      ],
      alreadyFiled
    )[0];
    expect(best.filingAges[1].asMonths()).toBe(70 * 12);
  });
});
