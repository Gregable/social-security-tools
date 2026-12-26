import { afterEach, describe, expect, it, vi } from 'vitest';

import { Birthdate } from '#lib/birthday.ts';
import {
  anyChoiceLeft,
  anyFilingChoice,
  buildStrategyUrl,
  currentMonthDate,
  DEFAULT_DISCOUNT_RATE,
  DEFAULT_DISCOUNT_RATE_ASSUMPTION,
  formatDiscountRatePercent,
  loadDeathDistributions,
  loadDiscountRateAssumption,
  recommendedFromDistributions,
} from '#lib/components/recommended-filing-card.ts';
import type { DeathProbability } from '#lib/life-tables.ts';
import { Money } from '#lib/money.ts';
import { MonthDate } from '#lib/month-time.ts';
import { Recipient } from '#lib/recipient.ts';
import {
  expectedNPVCoupleOptimized,
  expectedNPVSingle,
} from '#lib/strategy/calculations/expected-npv.ts';

vi.mock('#lib/life-tables.ts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('#lib/life-tables.ts')>();
  return { ...actual, getDeathProbabilityDistribution: vi.fn() };
});

vi.mock('#lib/strategy/data/index.ts', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('#lib/strategy/data/index.ts')>();
  return { ...actual, fetchRecommendedDiscountRate: vi.fn() };
});

import { getDeathProbabilityDistribution } from '#lib/life-tables.ts';
import { fetchRecommendedDiscountRate } from '#lib/strategy/data/index.ts';

// Filing window is fixed at 62-70 when "now" is before the birthdate, matching
// the existing expected-npv tests (FAR_PAST removes the "filing in the past"
// truncation so results are deterministic).
const FAR_PAST = MonthDate.initFromYearsMonths({ years: 200, months: 0 });

function makeRecipient(
  piaDollars: number,
  birthYear: number,
  opts: { name?: string; gender?: 'male' | 'female' | 'blended' } = {}
): Recipient {
  const r = new Recipient();
  r.birthdate = Birthdate.FromYMD(birthYear, 3, 15);
  r.setPia(Money.from(piaDollars));
  if (opts.name) r.name = opts.name;
  if (opts.gender) r.gender = opts.gender;
  return r;
}

describe('DEFAULT_DISCOUNT_RATE', () => {
  it('is 2.5%', () => {
    expect(DEFAULT_DISCOUNT_RATE).toBe(0.025);
  });
});

describe('currentMonthDate', () => {
  it('maps a JS Date to a MonthDate (month is 0-based)', () => {
    const md = currentMonthDate(new Date(2025, 0, 15));
    expect(md.year()).toBe(2025);
    expect(md.monthName()).toBe('Jan');
  });

  it('maps December correctly (month index 11)', () => {
    const md = currentMonthDate(new Date(2025, 11, 1));
    expect(md.year()).toBe(2025);
    expect(md.monthName()).toBe('Dec');
  });
});

describe('loadDiscountRateAssumption', () => {
  afterEach(() => vi.clearAllMocks());

  it('uses the fetched 20-year Treasury rate when the fetch succeeds', async () => {
    vi.mocked(fetchRecommendedDiscountRate).mockResolvedValue({
      date: '2026-09-10',
      rate: 0.031,
      success: true,
    });

    const got = await loadDiscountRateAssumption();

    expect(got).toEqual({ rate: 0.031, source: 'treasury' });
  });

  it('rounds to two decimal places of a percent, as the optimizer does', async () => {
    vi.mocked(fetchRecommendedDiscountRate).mockResolvedValue({
      date: '2026-09-10',
      rate: 0.031249,
      success: true,
    });

    const got = await loadDiscountRateAssumption();

    // Written as the strategy page computes it (rounded percent / 100) so the
    // two surfaces are asserted to use the bit-identical number.
    expect(got).toEqual({ rate: 3.12 / 100, source: 'treasury' });
  });

  it.each([-0.0075, 0.51, Number.NaN])(
    'falls back to the default when the fetched rate (%s) is outside the optimizer range',
    async (rate) => {
      vi.mocked(fetchRecommendedDiscountRate).mockResolvedValue({
        date: '2026-09-10',
        rate,
        success: true,
      });

      const got = await loadDiscountRateAssumption();

      expect(got).toEqual(DEFAULT_DISCOUNT_RATE_ASSUMPTION);
    }
  );

  it('falls back to the default rate when every source fails', async () => {
    vi.mocked(fetchRecommendedDiscountRate).mockResolvedValue({
      date: '2026-09-10',
      rate: 0.025,
      success: false,
      error: 'network down',
    });

    const got = await loadDiscountRateAssumption();

    expect(got).toEqual({ rate: DEFAULT_DISCOUNT_RATE, source: 'default' });
  });

  it('falls back to the default rate when the fetch throws', async () => {
    vi.mocked(fetchRecommendedDiscountRate).mockRejectedValue(
      new Error('boom')
    );

    const got = await loadDiscountRateAssumption();

    expect(got).toEqual({ rate: DEFAULT_DISCOUNT_RATE, source: 'default' });
  });
});

describe('formatDiscountRatePercent', () => {
  it.each([
    [0.025, '2.5%'],
    [0.0312, '3.12%'],
    [0.03, '3%'],
    [0, '0%'],
    [0.031249, '3.12%'],
  ])('formats %s as %s', (rate, expected) => {
    expect(formatDiscountRatePercent(rate)).toBe(expected);
  });
});

describe('loadDeathDistributions', () => {
  const now = MonthDate.initFromYearsMonths({ years: 2025, months: 0 });

  afterEach(() => vi.clearAllMocks());

  it('single: loads only the recipient, dist2 is null', async () => {
    const r = makeRecipient(1500, 1960);
    const marker = [{ age: 80, probability: 1 }];
    vi.mocked(getDeathProbabilityDistribution).mockResolvedValue(marker);

    const { dist1, dist2 } = await loadDeathDistributions(r, null, now);

    expect(dist1).toBe(marker);
    expect(dist2).toBeNull();
    expect(getDeathProbabilityDistribution).toHaveBeenCalledTimes(1);
    expect(getDeathProbabilityDistribution).toHaveBeenCalledWith(r, now);
  });

  it('couple: loads both recipient and spouse', async () => {
    const r1 = makeRecipient(2000, 1960);
    const r2 = makeRecipient(800, 1962);
    const m1 = [{ age: 80, probability: 1 }];
    const m2 = [{ age: 82, probability: 1 }];
    vi.mocked(getDeathProbabilityDistribution).mockImplementation(
      async (rec) => (rec === r1 ? m1 : m2)
    );

    const { dist1, dist2 } = await loadDeathDistributions(r1, r2, now);

    expect(dist1).toBe(m1);
    expect(dist2).toBe(m2);
    expect(getDeathProbabilityDistribution).toHaveBeenCalledTimes(2);
  });
});

describe('recommendedFromDistributions', () => {
  it('single: returns the top expectedNPVSingle result', () => {
    const r = makeRecipient(1500, 1960);
    const dist: DeathProbability[] = [
      { age: 80, probability: 0.5 },
      { age: 90, probability: 0.5 },
    ];

    const got = recommendedFromDistributions(r, null, dist, null, FAR_PAST, 0);
    const expected = expectedNPVSingle(r, FAR_PAST, 0, dist)[0];

    expect(got).not.toBeNull();
    expect(got!.isSingle).toBe(true);
    expect(got!.single!.filingAge.asMonths()).toBe(
      expected.filingAge.asMonths()
    );
    expect(got!.single!.expectedNPVCents).toBe(expected.expectedNPVCents);
  });

  it('couple: returns the top expectedNPVCoupleOptimized result', () => {
    const r1 = makeRecipient(2000, 1960);
    const r2 = makeRecipient(800, 1962);
    const dist1: DeathProbability[] = [
      { age: 80, probability: 0.5 },
      { age: 90, probability: 0.5 },
    ];
    const dist2: DeathProbability[] = [
      { age: 82, probability: 0.5 },
      { age: 92, probability: 0.5 },
    ];

    const got = recommendedFromDistributions(r1, r2, dist1, dist2, FAR_PAST, 0);
    const expected = expectedNPVCoupleOptimized([r1, r2], FAR_PAST, 0, [
      dist1,
      dist2,
    ])[0];

    expect(got).not.toBeNull();
    expect(got!.isSingle).toBe(false);
    expect(got!.couple!.filingAges[0].asMonths()).toBe(
      expected.filingAges[0].asMonths()
    );
    expect(got!.couple!.filingAges[1].asMonths()).toBe(
      expected.filingAges[1].asMonths()
    );
    expect(got!.couple!.expectedNPVCents).toBe(expected.expectedNPVCents);
  });

  it('couple with missing spouse distribution returns null', () => {
    const r1 = makeRecipient(2000, 1960);
    const r2 = makeRecipient(800, 1962);
    const dist1: DeathProbability[] = [{ age: 85, probability: 1.0 }];

    const got = recommendedFromDistributions(r1, r2, dist1, null, FAR_PAST, 0);
    expect(got).toBeNull();
  });

  it('single: returns null when the distribution is empty', () => {
    const r = makeRecipient(1500, 1960);
    const got = recommendedFromDistributions(r, null, [], null, FAR_PAST, 0);
    expect(got).toBeNull();
  });

  it('passes the discount rate through: a higher rate lowers the NPV', () => {
    const r = makeRecipient(1500, 1960);
    const dist: DeathProbability[] = [
      { age: 80, probability: 0.5 },
      { age: 90, probability: 0.5 },
    ];

    const low = recommendedFromDistributions(
      r,
      null,
      dist,
      null,
      FAR_PAST,
      0.01
    );
    const high = recommendedFromDistributions(
      r,
      null,
      dist,
      null,
      FAR_PAST,
      0.06
    );

    expect(high!.single!.expectedNPVCents).toBeLessThan(
      low!.single!.expectedNPVCents
    );
  });

  it('defaults the discount rate to DEFAULT_DISCOUNT_RATE when omitted', () => {
    const r = makeRecipient(1500, 1960);
    const dist: DeathProbability[] = [
      { age: 80, probability: 0.5 },
      { age: 90, probability: 0.5 },
    ];

    const withDefault = recommendedFromDistributions(
      r,
      null,
      dist,
      null,
      FAR_PAST
    );
    const withExplicit = recommendedFromDistributions(
      r,
      null,
      dist,
      null,
      FAR_PAST,
      DEFAULT_DISCOUNT_RATE
    );

    expect(withDefault).not.toBeNull();
    expect(withDefault!.single!.expectedNPVCents).toBe(
      withExplicit!.single!.expectedNPVCents
    );
  });
});

describe('buildStrategyUrl', () => {
  it('single: omits default name and blended gender', () => {
    const r = makeRecipient(2000, 1960, { name: 'Self', gender: 'blended' });
    expect(buildStrategyUrl(r, null)).toBe(
      '/strategy#pia1=2000&dob1=1960-04-15'
    );
  });

  it('couple: includes names and non-blended genders, pre-filled', () => {
    const r1 = makeRecipient(2000, 1960, { name: 'Alex', gender: 'male' });
    const r2 = makeRecipient(800, 1962, { name: 'Chris', gender: 'female' });
    expect(buildStrategyUrl(r1, r2)).toBe(
      '/strategy#pia1=2000&dob1=1960-04-15&name1=Alex&gender1=male' +
        '&pia2=800&dob2=1962-04-15&name2=Chris&gender2=female'
    );
  });

  it('couple: strips default "Spouse" name and blended gender', () => {
    const r1 = makeRecipient(2000, 1960, { name: 'Self', gender: 'blended' });
    const r2 = makeRecipient(800, 1962, { name: 'Spouse', gender: 'blended' });
    expect(buildStrategyUrl(r1, r2)).toBe(
      '/strategy#pia1=2000&dob1=1960-04-15&pia2=800&dob2=1962-04-15'
    );
  });
});

describe('anyFilingChoice', () => {
  it('ignores the second slot for a single person, which filingChoices always fills with true', () => {
    expect(anyFilingChoice(true, [false, true])).toBe(false);
    expect(anyFilingChoice(true, [true, false])).toBe(true);
  });

  it('is true for a couple while either has a filing age to choose', () => {
    expect(anyFilingChoice(false, [false, false])).toBe(false);
    expect(anyFilingChoice(false, [true, false])).toBe(true);
    expect(anyFilingChoice(false, [false, true])).toBe(true);
  });
});

describe('anyChoiceLeft', () => {
  it('uses anyFilingChoice in single and couple mode', () => {
    expect(anyChoiceLeft('single', [false, true], undefined)).toBe(false);
    expect(anyChoiceLeft('couple', [false, true], undefined)).toBe(true);
    expect(anyChoiceLeft('couple', [false, false], undefined)).toBe(false);
  });

  it("follows the widowed recommendation's hasChoice in widowed mode", () => {
    expect(anyChoiceLeft('widowed', [true, true], { hasChoice: false })).toBe(
      false
    );
    expect(anyChoiceLeft('widowed', [false, false], { hasChoice: true })).toBe(
      true
    );
  });

  it('hides nothing in widowed mode before there is a result', () => {
    expect(anyChoiceLeft('widowed', [false, false], undefined)).toBe(true);
  });
});
