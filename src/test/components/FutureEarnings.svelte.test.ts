/**
 * The future earnings the report assumes before anyone moves a slider: the
 * most recent earnings again every year, through the year of full retirement
 * age. This matches the estimate on ssa.gov.
 */

import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import { Birthdate } from '#lib/birthday.ts';
import EarningsReport from '#lib/components/EarningsReport.svelte';
import EligibilityReport from '#lib/components/EligibilityReport.svelte';
import IndexedEarningsReport from '#lib/components/IndexedEarningsReport.svelte';
import { CURRENT_YEAR } from '#lib/constants.ts';
import { EarningRecord } from '#lib/earning-record.ts';
import { Money } from '#lib/money.ts';
import { Recipient } from '#lib/recipient.ts';

const WAGE = 80000;
const BIRTH_YEAR = CURRENT_YEAR - 40;
// Full retirement age is 67 for everyone born after 1960.
const RETIREMENT_YEAR = BIRTH_YEAR + 67;

/** Ten years of earnings, the last of them in `lastYear`. */
function earnings(lastYear: number): EarningRecord[] {
  return Array.from({ length: 10 }, (_, i) => {
    const wage = Money.from(WAGE);
    return new EarningRecord({
      year: lastYear - 9 + i,
      taxedEarnings: wage,
      taxedMedicareEarnings: wage,
    });
  });
}

/** A year that ssa.gov lists as "Not yet recorded". */
function notYetRecorded(year: number): EarningRecord {
  const record = new EarningRecord({
    year,
    taxedEarnings: Money.zero(),
    taxedMedicareEarnings: Money.zero(),
  });
  record.incomplete = true;
  return record;
}

describe('default future earnings', () => {
  let cleanup: (() => void) | null = null;

  afterEach(() => {
    cleanup?.();
    cleanup = null;
  });

  interface Report {
    recipient: Recipient;
    totalYears: number;
    /** What the first slider shows, the number of future years. */
    futureYears: string | null | undefined;
  }

  function report(records: EarningRecord[], birthYear = BIRTH_YEAR): Report {
    const recipient = new Recipient();
    recipient.birthdate = Birthdate.FromYMD(birthYear, 5, 15);
    recipient.earningsRecords = records;
    const target = document.createElement('div');
    document.body.appendChild(target);
    const component = mount(EarningsReport, { target, props: { recipient } });
    cleanup = () => {
      unmount(component);
      target.remove();
    };
    flushSync();
    const banner = target.querySelector('.earnings-banner b');
    const slider = target.querySelector('[role=slider]');
    return {
      recipient,
      totalYears: Number(banner?.textContent),
      futureYears: slider?.getAttribute('aria-valuenow'),
    };
  }

  it.each([
    [
      'last year is recorded',
      earnings(CURRENT_YEAR - 1),
      CURRENT_YEAR,
      // Ten recorded years, then this year through retirement.
      10 + (RETIREMENT_YEAR - CURRENT_YEAR + 1),
    ],
    [
      'last year is not yet recorded',
      [...earnings(CURRENT_YEAR - 2), notYetRecorded(CURRENT_YEAR - 1)],
      CURRENT_YEAR - 1,
      10 + (RETIREMENT_YEAR - CURRENT_YEAR + 2),
    ],
    [
      'this year is already recorded',
      earnings(CURRENT_YEAR),
      CURRENT_YEAR + 1,
      10 + (RETIREMENT_YEAR - CURRENT_YEAR),
    ],
  ])('when %s', (_name, records, firstYear, totalYears) => {
    const result = report(records);
    const future = result.recipient.futureEarningsRecords;

    expect(future[0].year).toBe(firstYear);
    expect(future.at(-1)?.year).toBe(RETIREMENT_YEAR);
    expect(new Set(future.map((r) => r.taxedEarnings.value()))).toEqual(
      new Set([WAGE])
    );
    expect(result.totalYears).toBe(totalYears);
  });

  it('counts an unrecorded year once in the other sections', () => {
    const recipient = new Recipient();
    recipient.birthdate = Birthdate.FromYMD(BIRTH_YEAR, 5, 15);
    recipient.earningsRecords = [
      ...earnings(CURRENT_YEAR - 2).slice(-5),
      notYetRecorded(CURRENT_YEAR - 1),
    ];
    recipient.simulateFutureEarningsYears(3, Money.from(WAGE));

    const target = document.createElement('div');
    const sections = [IndexedEarningsReport, EligibilityReport].map((section) =>
      mount(section, { target, props: { recipient } })
    );
    cleanup = () => {
      for (const section of sections) unmount(section);
    };
    // Opens every "Expand to ..." box.
    for (const button of target.querySelectorAll('button')) button.click();
    flushSync();

    const text = (target.textContent ?? '').replace(/\s+/g, ' ');
    expect(text).toContain('8 total years of lifetime');
    expect(text).toContain('worked for 5 years, earning 20 credits so far');
  });

  it.each([
    [
      'reached full retirement age in the unrecorded year',
      CURRENT_YEAR - 68,
      [CURRENT_YEAR - 1],
    ],
    ['is long past full retirement age', CURRENT_YEAR - 70, []],
  ])('for someone who %s', (_name, birthYear, years) => {
    const { recipient, futureYears } = report(
      [...earnings(CURRENT_YEAR - 2), notYetRecorded(CURRENT_YEAR - 1)],
      birthYear
    );
    expect(recipient.futureEarningsRecords.map((r) => r.year)).toEqual(years);
    expect(futureYears).toBe(String(years.length));
  });

  it.each([
    ['only the first is listed', [CURRENT_YEAR - 2]],
    ['both are listed', [CURRENT_YEAR - 2, CURRENT_YEAR - 1]],
  ])('when two years are not yet recorded and %s', (_name, unrecorded) => {
    const { recipient } = report([
      ...earnings(CURRENT_YEAR - 3),
      ...unrecorded.map(notYetRecorded),
    ]);
    expect(recipient.futureEarningsRecords[0].taxedEarnings.value()).toBe(WAGE);
  });

  it('assumes little when the last earnings are from years ago', () => {
    const { recipient } = report([
      ...earnings(CURRENT_YEAR - 5),
      notYetRecorded(CURRENT_YEAR - 1),
    ]);
    expect(recipient.futureEarningsRecords[0].taxedEarnings.value()).toBe(1000);
  });
});
