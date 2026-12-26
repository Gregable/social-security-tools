/**
 * Someone who files past full retirement age gets the credits earned that year
 * in January, or in the month they reach 70 if that comes first
 * (42 U.S.C. 402(w)(3)). The second case needs a filing earlier in the year of
 * their 70th birthday.
 *
 * The calculator works out each month on its own, which makes it the
 * reference for the benefit periods, and those are the reference for the fast
 * optimizers.
 */

import { describe, expect, it } from 'vitest';
import {
  benefitOnDate,
  benefitOnDateNominal,
  spousalBenefitOnDate,
} from '#lib/benefit-calculator.ts';
import { Birthdate } from '#lib/birthday.ts';
import { fullCreditsDate } from '#lib/delayed-credits.ts';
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
import { PersonalBenefitPeriods } from '#lib/strategy/calculations/recipient-personal-benefits.ts';
import {
  optimalStrategyCouple,
  strategySumPeriodsCouple,
} from '#lib/strategy/calculations/strategy-calc.ts';
import { strategySumCentsWidowed } from '#lib/strategy/calculations/widowed-benefits.ts';
import {
  createWidowedContext,
  widowedNPVCents,
} from '#lib/strategy/calculations/widowed-optimizer.ts';

function person(
  pia: number,
  birthYear: number,
  birthMonth: number,
  birthDay = 15
): Recipient {
  const r = new Recipient();
  r.birthdate = Birthdate.FromYMD(birthYear, birthMonth - 1, birthDay);
  r.setPia(Money.from(pia));
  return r;
}

function month(year: number, calendarMonth: number): MonthDate {
  return MonthDate.initFromYearsMonths({
    years: year,
    months: calendarMonth - 1,
  });
}

function monthsFrom(first: MonthDate, count: number): MonthDate[] {
  return Array.from({ length: count }, (_, i) =>
    first.addDuration(new MonthDuration(i))
  );
}

const described = (periods: BenefitPeriod[]) =>
  periods.map((p) => [
    p.startDate.toString(),
    p.endDate.toString(),
    p.amount.string(),
  ]);

describe('fullCreditsDate', () => {
  it.each([
    // Reaches 70 in August 2027.
    ['the January after', 2026, 6, 'Jan 2027'],
    ['the January after, from the December before', 2026, 12, 'Jan 2027'],
    ['the month of turning 70, filing that January', 2027, 1, 'Aug 2027'],
    ['the month of turning 70, filing the month before', 2027, 7, 'Aug 2027'],
    ['the January after, filing at 70', 2027, 8, 'Jan 2028'],
    ['the January after, filing past 70', 2027, 10, 'Jan 2028'],
  ])('is %s', (_name, year, calendarMonth, expected) => {
    expect(
      fullCreditsDate(
        person(2000, 1957, 8),
        month(year, calendarMonth)
      ).toString()
    ).toBe(expected);
  });

  it('counts someone born on the 1st as reaching 70 the month before', () => {
    expect(
      fullCreditsDate(person(2000, 1957, 8, 1), month(2027, 3)).toString()
    ).toBe('Jul 2027');
  });

  it('is January for a 70th birthday in January', () => {
    expect(
      fullCreditsDate(person(2000, 1957, 1), month(2026, 11)).toString()
    ).toBe('Jan 2027');
  });
});

describe('the own benefit of someone who files the year they turn 70', () => {
  // Reaches full retirement age in January 2024 and 70 in July 2027. A filing
  // in June 2027 has 36 months of credits through 2026 and 5 from 2027:
  // $2,500 x 1.24 = $3,100, then $2,500 x 1.27333 = $3,183.33.
  const alex = person(2500, 1957, 7, 2);
  const filed = month(2027, 6);

  it('has every credit from the month they turn 70', () => {
    expect(
      monthsFrom(filed, 9).map((at) =>
        benefitOnDate(alex, filed, at).wholeDollars()
      )
    ).toEqual(['$3,100', ...Array(8).fill('$3,183')]);
  });

  it('is the same in the amounts the filing date chart shows', () => {
    expect(
      benefitOnDateNominal(alex, filed, month(2027, 7)).wholeDollars()
    ).toBe('$3,183');
  });

  it('is two periods, split at 70', () => {
    const periods: BenefitPeriod[] = [];
    PersonalBenefitPeriods(alex, filed, month(2040, 3), periods, 0);
    expect(described(periods)).toEqual([
      ['Jun 2027', 'Jun 2027', '$3,100.00'],
      ['Jul 2027', 'Mar 2040', '$3,183.00'],
    ]);
  });

  it('is one period for someone who dies before turning 70', () => {
    const periods: BenefitPeriod[] = [];
    PersonalBenefitPeriods(alex, month(2027, 3), month(2027, 6), periods, 0);
    expect(described(periods)).toEqual([['Mar 2027', 'Jun 2027', '$3,100.00']]);
  });

  it('matches the calculator for every birth month and filing month', () => {
    let splitAt70 = 0;
    for (let birthMonth = 1; birthMonth <= 12; birthMonth++) {
      const r = person(2500, 1957, birthMonth);
      const at70 = r.birthdate.dateAtSsaAge(new MonthDuration(840));
      for (let age = 820; age <= 842; age++) {
        const start = r.birthdate.dateAtSsaAge(new MonthDuration(age));
        const months = monthsFrom(start, 26);
        const periods: BenefitPeriod[] = [];
        PersonalBenefitPeriods(r, start, months[25], periods, 0);
        if (
          periods[1]?.startDate.monthsSinceEpoch() === at70.monthsSinceEpoch()
        )
          splitAt70++;
        expect(
          months.map((at) =>
            periods
              .find(
                (p) => !at.lessThan(p.startDate) && !at.greaterThan(p.endDate)
              )
              ?.amount.cents()
          ),
          `born in month ${birthMonth}, filing ${start}`
        ).toEqual(months.map((at) => benefitOnDate(r, start, at).cents()));
      }
    }
    // Every filing from February to the month before a birthday in March or
    // later. For a birthday in January the two dates are the same, so the
    // filings from February to December of the year before count as well.
    expect(splitAt70).toBe(55 + 11);
  });
});

describe('the spousal benefit of someone who files the year they turn 70', () => {
  // Chris reaches 70 in August 2027 and files that June, with 35 months of
  // credits through 2026 and 5 from 2027. Half of Alex's $2,400 is $1,200.
  const alex = person(2400, 1956, 6);
  const chris = person(800, 1957, 8);
  const filed = [month(2023, 6), month(2027, 6)];

  it('falls the month they turn 70, when their own benefit rises', () => {
    const periods = strategySumPeriodsCouple(
      [alex, chris],
      [month(2045, 1), month(2045, 1)],
      [
        alex.birthdate.ageAtSsaDate(filed[0]),
        chris.birthdate.ageAtSsaDate(filed[1]),
      ]
    ).filter((p) => p.recipientIndex === 1);
    expect(
      described(periods.filter((p) => p.benefitType === BenefitType.Personal))
    ).toEqual([
      ['Jun 2027', 'Jul 2027', '$986.00'],
      ['Aug 2027', 'Jan 2045', '$1,013.00'],
    ]);
    expect(
      described(periods.filter((p) => p.benefitType === BenefitType.Spousal))
    ).toEqual([
      ['Jun 2027', 'Jul 2027', '$213.00'],
      ['Aug 2027', 'Jan 2045', '$186.00'],
    ]);
  });

  it('is the same in the calculator', () => {
    expect(
      monthsFrom(filed[1], 9).map((at) =>
        spousalBenefitOnDate(chris, alex, filed[0], filed[1], at).wholeDollars()
      )
    ).toEqual(['$213', '$213', ...Array(7).fill('$186')]);
  });
});

describe('the fast optimizers, for a filing the year someone turns 70', () => {
  const now = month(2026, 3);
  const deaths = (ages: number[]): DeathProbability[] =>
    ages.map((age) => ({ age, probability: 1 / ages.length }));
  const couples: [
    string,
    [Recipient, Recipient],
    AlreadyFiled,
    [number[], number[]],
  ][] = [
    [
      'the lower earner',
      [person(2400, 1955, 2), person(800, 1956, 10)],
      [month(2023, 6), null],
      [
        [71, 72, 80, 95],
        [69, 70, 80, 95],
      ],
    ],
    [
      'the higher earner',
      [person(700, 1958, 4), person(2600, 1956, 9)],
      [null, null],
      [
        [68, 69, 80, 95],
        [70, 71, 80, 95],
      ],
    ],
    [
      'the higher earner, who can move to a survivor benefit that year',
      [person(2400, 1956, 11), person(2390, 1952, 2)],
      [null, month(2022, 2)],
      [
        [70, 71, 80, 95],
        [74, 75, 80, 95],
      ],
    ],
    [
      'the higher earner, widowed between turning 70 and January',
      [person(2400, 1956, 11), person(2390, 1952, 5)],
      [null, month(2022, 5)],
      [
        [70, 71, 80, 95],
        [74, 75, 80, 95],
      ],
    ],
    [
      'the lower earner, widowed after turning 70',
      [person(2400, 1955, 2), person(1100, 1956, 5)],
      [month(2023, 6), null],
      [
        [71, 72, 80, 95],
        [69, 70, 80, 95],
      ],
    ],
    [
      'both',
      [person(1100, 1956, 12), person(2600, 1956, 8)],
      [null, null],
      [
        [69, 70, 80, 95],
        [70, 71, 80, 95],
      ],
    ],
    [
      'someone without a benefit of their own',
      [person(2600, 1956, 10), person(0, 1956, 8)],
      [null, null],
      [
        [69, 70, 80, 95],
        [70, 71, 80, 95],
      ],
    ],
  ];

  describe.each(couples)('%s', (_name, recipients, alreadyFiled, ages) => {
    it.each([0, 0.025])(
      'match the reference over every age of death at a rate of %s',
      (rate) => {
        const args = [
          recipients,
          now,
          rate,
          [deaths(ages[0]), deaths(ages[1])] as [
            DeathProbability[],
            DeathProbability[],
          ],
          alreadyFiled,
        ] as const;
        const key = (filing: MonthDuration[]) =>
          filing.map((a) => a.asMonths()).join('/');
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
      const dates = [month(2026, 9), month(2026, 11), month(2040, 5)];
      for (const first of dates) {
        for (const second of dates) {
          const args = [
            recipients,
            [first, second] as [MonthDate, MonthDate],
            now,
            0.025,
            alreadyFiled,
          ] as const;
          expect(optimalStrategyCoupleFast(...args)[2]).toBeCloseTo(
            optimalStrategyCouple(...args)[2],
            0
          );
        }
      }
    });
  });

  it('match the reference for a widow(er)', () => {
    const survivor = person(2400, 1956, 9);
    const lateSpouse = {
      recipient: person(1500, 1950, 4),
      deathDate: month(2025, 6),
      claim: { kind: 'none' },
    } as const;
    for (const rate of [0, 0.025]) {
      const context = createWidowedContext(survivor, lateSpouse, now, rate, {
        survivor: null,
        own: null,
      });
      const { survivorRange, ownRange } = context;
      for (
        let own = ownRange.earliest.asMonths();
        own <= ownRange.latest.asMonths();
        own++
      ) {
        for (const start of [survivorRange.earliest, survivorRange.latest]) {
          for (const death of [
            month(2026, 8),
            month(2026, 10),
            month(2040, 5),
          ]) {
            const strategy = {
              survivorStart: start,
              ownStart: new MonthDuration(own),
            };
            expect(widowedNPVCents(context, strategy, death)).toBeCloseTo(
              strategySumCentsWidowed(
                survivor,
                lateSpouse,
                death,
                now,
                rate,
                strategy
              ),
              0
            );
          }
        }
      }
    }
  });
});
