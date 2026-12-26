import { describe, expect, it, vi } from 'vitest';

import {
  buildCalculatorAiExport,
  buildCoupleCalculatorAiExport,
  renderTable,
  wrapText,
} from '#lib/ai-export.ts';
import {
  benefitAtAge,
  eligibleForSpousalBenefit,
} from '#lib/benefit-calculator.ts';
import { Birthdate } from '#lib/birthday.ts';
import { CURRENT_YEAR, MAX_COLA_YEAR } from '#lib/constants.ts';
import { EarningRecord } from '#lib/earning-record.ts';
import { Money } from '#lib/money.ts';
import { MonthDuration } from '#lib/month-time.ts';
import { Recipient } from '#lib/recipient.ts';

/**
 * Tests for the "Copy for AI assistant" markdown export (issue #553). The
 * builders turn a calculator Recipient (or couple) into a self-contained
 * markdown derivation a user can paste into an LLM chat.
 *
 * Where possible, expectations are derived from the same domain APIs the
 * builder uses, so the tests survive the annual SSA constants update rather
 * than pinning hardcoded dollar amounts. One PIA-only literal ($2,000) anchors
 * the suite to a known ground truth.
 */

function earningsRecord(year: number, amount: number): EarningRecord {
  return new EarningRecord({
    year,
    taxedEarnings: Money.from(amount),
    taxedMedicareEarnings: Money.from(amount),
  });
}

/** A 35-year $60k earner: eligible, non-zero PIA. Named, male. */
function eligibleRecipient(name = 'Alex'): Recipient {
  const r = new Recipient();
  r.name = name;
  r.gender = 'male';
  r.birthdate = Birthdate.FromYMD(1965, 8, 21); // Sep 21, 1965
  const records: EarningRecord[] = [];
  for (let year = 1990; year <= 2024; year++) {
    records.push(earningsRecord(year, 60000));
  }
  r.earningsRecords = records;
  return r;
}

/**
 * A low earner (12 years of $14k): eligible for their own benefit, but their
 * PIA stays well under half the higher earner's PIA, so they qualify for a
 * spousal top-up.
 */
function lowerEarner(name = 'Jordan'): Recipient {
  const r = new Recipient();
  r.name = name;
  r.birthdate = Birthdate.FromYMD(1966, 2, 10);
  const records: EarningRecord[] = [];
  for (let year = 2005; year <= 2016; year++) {
    records.push(earningsRecord(year, 14000));
  }
  r.earningsRecords = records;
  return r;
}

function piaOnlyRecipient(): Recipient {
  const r = new Recipient();
  r.birthdate = Birthdate.FromYMD(1960, 0, 1);
  r.setPia(Money.from(2000));
  return r;
}

/** Under 40 credits: not eligible, PIA is $0. */
function ineligibleRecipient(): Recipient {
  const r = new Recipient();
  r.birthdate = Birthdate.FromYMD(1965, 8, 21);
  r.earningsRecords = [
    earningsRecord(2016, 50000),
    earningsRecord(2017, 55000),
    earningsRecord(2018, 60000),
  ];
  return r;
}

/** Under 40 earned credits now, but projected past 40 with future earnings. */
function projectedEligibleRecipient(): Recipient {
  const r = new Recipient();
  r.birthdate = Birthdate.FromYMD(1990, 0, 1);
  r.earningsRecords = [
    earningsRecord(2022, 50000),
    earningsRecord(2023, 55000),
    earningsRecord(2024, 60000),
  ];
  r.simulateFutureEarningsYears(15, Money.from(60000));
  return r;
}

/** A second high earner so that neither partner qualifies for a spousal top-up. */
function nearEqualEarner(name: string): Recipient {
  const r = new Recipient();
  r.name = name;
  r.birthdate = Birthdate.FromYMD(1966, 3, 5);
  const records: EarningRecord[] = [];
  for (let year = 1990; year <= 2024; year++) {
    records.push(earningsRecord(year, 58000));
  }
  r.earningsRecords = records;
  return r;
}

const ageOf = (years: number) =>
  MonthDuration.initFromYearsMonths({ years, months: 0 });

/** The text with its line wrapping undone, for finding whole sentences. */
const unwrap = (md: string) => md.replace(/\s+/g, ' ');

/** Returns the consecutive `| ... |` table lines that begin at `headerStart`. */
function tableLines(md: string, headerStart: string): string[] {
  const lines = md.split('\n');
  const start = lines.findIndex((l) => l.startsWith(headerStart));
  if (start < 0) return [];
  const out: string[] = [];
  for (let i = start; i < lines.length && lines[i].startsWith('|'); i++) {
    out.push(lines[i]);
  }
  return out;
}

describe('buildCalculatorAiExport (single, earnings-based)', () => {
  it('has a top-level heading and an injected generated date', () => {
    const md = buildCalculatorAiExport(eligibleRecipient(), {
      generatedDate: '2026-06-18',
    });
    expect(md).toMatch(/^# Social Security benefit summary/m);
    expect(md).toContain('2026-06-18');
  });

  it('labels the bend points with the year the worker turns 62', () => {
    // Born 1965: turns 60 (the indexing year) in 2025 and 62 in 2027.
    const md = buildCalculatorAiExport(eligibleRecipient());
    expect(md).toContain(
      'Bend points for the eligibility year (2027, indexed on the 2025 wage index)'
    );
  });

  it('names the last COLA year actually applied to the PIA it states', async () => {
    // Between SSA's October announcement and January, the newest COLA is in
    // the constants but not yet in anyone's check. The sentence must name the
    // year the stated PIA was built through, not the newest year on record,
    // so build the export in that window.
    vi.useFakeTimers();
    vi.setSystemTime(new Date(MAX_COLA_YEAR, 9, 15));
    vi.resetModules();
    try {
      const constants = await import('#lib/constants.ts');
      expect(constants.CURRENT_YEAR).toBe(MAX_COLA_YEAR);
      const { buildCalculatorAiExport: build } = await import(
        '#lib/ai-export.ts'
      );
      const { Recipient: FreshRecipient } = await import('#lib/recipient.ts');
      const { Birthdate: FreshBirthdate } = await import('#lib/birthday.ts');
      const { EarningRecord: FreshRecord } = await import(
        '#lib/earning-record.ts'
      );
      const r = new FreshRecipient();
      r.birthdate = FreshBirthdate.FromYMD(1958, 8, 21);
      r.earningsRecords = Array.from(
        { length: 35 },
        (_, k) =>
          new FreshRecord({
            year: 1990 + k,
            taxedEarnings: Money.from(60000),
            taxedMedicareEarnings: Money.from(60000),
          })
      );
      const md = build(r);
      const match = md.match(
        /COLA\) applied through (\d{4}), the\s+final PIA is (\$[\d,]+) \/ month/
      );
      expect(match).not.toBeNull();
      const [, year, stated] = match as RegExpMatchArray;
      expect(Number(year)).toBe(MAX_COLA_YEAR - 1);
      expect(stated).toBe(
        r
          .pia()
          .primaryInsuranceAmount(MAX_COLA_YEAR - 1)
          .wholeDollars()
      );
      expect(stated).not.toBe(
        r.pia().primaryInsuranceAmount(MAX_COLA_YEAR).wholeDollars()
      );
    } finally {
      vi.useRealTimers();
      vi.resetModules();
    }
  });

  it('omits the generated-on line when no date is given (no clock read)', () => {
    const md = buildCalculatorAiExport(eligibleRecipient());
    expect(md).not.toMatch(/Generated/);
  });

  it('orders the sections with AIME before PIA', () => {
    const md = buildCalculatorAiExport(eligibleRecipient());
    const idx = (h: string) => md.indexOf(h);
    expect(idx('## Eligibility')).toBeGreaterThan(-1);
    expect(idx('## Average Indexed Monthly Earnings')).toBeGreaterThan(
      idx('## Eligibility')
    );
    expect(idx('## Primary Insurance Amount')).toBeGreaterThan(
      idx('## Average Indexed Monthly Earnings')
    );
    expect(idx('## Filing age adjustments')).toBeGreaterThan(
      idx('## Primary Insurance Amount')
    );
    expect(idx('## Monthly benefit by filing age')).toBeGreaterThan(
      idx('## Filing age adjustments')
    );
  });

  it('drops the old caveats and follow-up sections', () => {
    const md = buildCalculatorAiExport(eligibleRecipient());
    expect(md).not.toMatch(/## Caveats/i);
    expect(md).not.toMatch(/follow-up/i);
  });

  it('shows eligibility with a credit table and 40-credit status', () => {
    const md = buildCalculatorAiExport(eligibleRecipient());
    expect(md).toMatch(/40 of 40 credits earned/);
    expect(md).toContain('| Year | Taxed earnings | Credits | Cumulative |');
  });

  it('flags a not-yet-eligible earner so the $0 PIA is explained', () => {
    const r = ineligibleRecipient();
    expect(r.pia().primaryInsuranceAmount().value()).toBe(0);
    const md = buildCalculatorAiExport(r);
    expect(md).toMatch(/NOT yet eligible/i);
    expect(md).toMatch(/\$0 until 40 credits/);
  });

  it('does not show the PIA formula to a not-yet-eligible earner', () => {
    // The formula would give a PIA above $0 for these earnings, so the $0
    // comes from the missing credits and not from the formula.
    const md = unwrap(buildCalculatorAiExport(ineligibleRecipient()));
    expect(md).toContain(
      'The PIA is $0. The PIA formula applies to the AIME only for someone with 40 credits.'
    );
    expect(md).not.toContain('of AIME');
    expect(md).toContain(
      'every number — eligibility, the AIME, and the early/delayed-filing adjustments — under'
    );
  });

  it('notes projected eligibility with future earnings', () => {
    const r = projectedEligibleRecipient();
    // Self-verify the fixture sits in the middle branch.
    expect(r.earnedCredits()).toBeLessThan(40);
    expect(r.totalCredits()).toBeGreaterThanOrEqual(40);
    const md = buildCalculatorAiExport(r);
    expect(md).toMatch(/projected to reach 40/i);

    // The credit table must extend into the estimated future years backing
    // that projection, and stop once the cumulative count reaches 40.
    const rows = tableLines(
      md,
      '| Year | Taxed earnings | Credits | Cumulative |'
    );
    const dataRows = rows.slice(2);
    const futureYear = String(r.futureEarningsRecords[0].year);
    expect(
      dataRows.some((row) => row.split('|')[1].trim() === futureYear)
    ).toBe(true);
    const lastCumulative = dataRows[dataRows.length - 1].split('|')[4].trim();
    expect(lastCumulative).toBe('40');
  });

  it('does not throw for a recipient with no earnings records', () => {
    const r = new Recipient();
    r.birthdate = Birthdate.FromYMD(1965, 8, 21);
    expect(() => buildCalculatorAiExport(r)).not.toThrow();
  });

  it('includes the indexed-earnings formula and the AIME averaging', () => {
    const r = eligibleRecipient();
    const md = buildCalculatorAiExport(r);
    expect(md).toContain(
      'indexed earnings = capped taxed earnings × index factor'
    );
    expect(md).toMatch(/index factor =/);
    // AIME table columns and the /420 average.
    expect(md).toContain('| Index factor | Indexed earnings | Top 35 |');
    expect(md).toContain('/ 420');
    expect(md).toContain(r.monthlyIndexedEarnings().wholeDollars());
  });

  it('lists estimated future-earnings years in the AIME table (issue #553)', () => {
    // Regression: estimated (future) earnings feed the AIME total but were
    // omitted from the indexed-earnings table, so the visible rows could not
    // account for the printed AIME. The table must show every year the AIME
    // is computed from, historical and estimated alike.
    const r = eligibleRecipient(); // 1990-2024 historical
    r.simulateFutureEarningsYears(3, Money.from(70000));
    const futureYears = r.futureEarningsRecords.map((rec) => rec.year);
    expect(futureYears.length).toBe(3); // fixture self-check
    expect(Math.min(...futureYears)).toBeGreaterThan(2024);

    const md = buildCalculatorAiExport(r);
    // Isolate the AIME section so we don't match the eligibility credit table,
    // which shares the leading "| Year | Taxed earnings |" columns.
    const aime = md.slice(
      md.indexOf('## Average Indexed Monthly Earnings'),
      md.indexOf('## Primary Insurance Amount')
    );
    const rows = tableLines(aime, '| Year | Taxed earnings | Index factor');
    const dataRows = rows.slice(2); // drop header + separator
    const yearCells = dataRows.map((row) => row.split('|')[1].trim());

    // One row per combined earnings year, and every estimated year present.
    expect(dataRows.length).toBe(
      r.earningsRecords.length + r.futureEarningsRecords.length
    );
    for (const year of futureYears) {
      expect(yearCells).toContain(String(year));
    }

    // The chart-embed earnings1= param must carry the same combined series,
    // or the linked interactive chart would show a different AIME.
    expect(md).toContain(`${futureYears[0]}:70000`);
  });

  it('lists a year that is not yet recorded once, with its projected amount', () => {
    const r = eligibleRecipient(); // 1990-2024
    const unrecorded = earningsRecord(CURRENT_YEAR - 1, 0);
    unrecorded.incomplete = true;
    r.earningsRecords = [
      ...r.earningsRecords.filter((rec) => rec.year < CURRENT_YEAR - 1),
      unrecorded,
    ];

    // Without a projection there is only the unrecorded year itself.
    const year = String(CURRENT_YEAR - 1);
    const rowsFor = (md: string) =>
      tableLines(md, '| Year | Taxed earnings | Index factor').filter(
        (row) => row.split('|')[1].trim() === year
      );
    expect(rowsFor(buildCalculatorAiExport(r))).toHaveLength(1);

    r.simulateFutureEarningsYears(3, Money.from(70000));
    expect(String(r.futureEarningsRecords[0].year)).toBe(year); // self-check
    const md = buildCalculatorAiExport(r);
    const rows = rowsFor(md);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toContain('$70,000');
    // The embedded charts are given the same years.
    expect(md).toContain(`${year}:70000`);
    expect(md).not.toContain(`${year}:0`);
  });

  it('includes the worked PIA bend-point formula', () => {
    const r = eligibleRecipient();
    const md = buildCalculatorAiExport(r);
    expect(md).toContain('90% of AIME up to');
    expect(md).toContain('32% of AIME between');
    expect(md).toContain('15% of AIME above');
    expect(md).toMatch(/rounded down to the dime/);
    expect(md).toContain(r.pia().primaryInsuranceAmount().wholeDollars());
  });

  it.each([
    [1926, '3.5% per year (about 0.29% per month)'],
    [1940, '7% per year (about 0.58% per month)'],
    [1960, '8% per year (2/3 of 1% per month)'],
  ])('gives the delayed credit rate of someone born in %i', (year, rate) => {
    const recipient = piaOnlyRecipient();
    recipient.birthdate = Birthdate.FromYMD(year, 5, 15);
    const flat = buildCalculatorAiExport(recipient).replace(/\s+/g, ' ');
    expect(flat).toContain(`delayed retirement credits of ${rate}, up to`);
  });

  it('explains the early/delayed filing rules and the January DRC rule', () => {
    const md = buildCalculatorAiExport(eligibleRecipient());
    // Phrases may wrap across lines in the prose, so allow internal whitespace.
    expect(md).toMatch(/5\/9 of 1% per\s+month/);
    expect(md).toMatch(/5\/12 of 1% per\s+month/);
    expect(md).toMatch(/delayed retirement credits/i);
    expect(md).toMatch(
      /do not take effect\s+until January of the following year, or the month of turning 70 if that\s+is sooner/
    );
  });

  it('lists the benefit for every filing month from earliest through 70', () => {
    const r = eligibleRecipient();
    const md = buildCalculatorAiExport(r);
    const benefitRows = md.match(/^\|\s*\d+y \d+m\s*\|\s*\$[\d,]+ \|$/gm) ?? [];
    // Earliest filing (62y1m here) through 70y0m is ~96 months; bound both ends
    // so a runaway loop past 70 would also fail.
    expect(benefitRows.length).toBeGreaterThan(90);
    expect(benefitRows.length).toBeLessThan(110);
    // The table ends exactly at age 70.
    expect(benefitRows[benefitRows.length - 1]).toMatch(/\|\s*70y 0m\s*\|/);
    // Use ages that are in the table (it starts at the earliest filing month,
    // 62y1m for any birthday but the 2nd, not 62y0m).
    const ages = [
      r.birthdate.earliestFilingMonth(),
      r.normalRetirementAge(),
      ageOf(70),
    ];
    for (const a of ages) {
      expect(md).toContain(benefitAtAge(r, a).wholeDollars());
    }
  });

  it('starts the benefit table at 62y1m for a birthday on the 1st', () => {
    // Born Jan 1, 1960: 62 on Dec 31, 2021, so the first month is January.
    const md = buildCalculatorAiExport(piaOnlyRecipient());
    const benefitRows = md.match(/^\|\s*\d+y \d+m\s*\|\s*\$[\d,]+ \|$/gm) ?? [];
    expect(benefitRows[0]).toMatch(/\|\s*62y 1m\s*\|/);
  });

  it('aligns table columns to a fixed width (monospace-readable)', () => {
    const md = buildCalculatorAiExport(eligibleRecipient());
    const lines = tableLines(md, '| Year | Taxed earnings | Index factor');
    expect(lines.length).toBeGreaterThan(3);
    const width = lines[0].length;
    for (const line of lines) {
      expect(line.length).toBe(width);
    }
  });

  it('opens with an "About this summary" intro that orients the AI', () => {
    const md = buildCalculatorAiExport(eligibleRecipient());
    const idx = (s: string) => md.indexOf(s);
    expect(md).toContain('## About this summary');
    // The intro tells the AI how to use the document. Normalize whitespace so
    // the assertion isn't coupled to where the prose hard-wraps.
    const flat = md.replace(/\s+/g, ' ');
    expect(flat).toMatch(/show your work/i);
    expect(flat).toMatch(/link to or embed/i);
    // It comes first, before the inputs and the computed sections.
    expect(idx('## About this summary')).toBeGreaterThan(-1);
    expect(idx('## About this summary')).toBeLessThan(idx('## Inputs'));
  });

  it('describes what each interactive chart shows', () => {
    const md = buildCalculatorAiExport(eligibleRecipient());
    expect(md).toContain('## Interactive charts');
    // Normalize whitespace so prose assertions don't depend on wrap positions.
    const flat = md.replace(/\s+/g, ' ');
    // The reframed intro recommends embedding.
    expect(flat).toMatch(/link to or embed/i);
    // A "what it shows" line for each of the three single-recipient charts.
    expect(flat).toContain('every filing age from 62 to 70');
    expect(flat).toMatch(/wage-index/i);
    expect(flat).toContain('90% / 32% / 15%');
  });

  it('includes embeddable chart links (with the name) and iframe snippets', () => {
    const md = buildCalculatorAiExport(eligibleRecipient());
    expect(md).toContain('## Interactive charts');
    expect(md).toContain('https://ssa.tools/embed/filing-age#pia1=');
    expect(md).toContain('name1=Alex');
    expect(md).toContain('https://ssa.tools/embed/indexed-earnings#earnings1=');
    expect(md).toContain('https://ssa.tools/embed/bend-points#earnings1=');
    expect(md).toMatch(/<iframe src="https:\/\/ssa\.tools\/embed\/filing-age/);
  });

  it('links to the strategy optimizer, pre-filled with the recipient', () => {
    const md = buildCalculatorAiExport(eligibleRecipient());
    expect(md).toContain('## Find the optimal filing age');
    expect(md).toContain('https://ssa.tools/strategy#');
    const strategyLink =
      md.match(/https:\/\/ssa\.tools\/strategy#\S+/)?.[0] ?? '';
    expect(strategyLink).toMatch(/pia1=\d+/);
    expect(strategyLink).toContain('dob1=1965-09-21');
  });

  it('derives the strategy link from a custom baseUrl', () => {
    const md = buildCalculatorAiExport(eligibleRecipient(), {
      baseUrl: 'https://example.test/calculator',
    });
    expect(md).toContain('https://example.test/strategy#');
  });

  it('derives a /strategy base even when baseUrl has no /calculator suffix', () => {
    const md = buildCalculatorAiExport(eligibleRecipient(), {
      baseUrl: 'https://example.test',
    });
    expect(md).toContain('https://example.test/strategy#');
  });

  it('refers to an unnamed recipient as "this person" in the intro', () => {
    // piaOnlyRecipient sets no name; the intro must not emit an empty
    // possessive or leak the internal "Self"/"Spouse" sentinels.
    const flat = buildCalculatorAiExport(piaOnlyRecipient()).replace(
      /\s+/g,
      ' '
    );
    expect(flat).toContain("this person's Social");
    expect(flat).not.toMatch(/\bSelf\b|\bSpouse\b/);
  });

  it('includes a /calculator deep link with ISO dob and name', () => {
    const md = buildCalculatorAiExport(eligibleRecipient());
    expect(md).toContain('https://ssa.tools/calculator#');
    expect(md).toContain('dob1=1965-09-21'); // pins the month 0->1 conversion
    expect(md).toContain('name1=Alex');
  });

  it('is deterministic for identical inputs', () => {
    const r = eligibleRecipient();
    expect(buildCalculatorAiExport(r)).toEqual(buildCalculatorAiExport(r));
  });
});

describe('buildCalculatorAiExport (PIA-only)', () => {
  it('does not claim an earnings record or the math derived from one', () => {
    const md = unwrap(buildCalculatorAiExport(piaOnlyRecipient()));
    expect(md).toContain('from their entered PIA and date of birth.');
    expect(md).toContain(
      'every number — the early/delayed-filing adjustments — under'
    );
  });

  it('states the PIA was entered directly and skips earnings sections', () => {
    const md = buildCalculatorAiExport(piaOnlyRecipient());
    expect(md).toContain('$2,000'); // ground-truth anchor (input, not computed)
    expect(md).toMatch(/entered directly/i);
    expect(md).toMatch(/not derived from an earnings record/i);
    expect(md).not.toContain('## Eligibility');
    expect(md).not.toContain('## Average Indexed Monthly Earnings');
    expect(md).not.toContain('PIA uses the SSA bend-point formula');
  });

  it('still shows filing rules, a benefit table, and a filing-age embed only', () => {
    const md = buildCalculatorAiExport(piaOnlyRecipient());
    expect(md).toContain('## Filing age adjustments');
    expect(md).toContain('## Monthly benefit by filing age');
    expect(md).toContain('dob1=1960-01-01'); // January birthdate, lower boundary
    // No earnings means no indexed-earnings/bend-points embeds.
    expect(md).toContain('https://ssa.tools/embed/filing-age#');
    expect(md).not.toContain('https://ssa.tools/embed/indexed-earnings');
    expect(md).not.toContain('https://ssa.tools/embed/bend-points');
  });
});

describe('buildCoupleCalculatorAiExport', () => {
  it('includes both partners full breakdowns and a couple heading', () => {
    const md = buildCoupleCalculatorAiExport(
      eligibleRecipient('Alex'),
      lowerEarner('Jordan')
    );
    expect(md).toMatch(/summary for a couple/i);
    expect(md).toContain('# Alex');
    expect(md).toContain('# Jordan');
    // Each partner has the per-recipient sections (two of each header).
    expect(md.match(/## Monthly benefit by filing age/g)?.length).toBe(2);
  });

  it('details spousal benefits with the formula and a claiming table', () => {
    const md = buildCoupleCalculatorAiExport(
      eligibleRecipient('Alex'),
      lowerEarner('Jordan')
    );
    expect(md).toContain('## Spousal benefits');
    expect(md).toMatch(/50% of/);
    expect(md).toMatch(/25\/36 of 1% per month/);
    expect(md).toMatch(/NO delayed retirement\s+credits/i);
    expect(md).toContain('| Lower earner files at | Spousal top-up / month |');
  });

  it('details survivor benefits (100%, widow limit, survivor FRA, switching)', () => {
    const md = buildCoupleCalculatorAiExport(
      eligibleRecipient('Alex'),
      lowerEarner('Jordan')
    );
    expect(md).toContain('## Survivor benefits');
    expect(md).toMatch(/100% of what/i);
    expect(md).toMatch(/82\.5% of/);
    expect(md).toMatch(/71\.5% at age 60/);
    expect(md).toMatch(/survivor full retirement age/i);
    expect(md).toMatch(/switch/i);
  });

  it('orders the survivor age reduction before the widow(er)s limit', () => {
    // Act 202(e)(2)(D): the limit caps the benefit after the age reduction,
    // which applies to the full PIA. Reducing the capped amount instead is a
    // common mistake, so the export spells out the order.
    const md = buildCoupleCalculatorAiExport(
      eligibleRecipient('Alex'),
      lowerEarner('Jordan')
    );
    expect(md).toMatch(/age\s+reduction[\s\S]*applied\s+to\s+100%\s+of/i);
    expect(md).toMatch(/then\s+capped\s+at\s+the\s+larger\s+of/i);
  });

  it('includes the couple deep link and couple + per-person embeds with names', () => {
    const md = buildCoupleCalculatorAiExport(
      eligibleRecipient('Alex'),
      lowerEarner('Jordan')
    );
    // The deep link carries both recipients (name1/gender1 may sit between
    // params, so assert each param individually rather than in sequence).
    const deepLink =
      md.match(/https:\/\/ssa\.tools\/calculator#\S+/)?.[0] ?? '';
    expect(deepLink).toMatch(/pia1=\d+/);
    expect(deepLink).toMatch(/dob1=[\d-]+/);
    expect(deepLink).toMatch(/pia2=\d+/);
    expect(deepLink).toMatch(/dob2=[\d-]+/);
    expect(md).toContain('https://ssa.tools/embed/filing-age-couple#');
    expect(md).toContain('name1=Alex');
    expect(md).toContain('name2=Jordan');
  });

  it('opens with an About intro and describes the couple chart', () => {
    const md = buildCoupleCalculatorAiExport(
      eligibleRecipient('Alex'),
      lowerEarner('Jordan')
    );
    expect(md).toContain('## About this summary');
    // Normalize whitespace so prose assertions don't depend on wrap positions.
    const flat = md.replace(/\s+/g, ' ');
    // Couple intro names both partners and mentions spousal/survivor coverage.
    expect(flat).toMatch(/Alex and Jordan/);
    expect(flat).toMatch(/spousal and survivor/i);
    // The couple chart gets its own "what it shows" description.
    expect(flat).toContain('combined monthly benefit');
  });

  it('links to the couple strategy optimizer with both partners', () => {
    const md = buildCoupleCalculatorAiExport(
      eligibleRecipient('Alex'),
      lowerEarner('Jordan')
    );
    expect(md).toContain('## Find the optimal filing age');
    const strategyLink =
      md.match(/https:\/\/ssa\.tools\/strategy#\S+/)?.[0] ?? '';
    expect(strategyLink).toMatch(/pia1=\d+/);
    expect(strategyLink).toMatch(/pia2=\d+/);
  });

  it('keeps the spousal fixture eligible (guards against silent drift)', () => {
    // If the annual constants update ever flips this, the eligible-branch tests
    // above would silently start exercising the wrong branch.
    expect(eligibleForSpousalBenefit(lowerEarner(), eligibleRecipient())).toBe(
      true
    );
  });

  it('handles a couple where neither partner qualifies for a spousal top-up', () => {
    const md = buildCoupleCalculatorAiExport(
      eligibleRecipient('Alex'),
      nearEqualEarner('Sam')
    );
    expect(md).toContain('## Spousal benefits');
    expect(md).toMatch(/Neither partner qualifies/i);
    expect(md).not.toContain('| Lower earner files at |');
  });

  it('describes only the math that at least one partner has', () => {
    const intro = (a: Recipient, b: Recipient) =>
      unwrap(buildCoupleCalculatorAiExport(a, b));

    const both = intro(eligibleRecipient(), piaOnlyRecipient());
    expect(both).toContain(
      'from their real earnings record, entered PIA, and date of birth.'
    );
    expect(both).toContain(
      'every number — eligibility, the AIME, the PIA bend-point formula, the early/delayed-filing adjustments, and spousal and survivor benefits — under'
    );

    const neither = intro(piaOnlyRecipient(), piaOnlyRecipient());
    expect(neither).toContain('from their entered PIA and date of birth.');
    expect(neither).toContain(
      'every number — the early/delayed-filing adjustments and spousal and survivor benefits — under'
    );
  });

  it('handles a couple with a PIA-only partner without throwing', () => {
    const build = () =>
      buildCoupleCalculatorAiExport(
        eligibleRecipient('Alex'),
        piaOnlyRecipient()
      );
    expect(build).not.toThrow();
    const md = build();
    expect(md).toContain('## Spousal benefits');
    expect(md).toContain('## Survivor benefits');
  });

  it('numerically anchors the survivor widow-limit (82.5% of PIA)', () => {
    const higher = eligibleRecipient('Alex');
    const md = buildCoupleCalculatorAiExport(higher, lowerEarner('Jordan'));
    // 82.5% of the PIA truncated to the dime (POMS RS 00615.320), then to
    // the dollar as paid; never rounded up.
    const piaCents = higher.pia().primaryInsuranceAmount().cents();
    const dimes = Math.floor((piaCents * 825) / 10000) * 10;
    const widowLimit = Money.fromCents(Math.floor(dimes / 100) * 100);
    expect(md).toContain(`82.5% of PIA = ${widowLimit.wholeDollars()}.`);
  });

  it('orders the spousal/survivor framing by PIA regardless of argument order', () => {
    const region = (md: string) =>
      md.slice(
        md.indexOf('## Spousal benefits'),
        md.indexOf('## Interactive charts')
      );
    const a = buildCoupleCalculatorAiExport(
      eligibleRecipient('Alex'),
      lowerEarner('Jordan')
    );
    const b = buildCoupleCalculatorAiExport(
      lowerEarner('Jordan'),
      eligibleRecipient('Alex')
    );
    expect(region(a)).toEqual(region(b));
  });
});

describe('renderTable', () => {
  it('pads every column to a consistent per-column width', () => {
    const t = renderTable(
      ['Year', 'Amount'],
      [
        ['2020', '$5'],
        ['1999', '$1,234'],
      ],
      ['left', 'right']
    );
    const lines = t.split('\n');
    const cols = (l: string) =>
      l
        .split('|')
        .slice(1, -1)
        .map((c) => c.length);
    const header = cols(lines[0]);
    for (const line of lines) {
      expect(line.length).toBe(lines[0].length);
      expect(cols(line)).toEqual(header);
    }
  });

  it('does not throw on a single-character center column or empty rows', () => {
    expect(() => renderTable(['X'], [['a'], ['b']], ['center'])).not.toThrow();
    expect(() => renderTable(['A', 'B'], [], ['left', 'right'])).not.toThrow();
  });
});

describe('wrapText', () => {
  it('wraps prose to the given column width on word boundaries', () => {
    const wrapped = wrapText('one two three four five', 9);
    for (const line of wrapped.split('\n')) {
      expect(line.length).toBeLessThanOrEqual(9);
    }
    // No content is lost or reordered.
    expect(wrapped.replace(/\s+/g, ' ')).toBe('one two three four five');
  });

  it('emits a word longer than the width whole on its own line', () => {
    const longWord = 'x'.repeat(40);
    expect(wrapText(`a ${longWord} b`, 10).split('\n')).toContain(longWord);
  });

  it('collapses runs of whitespace to a single space', () => {
    expect(wrapText('a    b', 80)).toBe('a b');
  });

  it('returns an empty string for empty input', () => {
    expect(wrapText('', 80)).toBe('');
  });
});
