/**
 * Figures that guides type by hand in prose, tables and alt text, checked
 * against the benefit rules in #lib. A failure means a rule or a guide's
 * example changed: recompute the figure and re-read the prose around it.
 */

import { type Component, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  benefitAtAge,
  benefitOnDate,
  reducedSurvivorBenefit,
  spousalBenefitOnDate,
} from '#lib/benefit-calculator.ts';
import { Birthdate } from '#lib/birthday.ts';
import {
  FULL_RETIREMENT_AGE,
  MAX_WAGE_INDEX_YEAR,
  MAX_YEAR,
  WAGE_INDICES,
} from '#lib/constants.ts';
import { maximumBenefitAtFraInYear } from '#lib/max-earner.ts';
import { Money } from '#lib/money.ts';
import { MonthDate, MonthDuration } from '#lib/month-time.ts';
import { Recipient } from '#lib/recipient.ts';

vi.mock('posthog-js', () => ({ default: { capture: vi.fn() } }));

vi.mock('$app/state', () => ({
  page: { url: new URL('https://ssa.tools/guides/pia') },
}));

const pages = import.meta.glob<{ default: Component }>(
  '../../routes/guides/*/+page.svelte'
);

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
});

async function renderGuide(slug: string): Promise<HTMLElement> {
  const { default: Page } =
    await pages[`../../routes/guides/${slug}/+page.svelte`]();
  const target = document.createElement('div');
  document.body.appendChild(target);
  const component = mount(Page, { target });
  cleanups.push(() => {
    unmount(component);
    target.remove();
    document.head.replaceChildren();
  });
  return target;
}

function text(element: Element | null | undefined): string {
  return (element?.textContent ?? '').replace(/\s+/g, ' ').trim();
}

/** The cells of every body row in the guide's tables. */
function tableRows(guide: HTMLElement): string[][] {
  return [...guide.querySelectorAll('tbody tr')].map((row) =>
    [...row.querySelectorAll('td')].map(text)
  );
}

function person(
  birthYear: number,
  month: number,
  pia: number,
  day = 15
): Recipient {
  const recipient = new Recipient();
  recipient.birthdate = Birthdate.FromYMD(birthYear, month - 1, day);
  recipient.setPia(Money.from(pia));
  return recipient;
}

const age = (years: number, months = 0) =>
  MonthDuration.initFromYearsMonths({ years, months });
const monthOf = (years: number, month: number) =>
  MonthDate.initFromYearsMonths({ years, months: month - 1 });

/** Share of the full survivor benefit when claimed at `years`, in percent. */
function survivorPercent(years: number): string {
  // A large base keeps rounding to the dollar out of the first decimal.
  const base = 1_000_000;
  const survivor = person(1962, 6, 0);
  const benefit = reducedSurvivorBenefit(
    survivor,
    { base: Money.from(base), limit: null },
    survivor.birthdate.dateAtSsaAge(age(years))
  );
  return `${Number(((benefit.value() / base) * 100).toFixed(1))}%`;
}

/** Share of the worker's PIA paid as a spousal benefit claimed at `years`. */
function spousalPercent(birthYear: number, years: number): string {
  const pia = 100_000;
  const worker = person(birthYear - 10, 6, pia);
  // Only people born on the 1st or 2nd can file at exactly 62.
  const spouse = person(birthYear, 6, 0, 2);
  const filing = spouse.birthdate.dateAtSsaAge(age(years));
  const benefit = spousalBenefitOnDate(
    spouse,
    worker,
    worker.birthdate.dateAtSsaAge(age(67)),
    filing,
    filing
  );
  return ((benefit.value() / pia) * 100).toFixed(1);
}

describe('survivor-benefits', () => {
  it('lists the share of the full benefit at each claiming age', async () => {
    const rows = tableRows(await renderGuide('survivor-benefits'));
    for (const years of [60, 61, 62, 63, 64, 65, 66]) {
      expect(rows).toContainEqual([String(years), survivorPercent(years)]);
    }
  });
});

describe('retroactive-survivor-benefits', () => {
  it("gives Dana's survivor benefit at 64", async () => {
    // The example puts Dana 36 months short of a survivor age of 67.
    const dana = person(1962, 8, 0);
    const benefit = reducedSurvivorBenefit(
      dana,
      { base: Money.from(2400), limit: null },
      dana.birthdate.dateAtSsaAge(age(64))
    ).wholeDollars();
    expect(benefit).toBe('$2,106');
    const guide = text(await renderGuide('retroactive-survivor-benefits'));
    expect(guide).toContain(`reduced by about 12.2% to ${benefit}`);
    expect(guide).toContain(`Her age-64 benefit of ${benefit}`);
    expect(guide).not.toContain('$2,107');
  });
});

describe('delayed-retirement-credits', () => {
  it("gives James's benefit when he files and after the next January", async () => {
    const james = person(1960, 1, 2000);
    const filing = james.birthdate.dateAtSsaAge(age(69, 6));
    expect(filing.toString()).toBe(monthOf(2029, 7).toString());
    const guide = text(await renderGuide('delayed-retirement-credits'));
    const atFiling = benefitOnDate(james, filing, filing).wholeDollars();
    const nextJanuary = benefitOnDate(
      james,
      filing,
      monthOf(2030, 1)
    ).wholeDollars();
    expect([atFiling, nextJanuary]).toEqual(['$2,320', '$2,400']);
    expect(guide).toContain(`${atFiling}/month from July 2029`);
    expect(guide).toContain(`${nextJanuary}/month from January 2030`);
  });

  it('does not say a delay raises the spousal benefit', async () => {
    const guide = await renderGuide('delayed-retirement-credits');
    const structuredData = text(document.head);
    for (const content of [text(guide), structuredData]) {
      expect(content).not.toContain('does increase your spousal benefit');
    }
    expect(structuredData).toContain(
      "Your spouse's credits do not increase it either"
    );
  });
});

describe('spousal-benefit-filing-date', () => {
  it("gives Chris's spousal benefit at 62 and 1 month", async () => {
    const alex = person(1965, 9, 1000);
    const chris = person(1965, 9, 0);
    const filing = chris.birthdate.dateAtSsaAge(age(62, 1));
    const spousal = spousalBenefitOnDate(chris, alex, filing, filing, filing);
    expect(spousal.wholeDollars()).toBe('$327');
    const guide = await renderGuide('spousal-benefit-filing-date');
    const alt = [...guide.querySelectorAll('img')]
      .map((image) => image.alt)
      .find((description) => description.includes('62 and 1 month'));
    expect(alt).toContain("Chris's benefit is $327 / mo");
  });
});

describe('nra', () => {
  it('states the gap between the two full retirement ages', async () => {
    const gaps = Array.from({ length: 60 }, (_, i) => 1920 + i).map((year) => {
      const born = person(year, 6, 0);
      return {
        year,
        months:
          born.normalRetirementAge().asMonths() -
          born.survivorNormalRetirementAge().asMonths(),
      };
    });
    expect(Math.max(...gaps.map((gap) => gap.months))).toBe(4);
    expect(Math.min(...gaps.map((gap) => gap.months))).toBe(0);
    expect(gaps.filter((gap) => gap.months > 0).at(-1)?.year).toBe(1961);
    const guide = text(await renderGuide('nra'));
    expect(guide).toContain('up to 4 months earlier');
    expect(guide).toContain('born in 1962 or later');
  });

  it('gives the delayed credits of people born before 1938', async () => {
    const rate = (birthYear: number) =>
      person(birthYear, 6, 1000).delayedRetirementIncrease() * 100;
    const rows = tableRows(await renderGuide('nra'));
    expect(FULL_RETIREMENT_AGE[0].maxYear).toBeLessThan(1936);
    expect(rows).toContainEqual([
      '1936 or earlier',
      '65',
      `${rate(FULL_RETIREMENT_AGE[0].maxYear)}% to ${rate(1936)}%`,
    ]);
    expect(rows).toContainEqual(['1937', '65', `${rate(1937)}%`]);
  });

  it('has a canonical link', async () => {
    await renderGuide('nra');
    expect(
      document.head.querySelector('link[rel="canonical"]')?.getAttribute('href')
    ).toBe('https://ssa.tools/guides/nra');
  });
});

describe('wep', () => {
  it('has a canonical link', async () => {
    await renderGuide('wep');
    expect(
      document.head.querySelector('link[rel="canonical"]')?.getAttribute('href')
    ).toBe('https://ssa.tools/guides/wep');
  });
});

describe('maximum', () => {
  it("shows SSA's maximum at full retirement age for past years", async () => {
    const rows = tableRows(await renderGuide('maximum'));
    for (const year of [MAX_YEAR - 6, MAX_YEAR - 4, MAX_YEAR - 2]) {
      const row = rows.find((cells) => cells[0] === String(year));
      expect(row?.[2]).toBe(maximumBenefitAtFraInYear(year).wholeDollars());
    }
  });

  it('gives the delayed credit of the worker turning 70', async () => {
    const guide = text(await renderGuide('maximum'));
    const worker = person(MAX_YEAR - 70, 6, 10_000);
    const atSeventy = benefitAtAge(worker, age(70)).value() / 10_000;
    const percent = Number(((atSeventy - 1) * 100).toFixed(1));
    expect(guide).toContain(`increasing your benefit by ${percent}%`);
  });
});

describe('inflation', () => {
  it('shows the worker at 60 in the indexing year', async () => {
    const rows = tableRows(await renderGuide('inflation'));
    const row = rows.find((cells) => cells[0] === String(MAX_WAGE_INDEX_YEAR));
    expect(row?.[1]).toBe('60');
  });
});

describe('covid-awi-drop', () => {
  it('says how the wage index actually moved in 2020', async () => {
    const rise = WAGE_INDICES[2020].div$(WAGE_INDICES[2019]) - 1;
    expect(rise).toBeGreaterThan(0);
    const guide = text(await renderGuide('covid-awi-drop'));
    expect(guide).toContain(`rose ${(rise * 100).toFixed(1)}%`);
  });
});

describe('divorced-spouse', () => {
  it("lists the share of the ex-spouse's PIA at each claiming age", async () => {
    const guide = await renderGuide('divorced-spouse');
    const heading = [...guide.querySelectorAll('th')].map(text);
    expect(heading).toContain("Percentage of Your Ex-Spouse's PIA");
    const rows = tableRows(guide);
    for (const years of [62, 63, 64, 65, 66]) {
      // Born 1960 or later (full retirement age 67) and 1954 (66).
      const low = Number(spousalPercent(1960, years));
      const high = Number(spousalPercent(1954, years));
      expect(rows).toContainEqual([String(years), `${low}% - ${high}%*`]);
    }
  });
});
