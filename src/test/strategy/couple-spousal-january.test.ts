/**
 * Someone who files past full retirement age gets their last delayed credits
 * the January after. The credits raise their own benefit and lower the
 * spousal benefit paid on top of it by the same amount, before rounding, so
 * the two together stay at half of the other's primary insurance amount.
 *
 * The calculator works out each month on its own, which makes it the
 * reference for the periods used here.
 */

import { describe, expect, it } from 'vitest';
import { allBenefitsOnDate } from '#lib/benefit-calculator.ts';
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
  expectedNPVCouple,
  expectedNPVCoupleOptimized,
} from '#lib/strategy/calculations/expected-npv.ts';
import { optimalStrategyCoupleFast } from '#lib/strategy/calculations/optimal-strategy-fast.ts';
import {
  optimalStrategyCouple,
  strategySumPeriodsCouple,
} from '#lib/strategy/calculations/strategy-calc.ts';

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

function paidIn(periods: BenefitPeriod[], who: number, date: MonthDate): Money {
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

describe('the spousal benefit of someone who files past full retirement age', () => {
  // Alex has $2,400 and filed in June 2023. Chris has $1,000 and files in
  // December 2026, five months past full retirement age.
  const alex = person(2400, 1956, 6);
  const chris = person(1000, 1959, 8);
  const filed = [month(2023, 6), month(2026, 12)];
  const strats: [MonthDuration, MonthDuration] = [
    alex.birthdate.ageAtSsaDate(filed[0]),
    chris.birthdate.ageAtSsaDate(filed[1]),
  ];

  it('falls in January, when the last delayed credits arrive', () => {
    const periods = strategySumPeriodsCouple(
      [alex, chris],
      [month(2045, 1), month(2045, 1)],
      strats
    );
    const spousal = periods.filter(
      (p) => p.benefitType === BenefitType.Spousal
    );
    expect(
      spousal.map((p) => [
        p.startDate.toString(),
        p.endDate.toString(),
        p.amount.string(),
      ])
    ).toEqual([
      ['Dec 2026', 'Dec 2026', '$200.00'],
      ['Jan 2027', 'Jan 2045', '$160.00'],
    ]);
    expect(paidIn(periods, 1, month(2027, 1)).string()).toBe('$1,200.00');
  });

  it('is one period when it does not change', () => {
    // At full retirement age there are no delayed credits.
    const periods = strategySumPeriodsCouple(
      [alex, chris],
      [month(2045, 1), month(2045, 1)],
      [strats[0], chris.normalRetirementAge()]
    );
    expect(
      periods.filter((p) => p.benefitType === BenefitType.Spousal)
    ).toHaveLength(1);
  });

  it('is left out once delayed credits exceed it', () => {
    // Chris at 69 and a half with $1,150 gets more than half of $2,400 alone.
    const high = person(1150, 1959, 8);
    const periods = strategySumPeriodsCouple(
      [alex, high],
      [month(2045, 1), month(2045, 1)],
      [strats[0], MonthDuration.initFromYearsMonths({ years: 69, months: 6 })]
    );
    expect(periods.some((p) => p.amount.cents() === 0)).toBe(false);
  });

  it('matches the calculator in every month of the first year', () => {
    const rng = mulberry32(71);
    const int = (lo: number, hi: number) =>
      lo + Math.floor(rng() * (hi - lo + 1));
    let withDelayedCredits = 0;
    for (let n = 0; n < 1000; n++) {
      const pia = int(1000, 4000);
      const couple: [Recipient, Recipient] = [
        person(pia, int(1945, 1975), int(1, 12)),
        person(
          n % 5 === 0 ? 0 : int(100, Math.floor(pia / 2)),
          int(1945, 1975),
          int(1, 12)
        ),
      ];
      const ages: [MonthDuration, MonthDuration] = [
        new MonthDuration(int(62 * 12 + 1, 70 * 12)),
        new MonthDuration(int(62 * 12 + 1, 70 * 12)),
      ];
      const [higherFiled, chosen] = ages.map((a, i) =>
        couple[i].birthdate.dateAtSsaAge(a)
      );
      // Without a record of their own, nobody can file before their spouse.
      const lowerFiled =
        n % 5 === 0 ? MonthDate.max(chosen, higherFiled) : chosen;
      if (lowerFiled.greaterThan(couple[1].normalRetirementDate())) {
        withDelayedCredits++;
      }
      const from = MonthDate.max(higherFiled, lowerFiled);
      const end = from.addDuration(new MonthDuration(13));
      const periods = strategySumPeriodsCouple(couple, [end, end], ages);
      const months = Array.from({ length: 14 }, (_, i) =>
        from.addDuration(new MonthDuration(i))
      );
      expect(
        months.map((at) => paidIn(periods, 1, at).cents()),
        `case ${n} from ${from}`
      ).toEqual(
        months.map((at) =>
          allBenefitsOnDate(
            couple[1],
            couple[0],
            higherFiled,
            lowerFiled,
            at
          ).cents()
        )
      );
    }
    expect(withDelayedCredits).toBeGreaterThan(200);
  });
});

describe('the fast optimizers, when the spousal benefit changes in January', () => {
  const now = month(2026, 6);
  /** Equal chances of death every 7 years, some within the filing year. */
  const deaths: DeathProbability[] = [66, 67, 68, 69, 70, 77, 84, 91, 98].map(
    (age) => ({ age, probability: 1 / 9 })
  );
  const couples: [string, [Recipient, Recipient], AlreadyFiled][] = [
    [
      'the higher earner has filed',
      [person(2400, 1956, 6), person(1000, 1959, 8)],
      [month(2023, 6), null],
    ],
    [
      'the higher earner is entered second',
      [person(1000, 1959, 8), person(2400, 1956, 6)],
      [null, month(2023, 6)],
    ],
    [
      'the lower earner filed first, in the same year',
      [person(2600, 1960, 3), person(900, 1958, 9)],
      [null, month(2026, 5)],
    ],
  ];

  describe.each(couples)('and %s', (_name, recipients, alreadyFiled) => {
    it.each([0, 0.025])(
      'match the reference over every age of death at a rate of %s',
      (rate) => {
        const args = [
          recipients,
          now,
          rate,
          [deaths, deaths] as [DeathProbability[], DeathProbability[]],
          alreadyFiled,
        ] as const;
        const key = (ages: MonthDuration[]) =>
          ages.map((a) => a.asMonths()).join('/');
        const fast = new Map(
          expectedNPVCoupleOptimized(...args).map((r) => [
            key(r.filingAges),
            r.expectedNPVCents,
          ])
        );
        for (const r of expectedNPVCouple(...args)) {
          expect(
            fast.get(key(r.filingAges)),
            `filing at ${key(r.filingAges)}`
          ).toBeCloseTo(r.expectedNPVCents, 0);
        }
      }
    );

    it('match the reference for fixed deaths', () => {
      for (const years of [2027, 2029, 2040]) {
        const args = [
          recipients,
          [month(2041, 7), month(years, 3)] as [MonthDate, MonthDate],
          now,
          0.025,
          alreadyFiled,
        ] as const;
        expect(optimalStrategyCoupleFast(...args)[2]).toBeCloseTo(
          optimalStrategyCouple(...args)[2],
          0
        );
      }
    });
  });
});
