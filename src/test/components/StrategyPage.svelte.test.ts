import { readFile } from 'node:fs/promises';
import posthog from 'posthog-js';
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getDeathProbabilityDistribution } from '#lib/life-tables.ts';
import { MonthDate } from '#lib/month-time.ts';
import {
  fetchRecommendedDiscountRate,
  type TreasuryYieldData,
} from '#lib/strategy/data/index.ts';
import { buildStrategyHash } from '#lib/url-params.ts';
import StrategyPage from '../../routes/strategy/+page.svelte';
import { installInertCanvas } from '../helpers/inert-canvas';

/**
 * The strategy page from the form to the results and back. The page keeps
 * the state its inputs share, so what happens when an input is unmounted,
 * or when a slow request lands, can only be tested here.
 */

vi.mock('posthog-js', () => ({ default: { capture: vi.fn() } }));
// A slide with no duration takes Svelte's synchronous path, so nothing is
// still animating when the page changes stage or unmounts.
vi.mock('svelte/transition', async (importOriginal) => ({
  ...(await importOriginal<typeof import('svelte/transition')>()),
  slide: () => ({ duration: 0 }),
}));
vi.mock('#lib/life-tables.ts', async (importOriginal) => {
  const original = await importOriginal<typeof import('#lib/life-tables.ts')>();
  return {
    ...original,
    getDeathProbabilityDistribution: vi.fn(
      original.getDeathProbabilityDistribution
    ),
  };
});
vi.mock('#lib/strategy/data/index.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('#lib/strategy/data/index.ts')>()),
  fetchRecommendedDiscountRate: vi.fn(),
}));
installInertCanvas();

/** The Treasury rate the page fetches, and that rate as it is shown. */
const TREASURY_RATE: TreasuryYieldData = { rate: 0.0312, success: true };
const TREASURY_PERCENT = '3.12';

const SINGLE = { isSingle: true, pia1: 2000, dob1: '1964-06-15' } as const;
const COUPLE = {
  isSingle: false,
  pia1: 2400,
  dob1: '1964-06-15',
  name1: 'Alex',
  pia2: 900,
  dob2: '1964-09-15',
  name2: 'Chris',
} as const;
/** At 69 there are few filing ages left, so the comparison grid is small. */
const OLDER_COUPLE = {
  ...COUPLE,
  dob1: '1957-06-15',
  dob2: '1957-09-15',
} as const;
const WIDOWED = {
  isSingle: false,
  pia1: 1800,
  dob1: '1964-06-15',
  pia2: 2400,
  dob2: '1958-06-10',
  died2: MonthDate.initFromYearsMonths({ years: 2024, months: 4 }),
} as const;

/** A promise, and the function that settles it. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((settle) => {
    resolve = settle;
  });
  return { promise, resolve };
}

type HashParams = Parameters<typeof buildStrategyHash>[0];

describe('/strategy', () => {
  let page: HTMLElement;
  let cleanup: (() => void) | null = null;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 22, 12) });
    vi.stubGlobal('fetch', async (url: string) => ({
      ok: true,
      json: async () => JSON.parse(await readFile(`static${url}`, 'utf8')),
    }));
    vi.mocked(fetchRecommendedDiscountRate).mockResolvedValue(TREASURY_RATE);
    // The chart maps a click to a death age by its place in the canvas.
    vi.spyOn(
      HTMLCanvasElement.prototype,
      'getBoundingClientRect'
    ).mockReturnValue({ left: 0, top: 0, width: 800, height: 400 } as DOMRect);
  });

  afterEach(() => {
    cleanup?.();
    cleanup = null;
    window.location.hash = '';
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    // Back to the real life tables: restoreAllMocks leaves a vi.fn alone.
    vi.mocked(getDeathProbabilityDistribution).mockReset();
  });

  /** Opens the page on the form a link fills in. */
  function openForm(params: HashParams): void {
    openHash(buildStrategyHash(params));
  }

  function openHash(hash: string): void {
    window.location.hash = hash;
    page = document.createElement('div');
    document.body.appendChild(page);
    const component = mount(StrategyPage, { target: page });
    cleanup = () => {
      unmount(component);
      page.remove();
    };
    flushSync();
  }

  function element<T extends Element>(selector: string): T {
    const found = page.querySelector<T>(selector);
    if (!found) throw new Error(`the page has no ${selector}`);
    return found;
  }

  function button(label: string): HTMLButtonElement {
    const found = [...page.querySelectorAll('button')].find((candidate) =>
      candidate.textContent?.includes(label)
    );
    if (!found) throw new Error(`no button labelled "${label}"`);
    return found;
  }

  function click(label: string): void {
    button(label).click();
    flushSync();
  }

  function type(selector: string, text: string): void {
    const input = element<HTMLInputElement>(selector);
    input.value = text;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    flushSync();
  }

  function text(selector: string): string {
    return element(selector).textContent?.replace(/\s+/g, ' ').trim() ?? '';
  }

  function has(selector: string): boolean {
    return page.querySelector(selector) !== null;
  }

  function rate(): string {
    return element<HTMLInputElement>('#discountRate').value;
  }

  /** Waits for `check` to pass, letting the page update between tries. */
  function eventually(check: () => void): Promise<void> {
    return vi.waitFor(
      () => {
        flushSync();
        check();
      },
      { timeout: 4_000, interval: 10 }
    );
  }

  /** Lets timers of up to `ms` run, and whatever they start. */
  async function wait(ms: number): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, ms));
    flushSync();
  }

  async function continueToResults(): Promise<void> {
    click('Continue');
    await eventually(() => expect(has('.locked')).toBe(true));
  }

  /** Fills in the form for one person from the start of the page. */
  function fillInSingleForm(): void {
    click('Just me');
    type('#birthdate0-month', '06');
    type('#birthdate0-day', '15');
    type('#birthdate0-year', '1964');
    type('#pia0', '2000');
  }

  /** The expected lifetime benefit in the headline. */
  function expectedBenefit(): string {
    const amount = text('.calculation-section').match(/\$[\d,]+/)?.[0];
    if (!amount) throw new Error('the headline has no amount');
    return amount;
  }

  /** Clicks a cell of the couple mode's grid, counted from the top left. */
  function clickCell(index: number): void {
    const cell = page.querySelectorAll<HTMLElement>(
      '.strategy-grid .strategy-cell'
    )[index];
    if (!cell) throw new Error(`the grid has no cell ${index}`);
    cell.click();
    flushSync();
  }

  /**
   * Holds back the life tables asked for by anyone whose health multiplier
   * matches, until the returned function lets them through, or fails them if
   * it is given an error.
   */
  async function holdTables(
    matches: (healthMultiplier: number) => boolean
  ): Promise<(error?: Error) => void> {
    const real = await vi.importActual<typeof import('#lib/life-tables.ts')>(
      '#lib/life-tables.ts'
    );
    const { promise: released, resolve: release } = deferred<
      Error | undefined
    >();
    vi.mocked(getDeathProbabilityDistribution).mockImplementation(
      async (person, now) => {
        const held = matches(person.healthMultiplier);
        const table = await real.getDeathProbabilityDistribution(person, now);
        const error = held ? await released : undefined;
        if (error) throw error;
        return table;
      }
    );
    return (error) => release(error);
  }

  /** Clicks the single and widowed modes' chart, `x` of 800 across. */
  function clickChart(x: number): void {
    element('canvas').dispatchEvent(
      new MouseEvent('click', { clientX: x, bubbles: true })
    );
    flushSync();
  }

  it('uses life tables from the current month', async () => {
    openForm(COUPLE);
    await continueToResults();
    const months = vi
      .mocked(getDeathProbabilityDistribution)
      .mock.calls.map(([, now]) => now.toString());
    expect(new Set(months)).toEqual(new Set(['Dec 2026']));
  });

  describe('the discount rate', () => {
    it('starts at the Treasury rate', async () => {
      openForm(SINGLE);
      await continueToResults();
      await eventually(() => expect(rate()).toBe(TREASURY_PERCENT));
    });

    it('keeps a typed rate after Edit and Continue', async () => {
      openForm(SINGLE);
      await continueToResults();
      await eventually(() => expect(rate()).toBe(TREASURY_PERCENT));
      type('#discountRate', '7');

      click('Edit recipient info');
      await continueToResults();
      await wait(50);
      expect(rate()).toBe('7');
    });

    it('keeps a preset after Edit and Continue', async () => {
      openForm(SINGLE);
      await continueToResults();
      await eventually(() => expect(rate()).toBe(TREASURY_PERCENT));
      click('US Stock 10y expected');

      click('Edit recipient info');
      await continueToResults();
      await wait(50);
      expect(rate()).toBe('3.5');
    });

    it('keeps a typed rate when a slow Treasury request lands', async () => {
      const { promise, resolve: land } = deferred<TreasuryYieldData>();
      vi.mocked(fetchRecommendedDiscountRate).mockReturnValue(promise);
      openForm(SINGLE);
      await continueToResults();
      type('#discountRate', '7');

      land(TREASURY_RATE);
      await wait(50);
      expect(rate()).toBe('7');
      // The preset still names the current rate.
      expect(button('20-year Treasury rate').textContent).toContain(
        TREASURY_PERCENT
      );
    });

    it('says so when the Treasury rate cannot be loaded', async () => {
      const { promise, resolve: land } = deferred<TreasuryYieldData>();
      vi.mocked(fetchRecommendedDiscountRate).mockReturnValue(promise);
      openForm(SINGLE);
      await continueToResults();
      expect(has('.rate-notice')).toBe(false);
      // Not yet the Treasury rate either, so it has no number to pick.
      expect(button('20-year Treasury rate').disabled).toBe(true);
      expect(text('.discount-rate-row')).not.toContain('2.5%');

      land({ rate: 0.025, success: false });
      await eventually(() => expect(has('.rate-notice')).toBe(true));
      expect(text('.rate-notice')).toContain('so this uses 2.5%');
      expect(rate()).toBe('2.5');
      // No button may pass the default off as the Treasury rate.
      expect(text('.discount-rate-row')).not.toContain('Treasury');

      type('#discountRate', '3');
      expect(has('.rate-notice')).toBe(false);
    });

    it('keeps the loaded rate when a request from before Edit fails', async () => {
      const { promise, resolve: land } = deferred<TreasuryYieldData>();
      vi.mocked(fetchRecommendedDiscountRate).mockReturnValueOnce(promise);
      openForm(SINGLE);
      await continueToResults();
      click('Edit recipient info');
      await continueToResults();
      await eventually(() => expect(rate()).toBe(TREASURY_PERCENT));

      land({ rate: 0.025, success: false });
      await wait(50);
      expect(rate()).toBe(TREASURY_PERCENT);
    });

    it('keeps a typed rate when a request from before Edit lands', async () => {
      const { promise, resolve: land } = deferred<TreasuryYieldData>();
      vi.mocked(fetchRecommendedDiscountRate).mockReturnValueOnce(promise);
      openForm(SINGLE);
      await continueToResults();
      click('Edit recipient info');
      await continueToResults();
      type('#discountRate', '7');

      land(TREASURY_RATE);
      await wait(50);
      expect(rate()).toBe('7');
    });

    it('goes back to the Treasury rate after Start over', async () => {
      openForm(SINGLE);
      await continueToResults();
      type('#discountRate', '7');
      click('Edit recipient info');
      click('Start over');

      fillInSingleForm();
      await continueToResults();
      await eventually(() => expect(rate()).toBe(TREASURY_PERCENT));
    });

    it.each([
      ['single', SINGLE],
      ['widowed', WIDOWED],
    ])(
      'does not block Continue after a rate over 50 in %s mode',
      async (_, params) => {
        openForm(params);
        await continueToResults();
        type('#discountRate', '4');
        await wait(300);
        type('#discountRate', '60');
        expect(page.textContent).toContain('Discount rate cannot exceed 50%');

        click('Edit recipient info');
        expect(button('Continue').disabled).toBe(false);
        await continueToResults();
        await wait(50);
        // Back to the rate the figures were last worked out with.
        expect(rate()).toBe('4');
        expect(page.textContent).not.toContain(
          'Discount rate cannot exceed 50%'
        );
      }
    );

    it('ignores a rate over 50 typed digit by digit', async () => {
      openForm(SINGLE);
      await continueToResults();
      await eventually(() => expect(rate()).toBe(TREASURY_PERCENT));
      await wait(500);
      const before = expectedBenefit();

      type('#discountRate', '7');
      type('#discountRate', '75');
      await wait(500);
      expect(expectedBenefit()).toBe(before);

      click('Edit recipient info');
      await continueToResults();
      await wait(50);
      expect(rate()).toBe(TREASURY_PERCENT);
    });

    it('ignores a rate over 50 typed while a run loads', async () => {
      openForm(SINGLE);
      await continueToResults();
      await eventually(() => expect(rate()).toBe(TREASURY_PERCENT));
      await wait(500);
      const before = expectedBenefit();

      const release = await holdTables(() => true);
      type('#discountRate', '4');
      await wait(300);
      type('#discountRate', '60');
      release();
      await wait(300);
      expect(expectedBenefit()).toBe(before);
    });

    it('follows the Treasury rate after Edit drops a rate over 50', async () => {
      const { promise, resolve: land } = deferred<TreasuryYieldData>();
      vi.mocked(fetchRecommendedDiscountRate).mockReturnValueOnce(promise);
      openForm(SINGLE);
      await continueToResults();
      type('#discountRate', '60');
      land(TREASURY_RATE);
      await wait(50);

      click('Edit recipient info');
      await continueToResults();
      await eventually(() => expect(rate()).toBe(TREASURY_PERCENT));
    });

    it('labels the figures while the rate typed is over 50', async () => {
      openForm(SINGLE);
      await continueToResults();
      expect(has('.stale-banner')).toBe(false);
      type('#discountRate', '60');
      expect(text('.stale-banner')).toContain(
        'do not include your latest changes'
      );
      type('#discountRate', '4');
      expect(has('.stale-banner')).toBe(false);
    });

    it('does not block a new start after a rate over 50', async () => {
      openForm(SINGLE);
      await continueToResults();
      type('#discountRate', '60');
      click('Edit recipient info');
      click('Start over');

      fillInSingleForm();
      expect(button('Continue').disabled).toBe(false);
    });
  });

  describe('an open scenario', () => {
    it.each([
      ['single', SINGLE],
      ['widowed', WIDOWED],
    ])(
      'stays open in %s mode when an assumption changes',
      async (_, params) => {
        openForm(params);
        await continueToResults();
        await eventually(() => expect(rate()).toBe(TREASURY_PERCENT));
        await wait(300);
        clickChart(500);
        const summary = text('.scenario-summary');
        const before = text('.npv-amount');

        type('#discountRate', '1');
        await eventually(() => expect(text('.npv-amount')).not.toBe(before));
        expect(text('.scenario-summary')).toBe(summary);

        type('#health0', '1.5');
        await wait(400);
        expect(text('.scenario-summary')).toBe(summary);
      }
    );

    it('keeps its figures when the rate typed is not usable', async () => {
      openForm(SINGLE);
      await continueToResults();
      await eventually(() => expect(rate()).toBe(TREASURY_PERCENT));
      await wait(300);
      clickChart(500);
      const before = text('.scenario-card');

      type('#discountRate', '60');
      await wait(300);
      expect(text('.scenario-card')).toBe(before);
    });

    it('closes when the plan changes from single to widowed', async () => {
      openForm(SINGLE);
      await continueToResults();
      await wait(300);
      clickChart(500);
      expect(has('.scenario-card')).toBe(true);

      click('Edit recipient info');
      click('Plan as a surviving spouse');
      type('#birthdate1-month', '06');
      type('#birthdate1-day', '10');
      type('#birthdate1-year', '1958');
      type('#pia1', '2400');
      const month = element<HTMLSelectElement>('#death-month-month');
      month.value = '5';
      month.dispatchEvent(new Event('change', { bubbles: true }));
      type('#death-month-year', '2024');
      await continueToResults();
      expect(has('.scenario-card')).toBe(false);
    });

    it('stays open when picked soon after going back to the chart', async () => {
      openForm(SINGLE);
      await continueToResults();
      await wait(300);
      clickChart(400);
      click('Back to chart');
      clickChart(600);
      expect(has('.scenario-card')).toBe(true);

      await wait(600);
      expect(has('.scenario-card')).toBe(true);
    });

    it('stays open when picked soon after going back to the grid', async () => {
      openForm(OLDER_COUPLE);
      await continueToResults();
      await wait(500);
      clickCell(10);
      click('Back to matrix');
      clickCell(20);
      expect(has('.scenario-card')).toBe(true);

      await wait(600);
      expect(has('.scenario-card')).toBe(true);
    });

    it('has the same figures when opened with an unusable rate', async () => {
      openForm(OLDER_COUPLE);
      await continueToResults();
      await eventually(() => expect(rate()).toBe(TREASURY_PERCENT));
      await wait(500);
      // It works out its figures, shown as colors, each time one is opened.
      const open = async (index: number): Promise<string> => {
        clickCell(index);
        await eventually(() =>
          expect(text('.scenario-card')).toContain('NPV vs optimal')
        );
        return element('.scenario-card').innerHTML;
      };
      const before = await open(10);

      type('#discountRate', '60');
      await open(20);
      expect(await open(10)).toBe(before);
    });
  });

  describe('the "nothing to plan" message', () => {
    beforeEach(() => {
      openForm({ ...SINGLE, pia1: 0 });
      click('Continue');
      expect(text('.error-banner')).toContain('nothing to plan');
    });

    it('goes away once the PIA is corrected', () => {
      type('#pia0', '2000');
      expect(has('.error-banner')).toBe(false);
    });

    it('goes away on switching to widowed mode', () => {
      click('Plan as a surviving spouse');
      expect(text('h2')).toContain('your late spouse');
      expect(has('.error-banner')).toBe(false);
    });
  });

  describe('someone aged 103', () => {
    it.each([
      ['on their own', { ...SINGLE, dob1: '1923-06-15' }],
      ['in a couple', { ...COUPLE, dob1: '1923-06-15' }],
      ['who is widowed', { ...WIDOWED, dob1: '1923-06-15' }],
    ])('gets results %s', async (_, params) => {
      openForm(params);
      await continueToResults();
      expect(page.textContent).not.toContain('Something went wrong');
    });
  });

  describe('slow life tables', () => {
    it('do not replace newer ones', async () => {
      openForm(COUPLE);
      await continueToResults();
      await eventually(() => expect(rate()).toBe(TREASURY_PERCENT));
      await wait(500);
      const rowHeights = () =>
        element<HTMLElement>('.strategy-grid').style.gridTemplateRows;
      const original = rowHeights();

      const release = await holdTables(
        (health) => health > 1.6 && health < 1.8
      );
      type('#health0', '1.5');
      type('#health0', '0.7');
      await eventually(() => expect(rowHeights()).not.toBe(original));
      await wait(1000);
      const newest = rowHeights();

      release();
      await wait(100);
      expect(rowHeights()).toBe(newest);
    });

    it.each([
      ['changed', ['2100']],
      ['cleared and typed again', ['', '2100']],
    ])('do not open results for a PIA %s since Continue', async (_, typed) => {
      const release = await holdTables(() => true);
      openForm(SINGLE);
      click('Continue');
      for (const pia of typed) type('#pia0', pia);
      release();
      await wait(100);
      expect(has('.locked')).toBe(false);
      expect(has('.error-banner')).toBe(false);

      await continueToResults();
      expect(text('.locked .rows')).toContain('PIA $2,100');
    });

    it('do not open results over the "nothing to plan" message', async () => {
      const release = await holdTables(() => true);
      openForm(SINGLE);
      click('Continue');
      type('#pia0', '0');
      click('Continue');
      release();
      await wait(100);
      expect(text('.error-banner')).toContain('nothing to plan');
      expect(has('.locked')).toBe(false);
    });

    it('do not bring back a scenario left while they loaded', async () => {
      openForm(SINGLE);
      await continueToResults();
      await eventually(() => expect(rate()).toBe(TREASURY_PERCENT));
      await wait(300);
      clickChart(400);
      const release = await holdTables(() => true);
      type('#discountRate', '1');
      await wait(300);
      clickChart(600);
      const summary = text('.scenario-summary');

      release();
      await wait(300);
      expect(text('.scenario-summary')).toBe(summary);
    });

    it('do not affect a new form after Start over', async () => {
      const release = await holdTables(() => true);
      openForm(SINGLE);
      click('Continue');
      click('Start over');
      release();
      await wait(100);
      expect(has('.mode-picker')).toBe(true);

      click('Just me');
      expect(has('.error-banner')).toBe(false);
    });

    it.each([
      ['load', undefined],
      ['fail', new Error('network')],
    ])(
      'do not swallow Continue on a new form when the old ones %s',
      async (_, outcome) => {
        const releaseOld = await holdTables(() => true);
        openForm(SINGLE);
        click('Continue');
        const releaseNew = await holdTables(() => true);
        click('Start over');
        fillInSingleForm();
        click('Continue');

        releaseOld(outcome);
        await wait(100);
        expect(has('.locked')).toBe(false);
        expect(has('.error-banner')).toBe(false);

        releaseNew();
        await eventually(() => expect(has('.locked')).toBe(true));
      }
    );

    it('do not show the old results under edited details', async () => {
      openForm(COUPLE);
      await continueToResults();
      await eventually(() => expect(rate()).toBe(TREASURY_PERCENT));
      await wait(500);
      const before = expectedBenefit();

      const release = await holdTables(() => true);
      type('#discountRate', '1');
      await wait(300);
      click('Edit recipient info');
      type('#pia0', '3900');
      click('Continue');
      await wait(100);
      expect(has('.locked')).toBe(false);

      release();
      await eventually(() => expect(has('.locked')).toBe(true));
      expect(expectedBenefit()).not.toBe(before);
    });

    it('do not lose Continue to a rate typed just before Edit', async () => {
      openForm(SINGLE);
      await continueToResults();
      await eventually(() => expect(rate()).toBe(TREASURY_PERCENT));
      await wait(500);

      const release = await holdTables(() => true);
      type('#discountRate', '1');
      click('Edit recipient info');
      click('Continue');
      await wait(300);
      release();
      await eventually(() => expect(has('.locked')).toBe(true));
      expect(rate()).toBe('1');
    });

    it('do not report a failure that newer ones made up for', async () => {
      openForm(SINGLE);
      await continueToResults();
      await eventually(() => expect(rate()).toBe(TREASURY_PERCENT));
      await wait(500);
      const before = expectedBenefit();

      const failOld = await holdTables(() => true);
      type('#discountRate', '1');
      await wait(300);
      const releaseNew = await holdTables(() => true);
      type('#health0', '1.5');
      failOld(new Error('network'));
      await wait(50);
      expect(has('.stale-banner')).toBe(false);

      releaseNew();
      await eventually(() => expect(expectedBenefit()).not.toBe(before));
      expect(has('.stale-banner')).toBe(false);
    });

    it('report a failure of the newest ones', async () => {
      const release = await holdTables(() => true);
      openForm(SINGLE);
      click('Continue');
      release(new Error('network'));
      await eventually(() =>
        expect(text('.error-banner')).toContain('Something went wrong')
      );
      expect(has('.locked')).toBe(false);
    });

    it('label the results as out of date when a new run fails', async () => {
      openForm(SINGLE);
      await continueToResults();
      await eventually(() => expect(rate()).toBe(TREASURY_PERCENT));
      await wait(500);

      const release = await holdTables(() => true);
      type('#discountRate', '1');
      await wait(300);
      release(new Error('network'));
      await eventually(() =>
        expect(text('.stale-banner')).toContain('out of date')
      );

      // Only a run that finishes takes the label away.
      const releaseDropped = await holdTables(() => true);
      type('#discountRate', '7');
      await wait(300);
      type('#discountRate', '75');
      releaseDropped();
      await wait(100);
      const releaseNext = await holdTables(() => true);
      type('#discountRate', '4');
      expect(text('.stale-banner')).toContain('out of date');
      releaseNext();
      await eventually(() => expect(has('.stale-banner')).toBe(false));
    });

    it('do not count results for someone who has left the page', async () => {
      const release = await holdTables(() => true);
      openForm(SINGLE);
      click('Continue');
      cleanup?.();
      cleanup = null;
      vi.mocked(posthog.capture).mockClear();
      release();
      await wait(100);
      expect(posthog.capture).not.toHaveBeenCalled();
    });

    it.each([
      ['load', undefined],
      ['fail', new Error('network')],
    ])(
      'do not affect the widowed form when they %s after switching to it',
      async (_, outcome) => {
        const release = await holdTables(() => true);
        openForm(SINGLE);
        click('Continue');
        click('Plan as a surviving spouse');
        release(outcome);
        await wait(100);
        expect(text('h2')).toContain('your late spouse');
        expect(has('.error-banner')).toBe(false);
      }
    );
  });

  it('names nobody when a link has an unusable second birthdate', () => {
    openHash('#pia1=2000&dob1=1964-06-15&pia2=900&dob2=1964-13-45');
    expect(text('h2')).toBe('Tell us about you');
    expect(text('label[for="birthdate0"]')).toBe('Your birthdate');
  });
});
