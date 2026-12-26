/**
 * Modelled deaths that are already in the past.
 *
 * The life tables give no death before the current month, but the optimizers
 * take any distribution. These start with the age a person reaches this
 * calendar year, with each death six months after the birthday. Late in the
 * year, that first month has already passed for anyone with an early birthday.
 * Such a death pays nothing from now on.
 *
 * It matters only when spousal or survivor benefits can also start in the
 * past, which takes someone who has filed or who can backdate a filing.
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

const THIS_YEAR = 2026;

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

/**
 * Equal chances of death at every tenth age, from the age reached this year.
 * The exact version is slow, so this leaves out the ages between.
 */
function deaths(r: Recipient): DeathProbability[] {
  const from = THIS_YEAR - r.birthdate.layBirthYear();
  const ages = Array.from({ length: 6 }, (_, i) => from + 10 * i);
  return ages.map((age) => ({ age, probability: 1 / ages.length }));
}

/** The month Alex's benefits started, and the month Chris's did. */
type Couple = [string, [Recipient, Recipient], AlreadyFiled];

const COUPLES: Couple[] = [
  [
    'the lower earner has filed',
    [person(2400, 1962, 1), person(800, 1962, 3)],
    [null, month(2025, 4)],
  ],
  [
    'the higher earner has filed and the lower earner can backdate',
    [person(2400, 1958, 6), person(800, 1959, 1)],
    [month(2025, 4), null],
  ],
  [
    'both can backdate',
    [person(2400, 1957, 6), person(800, 1957, 2)],
    [null, null],
  ],
  [
    'both have filed and the lower earner has no benefit of their own',
    [person(2400, 1957, 2), person(0, 1957, 1)],
    [month(2024, 4), month(2024, 4)],
  ],
];

const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);

describe('deaths modelled earlier this year', () => {
  describe.each(COUPLES)('when %s', (_name, recipients, alreadyFiled) => {
    it.each([0, 0.025])('add nothing at a rate of %s', (rate) => {
      for (const calendarMonth of MONTHS) {
        const now = month(THIS_YEAR, calendarMonth);
        const args = [
          recipients,
          now,
          rate,
          [deaths(recipients[0]), deaths(recipients[1])],
          alreadyFiled,
        ] as Parameters<typeof expectedNPVCouple>;
        const exact = expectedNPVCouple(...args);
        const fast = expectedNPVCoupleOptimized(...args);

        const byAges = new Map(
          fast.map((r) => [
            r.filingAges.map((a) => a.asMonths()).join('/'),
            r.expectedNPVCents,
          ])
        );
        expect(byAges.size).toBe(exact.length);
        for (const { filingAges, expectedNPVCents } of exact) {
          const key = filingAges.map((a) => a.asMonths()).join('/');
          expect(byAges.get(key), `${now} filing at ${key}`).toBeCloseTo(
            expectedNPVCents,
            0
          );
        }
      }
    });
  });

  it('leave a couple past 69 with a recommendation in December', () => {
    const alex = person(2400, 1957, 6);
    const chris = person(800, 1957, 2);
    const [best] = expectedNPVCoupleOptimized(
      [alex, chris],
      month(THIS_YEAR, 12),
      0.025,
      [deaths(alex), deaths(chris)]
    );
    expect(best.expectedNPVCents).toBeGreaterThan(0);
  });
});
