import posthog from 'posthog-js';
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GUIDE_WIDGET_USED } from '#lib/analytics/guide-widget.ts';

vi.mock('posthog-js', () => ({ default: { capture: vi.fn() } }));

vi.mock('$app/state', () => ({
  page: { url: new URL('https://ssa.tools/guides/earnings-test') },
}));

const { default: EarningsTestCalculator } = await import(
  '../../routes/guides/earnings-test/EarningsTestCalculator.svelte'
);

type Props = {
  year?: number;
  period?: 'underFra' | 'fraYear';
  fraMonthIndex?: number;
  earnings?: number;
  monthlyBenefit?: number;
};

describe('EarningsTestCalculator', () => {
  const cleanups: (() => void)[] = [];

  beforeEach(() => {
    vi.mocked(posthog.capture).mockClear();
  });

  afterEach(() => {
    for (const cleanup of cleanups.splice(0)) cleanup();
  });

  function render(props: Props = {}): HTMLElement {
    const target = document.createElement('div');
    document.body.appendChild(target);
    const component = mount(EarningsTestCalculator, { target, props });
    cleanups.push(() => {
      unmount(component);
      target.remove();
    });
    flushSync();
    return target;
  }

  function input(target: HTMLElement, name: string): HTMLInputElement {
    const el = target.querySelector<HTMLInputElement>(`input[name="${name}"]`);
    if (!el) throw new Error(`No input named ${name}`);
    return el;
  }

  function setNumber(el: HTMLInputElement, value: string): void {
    el.value = value;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    flushSync();
  }

  it("shows Sarah's figures with the guide's defaults", () => {
    const target = render({
      year: 2027,
      period: 'underFra',
      earnings: 35560,
      monthlyBenefit: 1500,
    });
    const results = target.querySelector('.widget-results')?.textContent ?? '';
    expect(results).toContain('$25,560');
    expect(results).toContain('$10,000');
    expect(results).toContain('$5,000');
    expect(results).toContain('4 checks');
    expect(results).toContain('May');
    expect(results).toContain('$1,000');
    expect(results).toContain('$13,000');
  });

  it('recomputes when earnings change', () => {
    const target = render({ year: 2027, period: 'underFra' });
    setNumber(input(target, 'earnings'), '20000');
    const results = target.querySelector('.widget-results')?.textContent ?? '';
    expect(results).toContain('under the limit');
    expect(results).not.toContain('checks');
  });

  it('switches to the one-for-three rule in the full retirement age year', () => {
    const target = render({
      year: 2027,
      earnings: 73000,
      monthlyBenefit: 2000,
    });
    const fraYear = target.querySelector<HTMLInputElement>(
      'input[type="radio"][value="fraYear"]'
    );
    if (!fraYear) throw new Error('No FRA-year radio');
    fraYear.click();
    flushSync();
    const results = target.querySelector('.widget-results')?.textContent ?? '';
    expect(results).toContain('$67,920');
    expect(results).toContain('$3');
    expect(results).toContain('$1,693');
    expect(results).toContain('1 check');
  });

  // By prop rather than by the month select: happy-dom does not match
  // :checked on an option, which is how Svelte reads a select's value.
  it.each([
    { fraMonthIndex: 7, checks: '7 checks', resume: 'August', kept: '$7,500' },
    { fraMonthIndex: 2, checks: '2 checks', resume: 'March', kept: '$15,000' },
  ])(
    'pays every check from $resume on when that is the month of full retirement age',
    ({ fraMonthIndex, checks, resume, kept }) => {
      const target = render({
        year: 2027,
        period: 'fraYear',
        fraMonthIndex,
        earnings: 200000,
        monthlyBenefit: 1500,
      });
      const results =
        target.querySelector('.widget-results')?.textContent ?? '';
      expect(results).toContain(checks);
      expect(results).toContain(`resume in ${resume}`);
      expect(results).toContain(`${kept} of`);
    }
  );

  it('names one month when a single check is held back', () => {
    const target = render({
      year: 2027,
      period: 'fraYear',
      earnings: 73000,
      monthlyBenefit: 2000,
    });
    const results = target.querySelector('.widget-results')?.textContent ?? '';
    expect(results).toContain('1 check held back, for January, worth');
    expect(results).toContain('resume in February');
    expect(results).not.toContain('through');
  });

  it('says so when the checks before full retirement age cover too little', () => {
    const limited = 'limited to the checks before March';
    const amounts = { year: 2027, monthlyBenefit: 1500 };
    const capped = render({
      ...amounts,
      period: 'fraYear',
      fraMonthIndex: 2,
      earnings: 200000,
    });
    expect(capped.textContent).toContain(limited);

    // $4,080 over the limit is $1,360, which two checks do cover.
    const covered = render({
      ...amounts,
      period: 'fraYear',
      fraMonthIndex: 2,
      earnings: 72000,
    });
    expect(covered.textContent).not.toContain('limited to');

    // All year under full retirement age: the limit is the year's benefits.
    const wholeYear = render({
      ...amounts,
      period: 'underFra',
      earnings: 200000,
    });
    expect(wholeYear.textContent).toContain("limited to the year's benefits");
  });

  it('asks for the month only in the year of full retirement age', () => {
    const under = render({ year: 2027, period: 'underFra' });
    expect(under.querySelector('select[name="fraMonth"]')).toBeNull();
    expect(under.textContent).toContain('Expected earnings from work');

    // Full retirement age is 66 and some months for people reaching it
    // through 2026, so its month is not the birthday month.
    const fraYear = render({ year: 2026, period: 'fraYear' });
    expect(fraYear.querySelector('select[name="fraMonth"]')).not.toBeNull();
    expect(fraYear.textContent).toContain(
      'Earnings before the month you reach full retirement age'
    );
    expect(fraYear.textContent).not.toContain('birthday month');
  });

  it('withholds nothing when full retirement age is reached in January', () => {
    const target = render({
      year: 2027,
      period: 'fraYear',
      fraMonthIndex: 0,
      earnings: 200000,
      monthlyBenefit: 1500,
    });
    const results = target.querySelector('.widget-results')?.textContent ?? '';
    expect(results).toContain('the earnings test does not apply');
    expect(results).toContain('$18,000');
  });

  it('treats an emptied field as zero rather than breaking', () => {
    const target = render({ year: 2027 });
    setNumber(input(target, 'monthlyBenefit'), '');
    const results = target.querySelector('.widget-results')?.textContent ?? '';
    expect(results).toContain('$0');
  });

  it('reports one usage event per page view, without values', () => {
    const target = render({ year: 2027 });
    const earnings = input(target, 'earnings');
    setNumber(earnings, '40000');
    setNumber(earnings, '41000');
    setNumber(input(target, 'monthlyBenefit'), '1600');
    expect(posthog.capture).toHaveBeenCalledTimes(1);
    expect(posthog.capture).toHaveBeenCalledWith(GUIDE_WIDGET_USED, {
      widget: 'earnings-test',
      guide_slug: 'earnings-test',
    });
  });

  it('reports nothing until the reader changes something', () => {
    render({ year: 2027 });
    expect(posthog.capture).not.toHaveBeenCalled();
  });
});
