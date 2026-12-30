/**
 * The recommended filing ages for a couple where one spouse has a $0 PIA.
 *
 * That spouse only has a spousal benefit to claim, and it cannot start before
 * the earner files. Every earlier filing age of theirs is worth exactly the
 * same, so the recommendation must name the month the benefit really starts
 * instead of the first of the tied ages. Reported on the Bogleheads forum:
 * the spouse was told to file at 62 and 1 month, years before the earner.
 */

import { describe, expect, it } from 'vitest';
import { Birthdate } from '#lib/birthday.ts';
import type { DeathProbability } from '#lib/life-tables.ts';
import { Money } from '#lib/money.ts';
import { MonthDate } from '#lib/month-time.ts';
import { Recipient } from '#lib/recipient.ts';
import type { AlreadyFiled } from '#lib/strategy/calculations/already-filed.ts';
import {
  expectedNPVCouple,
  expectedNPVCoupleOptimized,
} from '#lib/strategy/calculations/expected-npv.ts';

const NOW = MonthDate.initFromYearsMonths({ years: 2027, months: 0 });
const RATE = 0.025;

function person(pia: number, birthYear: number): Recipient {
  const recipient = new Recipient();
  recipient.birthdate = Birthdate.FromYMD(birthYear, 5, 15);
  recipient.setPia(Money.from(pia));
  return recipient;
}

/** Deaths spread over 70 to 95, so waiting is worth something. */
const DEATHS: DeathProbability[] = [70, 75, 80, 85, 90, 95].map((age) => ({
  age,
  probability: 1 / 6,
}));

interface Recommendation {
  readonly earnerMonth: number;
  readonly spouseMonth: number;
  readonly spouseAgeMonths: number;
  readonly cents: number;
}

interface RecommendOptions {
  readonly spouseFiledAt?: MonthDate | null;
  readonly earnerDeaths?: DeathProbability[];
  readonly spouseDeaths?: DeathProbability[];
}

function recommend(
  earner: Recipient,
  spouse: Recipient,
  spouseFirst: boolean,
  {
    spouseFiledAt = null,
    earnerDeaths = DEATHS,
    spouseDeaths = DEATHS,
  }: RecommendOptions = {}
): Recommendation {
  const couple: [Recipient, Recipient] = spouseFirst
    ? [spouse, earner]
    : [earner, spouse];
  const filed: AlreadyFiled = spouseFirst
    ? [spouseFiledAt, null]
    : [null, spouseFiledAt];
  const [best] = expectedNPVCoupleOptimized(
    couple,
    NOW,
    RATE,
    spouseFirst ? [spouseDeaths, earnerDeaths] : [earnerDeaths, spouseDeaths],
    filed
  );
  const earnerAge = best.filingAges[spouseFirst ? 1 : 0];
  const spouseAge = best.filingAges[spouseFirst ? 0 : 1];
  return {
    earnerMonth: earner.birthdate.dateAtSsaAge(earnerAge).monthsSinceEpoch(),
    spouseMonth: spouse.birthdate.dateAtSsaAge(spouseAge).monthsSinceEpoch(),
    spouseAgeMonths: spouseAge.asMonths(),
    cents: best.expectedNPVCents,
  };
}

describe.each([
  { order: 'earner first', spouseFirst: false },
  { order: 'spouse first', spouseFirst: true },
])('recommendation for a zero-PIA spouse, $order', ({ spouseFirst }) => {
  it('has the spouse file with the earner, not at 62', () => {
    const best = recommend(person(2500, 1964), person(0, 1966), spouseFirst);
    const earliest = person(0, 1966).birthdate.earliestFilingMonth();

    expect(best.spouseMonth).toBe(best.earnerMonth);
    expect(best.spouseAgeMonths).toBeGreaterThan(earliest.asMonths());
  });

  it('names the real month for a spouse past 70 when the earner files', () => {
    // The spouse is 65 now, so still has a choice, but is 74 when the earner
    // turns 70. A date at the spouse's own 70 would be before the earner's.
    // A long-lived earner with a short-lived spouse does best to wait for 70.
    const best = recommend(person(2500, 1965), person(0, 1961), spouseFirst, {
      earnerDeaths: [{ age: 100, probability: 1 }],
      spouseDeaths: [{ age: 76, probability: 1 }],
    });

    expect(best.spouseAgeMonths).toBeGreaterThan(70 * 12);
    expect(best.spouseMonth).toBe(best.earnerMonth);
  });

  it('leaves a spouse with a one-dollar PIA free to file before the earner', () => {
    const best = recommend(person(2500, 1964), person(1, 1966), spouseFirst);

    expect(best.spouseMonth).toBeLessThan(best.earnerMonth);
  });

  it('keeps the month the spouse says they filed in', () => {
    const filedAt = MonthDate.initFromYearsMonths({ years: 2026, months: 5 });
    const best = recommend(person(2500, 1965), person(0, 1961), spouseFirst, {
      spouseFiledAt: filedAt,
    });

    expect(best.spouseMonth).toBe(filedAt.monthsSinceEpoch());
  });
});

it('no result for a zero-PIA spouse files before the earner', () => {
  const earner = person(2500, 1964);
  const spouse = person(0, 1966);
  const results = expectedNPVCoupleOptimized([earner, spouse], NOW, RATE, [
    DEATHS,
    DEATHS,
  ]);
  const early = results.filter(({ filingAges: [earnerAge, spouseAge] }) =>
    spouse.birthdate
      .dateAtSsaAge(spouseAge)
      .lessThan(earner.birthdate.dateAtSsaAge(earnerAge))
  );
  expect(early).toEqual([]);
});

it.each([
  { spouseFirst: false, filed: false },
  { spouseFirst: false, filed: true },
  { spouseFirst: true, filed: false },
  { spouseFirst: true, filed: true },
])('matches the exact calculation: %o', ({ spouseFirst, filed }) => {
  // One death age each keeps the exact, slow version affordable.
  const deaths: DeathProbability[] = [{ age: 85, probability: 1 }];
  const filedAt = filed
    ? MonthDate.initFromYearsMonths({ years: 2026, months: 5 })
    : null;
  const earner = person(2500, 1965);
  const spouse = person(0, 1961);
  const couple: [Recipient, Recipient] = spouseFirst
    ? [spouse, earner]
    : [earner, spouse];
  const alreadyFiled: AlreadyFiled = spouseFirst
    ? [filedAt, null]
    : [null, filedAt];
  const [[fast], [exact]] = [expectedNPVCoupleOptimized, expectedNPVCouple].map(
    (calculate) => calculate(couple, NOW, RATE, [deaths, deaths], alreadyFiled)
  );
  expect(fast.filingAges.map((age) => age.asMonths())).toEqual(
    exact.filingAges.map((age) => age.asMonths())
  );
  expect(fast.expectedNPVCents).toBeCloseTo(exact.expectedNPVCents, 0);
});
