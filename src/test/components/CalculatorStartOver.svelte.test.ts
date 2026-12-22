import posthog from 'posthog-js';
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { START_OVER_EVENT } from '#lib/analytics/start-over.ts';
import { CURRENT_YEAR } from '#lib/constants.ts';
import { isDemo, recipient, spouse } from '#lib/context.ts';
import { clearIntegration } from '#lib/integrations/context.ts';
import { UrlParams } from '#lib/url-params.ts';
import type {
  AfterNavigate,
  GotoOptions,
  NavigationType,
} from '$app/navigation';
import { goto } from '$app/navigation';
import { installInertCanvas } from '../helpers/inert-canvas';
import { setPageState } from '../helpers/router-page.svelte';

vi.mock('posthog-js', () => ({
  default: { capture: vi.fn(), register: vi.fn() },
}));
/**
 * A stand-in for SvelteKit's router, which does not run in a component test.
 * As in SvelteKit, a shallow goto changes the history entry and `page.state`
 * only after an await, so the page's own updates come first, and then runs
 * the afterNavigate callbacks. Each entry's state is also written to
 * `history.state`, so a test can read "the state of the entry I am on" and
 * later move back onto it with `moveTo`. afterNavigate also runs its callback
 * at once, as for entering the page while it mounts.
 */
vi.mock('$app/state', () => import('../helpers/router-page.svelte'));
vi.mock('$app/navigation', async (importOriginal) => {
  const { setPageState } = await import('../helpers/router-page.svelte');
  const { onDestroy } = await import('svelte');
  type Callback = (navigation: AfterNavigate) => void;
  const callbacks = new Set<Callback>();
  const navigation = (type: NavigationType, shallow: boolean) =>
    ({ type, shallow }) as AfterNavigate;
  return {
    ...(await importOriginal<typeof import('$app/navigation')>()),
    afterNavigate: (callback: Callback) => {
      callbacks.add(callback);
      onDestroy(() => callbacks.delete(callback));
      callback(navigation('enter', false));
    },
    goto: vi.fn(async (url: string, options: GotoOptions = {}) => {
      if (!options.shallow)
        throw new Error('the page only makes shallow gotos');
      await Promise.resolve();
      const state = options.state ?? {};
      const change = options.replace ? history.replaceState : history.pushState;
      change.call(history, state, '', url || window.location.href);
      setPageState(state);
      for (const callback of callbacks) callback(navigation('goto', true));
    }),
  };
});

// A slide with no duration takes Svelte's synchronous path, so nothing is
// still animating when the page changes view or unmounts.
vi.mock('svelte/transition', async (importOriginal) => ({
  ...(await importOriginal<typeof import('svelte/transition')>()),
  slide: () => ({ duration: 0 }),
}));

// The report's recommendation card loads mortality tables and the Treasury
// rate over the network when it mounts. Neither matters here, so both stay
// pending and the card stays in its loading state.
vi.mock('#lib/life-tables.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('#lib/life-tables.ts')>()),
  getDeathProbabilityDistribution: vi.fn(() => new Promise(() => {})),
}));
vi.mock('#lib/strategy/data/index.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('#lib/strategy/data/index.ts')>()),
  fetchRecommendedDiscountRate: vi.fn(() => new Promise(() => {})),
}));

// The report's charts draw as soon as they mount.
installInertCanvas();

// The page's <svelte:head> includes an external analytics script. happy-dom
// does not load scripts, and reports each refusal as an error unless told
// that a script it did not load counts as loaded.
interface HappyDomSettings {
  handleDisabledFileLoadingAsSuccess: boolean;
}
const happyDom = (
  window as unknown as { happyDOM?: { settings: HappyDomSettings } }
).happyDOM;
if (happyDom) happyDom.settings.handleDisabledFileLoadingAsSuccess = true;

// happy-dom has no IntersectionObserver; scroll tracking is not under test.
class NoopIntersectionObserver {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}
vi.stubGlobal('IntersectionObserver', NoopIntersectionObserver);

const { default: CalculatorPage } = await import(
  '../../routes/calculator/+page.svelte'
);

/** A report loaded from the URL stands in for one built from a real paste. */
const REAL_DATA_HASH = '#pia1=2000&dob1=1965-06-02';

/**
 * Leaving the calculator's report for the data entry screen: from the demo
 * bar, from the Calculator pill in the header, and with the browser's Back
 * button. A report of the user's own data asks before it is discarded; the
 * demo does not.
 */
describe('/calculator start over', () => {
  let cleanup: (() => void) | null = null;

  beforeEach(() => {
    vi.mocked(posthog.capture).mockClear();
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    // The sidebar scrolls a section into view; happy-dom does not implement it.
    Element.prototype.scrollIntoView = vi.fn();
  });

  afterEach(() => {
    unmountPage();
    // The stores outlive a page; no test may lean on what another left.
    recipient.set(null);
    spouse.set(null);
    isDemo.set(false);
    clearIntegration();
    window.sessionStorage.clear();
    history.replaceState(null, '', window.location.pathname);
    vi.mocked(goto).mockClear();
    vi.restoreAllMocks();
  });

  /**
   * Mounts the page at /calculator plus this hash, and waits for the router
   * to count as started, which is when a report loaded from the URL gets its
   * history entry.
   */
  async function mountPage(hash = ''): Promise<HTMLElement> {
    history.replaceState({}, '', `${window.location.pathname}${hash}`);
    setPageState({});
    const target = document.createElement('div');
    document.body.appendChild(target);
    const component = mount(CalculatorPage, { target });
    cleanup = () => {
      unmount(component);
      target.remove();
    };
    await settle();
    return target;
  }

  /**
   * Waits for the page to finish reacting to the last action. History
   * changes come after an await, and the page's reactions to them a few
   * microtasks later; a zero-length timeout lets all of them run.
   */
  async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 0));
    flushSync();
  }

  /** Leaves the page, as following a link to another page would. */
  function unmountPage(): void {
    cleanup?.();
    cleanup = null;
  }

  /** The names heading each person's part of the report. */
  function reportNames(page: HTMLElement): string[] {
    return [...page.querySelectorAll('h1.recipientName')].map(
      (heading) => heading.textContent?.trim() ?? ''
    );
  }

  function findButton(scope: ParentNode, label: string) {
    return [...scope.querySelectorAll('button')].find(
      (candidate) => candidate.textContent?.trim() === label
    );
  }

  async function clickButton(scope: ParentNode, label: string): Promise<void> {
    const button = findButton(scope, label);
    if (!button) throw new Error(`no button labelled "${label}"`);
    button.click();
    await settle();
  }

  /** Clicks the header's Calculator pill; true if the page handled it. */
  async function clickCalculatorPill(page: HTMLElement): Promise<boolean> {
    const link = [...page.querySelectorAll('nav a')].find(
      (candidate) => candidate.textContent?.trim() === 'Calculator'
    );
    if (!link) throw new Error('no Calculator pill');
    let handled = false;
    const record = (event: Event) => {
      handled = event.defaultPrevented;
      // Never let the test follow the link.
      event.preventDefault();
    };
    document.addEventListener('click', record);
    link.dispatchEvent(
      new MouseEvent('click', { bubbles: true, cancelable: true })
    );
    document.removeEventListener('click', record);
    await settle();
    return handled;
  }

  /**
   * Back or Forward onto the history entry with this state, as the router
   * reports it. A state taken from `history.state` earlier is an entry of
   * the report that was showing then.
   */
  async function moveTo(state: App.PageState): Promise<void> {
    setPageState(state);
    await settle();
  }

  /** The entry the data entry screen was first shown on. */
  const ENTRY_SCREEN: App.PageState = {};

  function showsEntryScreen(page: HTMLElement): boolean {
    return findButton(page, 'Try the Demo') !== undefined;
  }

  function showsReport(page: HTMLElement): boolean {
    return page.querySelector('[data-sidebarsection]') !== null;
  }

  function demoBar(page: HTMLElement): Element | null {
    return page.querySelector('.demoBar');
  }

  function confirmDialog(page: HTMLElement): HTMLDialogElement {
    const dialog = page.querySelector<HTMLDialogElement>(
      'dialog[aria-labelledby="start-over-heading"]'
    );
    if (!dialog) throw new Error('the page has no start over dialog');
    return dialog;
  }

  function startOverEvents(): unknown[] {
    return vi
      .mocked(posthog.capture)
      .mock.calls.filter(([name]) => name === START_OVER_EVENT)
      .map(([, properties]) => properties);
  }

  async function loadDemo(page: HTMLElement): Promise<void> {
    await clickButton(page, 'Try the Demo');
    expect(showsReport(page)).toBe(true);
  }

  // Where the demo report's first sliders are among all of its sliders.
  const ALEX_YEARS = 0;
  const ALEX_WAGE = 1;
  const ALEX_FILING_AGE = 2;
  const CHRIS_YEARS = 3;
  const CHRIS_FILING_AGE = 5;

  function sliders(page: HTMLElement): HTMLElement[] {
    return [...page.querySelectorAll<HTMLElement>('[role=slider]')];
  }

  async function pressKeys(
    page: HTMLElement,
    slider: number,
    ...keys: string[]
  ): Promise<void> {
    const handle = sliders(page)[slider];
    handle.focus();
    for (const key of keys) {
      handle.dispatchEvent(
        new KeyboardEvent('keydown', { key, bubbles: true })
      );
      flushSync();
    }
    await settle();
  }

  /** The boxes for editing each future year's earnings, if Edit is on. */
  function editBoxes(page: HTMLElement): HTMLInputElement[] {
    return [...page.querySelectorAll<HTMLInputElement>('.earnings-input')];
  }

  /**
   * Turns on Edit for each person's future earnings. Edit is offered only to
   * someone with years left to work, which the couple will one day not have.
   */
  async function turnOnEdit(page: HTMLElement): Promise<void> {
    await pressKeys(page, ALEX_YEARS, 'End');
    await pressKeys(page, CHRIS_YEARS, 'End');
    for (const toggle of page.querySelectorAll<HTMLElement>('.toggle-input')) {
      toggle.click();
    }
    await settle();
  }

  /** Everything the user can set on a report, and the PIAs that follow. */
  interface ReportSettings {
    sliders: (string | null)[];
    editedWages: string[];
    pias: string[];
  }

  function reportSettings(page: HTMLElement): ReportSettings {
    return {
      sliders: sliders(page).map((s) => s.getAttribute('aria-valuetext')),
      editedWages: editBoxes(page).map((box) => box.value),
      pias: [...page.querySelectorAll('.pia-banner b')].map(
        (pia) => pia.textContent ?? ''
      ),
    };
  }

  /** Moves the sliders of both people in the demo away from the defaults. */
  async function changeDemoSliders(page: HTMLElement): Promise<void> {
    const before = reportSettings(page);
    await pressKeys(page, ALEX_WAGE, 'PageUp', 'PageUp');
    await pressKeys(page, ALEX_YEARS, 'End');
    await pressKeys(page, ALEX_FILING_AGE, 'End');
    await pressKeys(page, CHRIS_YEARS, 'End', 'ArrowLeft');
    await pressKeys(page, CHRIS_FILING_AGE, 'Home');
    const after = reportSettings(page);
    for (const moved of [
      ALEX_YEARS,
      ALEX_WAGE,
      ALEX_FILING_AGE,
      CHRIS_YEARS,
      CHRIS_FILING_AGE,
    ]) {
      expect(after.sliders[moved]).not.toBe(before.sliders[moved]);
    }
    expect(after.pias).not.toEqual(before.pias);
  }

  describe('from a demo report', () => {
    it('shows the demo bar', async () => {
      const page = await mountPage();
      expect(showsEntryScreen(page)).toBe(true);
      expect(demoBar(page)).toBeNull();
      await loadDemo(page);
      expect(demoBar(page)).not.toBeNull();
    });

    it('returns to data entry from the bar without asking', async () => {
      const page = await mountPage();
      await loadDemo(page);
      await clickButton(page, 'Enter your own data');
      expect(showsEntryScreen(page)).toBe(true);
      expect(showsReport(page)).toBe(false);
      expect(demoBar(page)).toBeNull();
      expect(window.scrollTo).toHaveBeenCalledWith(0, 0);
      expect(startOverEvents()).toEqual([{ is_demo: true, trigger: 'bar' }]);
    });

    it('returns to data entry from the Calculator pill without asking', async () => {
      const page = await mountPage();
      await loadDemo(page);
      expect(await clickCalculatorPill(page)).toBe(true);
      expect(showsEntryScreen(page)).toBe(true);
      expect(confirmDialog(page).open).toBe(false);
      expect(startOverEvents()).toEqual([{ is_demo: true, trigger: 'nav' }]);
    });

    it('returns to data entry when Back leaves the report', async () => {
      const page = await mountPage();
      await loadDemo(page);
      await moveTo(ENTRY_SCREEN);
      expect(showsEntryScreen(page)).toBe(true);
      expect(startOverEvents()).toEqual([{ is_demo: true, trigger: 'back' }]);
    });

    it('stays on the report when Back moves within it', async () => {
      const page = await mountPage();
      await loadDemo(page);
      // Showing the report pushed an entry whose state is now current.
      await moveTo(history.state);
      expect(showsReport(page)).toBe(true);
      expect(startOverEvents()).toEqual([]);
    });

    it('marks sidebar section entries as part of the report', async () => {
      const page = await mountPage();
      await loadDemo(page);
      const sectionLink = page.querySelector<HTMLElement>('.sideBar li');
      if (!sectionLink) throw new Error('the sidebar has no section links');
      const reportState = history.state;
      sectionLink.click();
      await settle();
      expect(history.state).not.toEqual(reportState);
      await moveTo(history.state);
      expect(showsReport(page)).toBe(true);
    });

    it('does not mistake an earlier report for the current one', async () => {
      const page = await mountPage();
      await loadDemo(page);
      const firstReportState = history.state;
      await clickButton(page, 'Enter your own data');
      await loadDemo(page);
      await moveTo(firstReportState);
      expect(showsEntryScreen(page)).toBe(true);
    });
  });

  describe('from a report of real data', () => {
    it('shows no demo bar', async () => {
      const page = await mountPage(REAL_DATA_HASH);
      expect(showsReport(page)).toBe(true);
      expect(demoBar(page)).toBeNull();
    });

    it('asks before the Calculator pill discards the report', async () => {
      const page = await mountPage(REAL_DATA_HASH);
      expect(await clickCalculatorPill(page)).toBe(true);
      expect(confirmDialog(page).open).toBe(true);
      expect(showsReport(page)).toBe(true);
      expect(startOverEvents()).toEqual([]);
    });

    it('keeps the report when the user declines', async () => {
      const page = await mountPage(REAL_DATA_HASH);
      await clickCalculatorPill(page);
      await clickButton(confirmDialog(page), 'Keep my report');
      expect(confirmDialog(page).open).toBe(false);
      expect(showsReport(page)).toBe(true);
      expect(startOverEvents()).toEqual([]);
    });

    it('returns to data entry, and stays there, when the user confirms', async () => {
      const page = await mountPage(REAL_DATA_HASH);
      await clickCalculatorPill(page);
      await clickButton(confirmDialog(page), 'Start over');
      // The URL no longer describes a person, or data entry would load the
      // same report again as soon as it appeared.
      expect(new UrlParams().hasValidRecipientParams()).toBe(false);
      expect(showsEntryScreen(page)).toBe(true);
      expect(showsReport(page)).toBe(false);
      expect(confirmDialog(page).open).toBe(false);
      expect(startOverEvents()).toEqual([{ is_demo: false, trigger: 'nav' }]);
    });

    it('returns to data entry on Back without asking', async () => {
      const page = await mountPage(REAL_DATA_HASH);
      await moveTo(ENTRY_SCREEN);
      // Forward brings the report back, so Back discards nothing.
      expect(confirmDialog(page).open).toBe(false);
      expect(showsEntryScreen(page)).toBe(true);
      expect(showsReport(page)).toBe(false);
      expect(new UrlParams().hasValidRecipientParams()).toBe(false);
      expect(startOverEvents()).toEqual([{ is_demo: false, trigger: 'back' }]);
    });
  });

  describe('data entry after starting over', () => {
    const NAMED_DATA_HASH = '#pia1=2000&dob1=1965-06-02&name1=Alex';

    /** Enters a PIA on the data entry screen, which then asks for a birthdate. */
    async function enterPia(page: HTMLElement, amount: number): Promise<void> {
      const input = page.querySelector<HTMLInputElement>('#piaInput');
      if (!input) throw new Error('data entry has no PIA field');
      input.value = String(amount);
      input.dispatchEvent(new Event('input', { bubbles: true }));
      flushSync();
      const submit = page.querySelector<HTMLButtonElement>('.piaEntry button');
      if (!submit) throw new Error('data entry has no PIA button');
      submit.click();
      await settle();
    }

    /** What the birthdate question's month, day and year fields hold. */
    function birthdateFields(page: HTMLElement): string[] {
      return ['month', 'day', 'year'].map((part) => {
        const field = page.querySelector<HTMLInputElement>(
          `#birthdate-${part}`
        );
        if (!field) throw new Error(`no birthdate ${part} field`);
        return field.value;
      });
    }

    // Data entry fills its questions from names and birthdates in the URL.
    // Those in the URL now belong to the report just left, so they must be
    // gone before data entry appears.
    it('asks for a new birthdate after confirming', async () => {
      const page = await mountPage(NAMED_DATA_HASH);
      await clickCalculatorPill(page);
      await clickButton(confirmDialog(page), 'Start over');
      await enterPia(page, 1500);
      expect(birthdateFields(page)).toEqual(['', '', '']);
    });

    it('asks for a new birthdate after Back', async () => {
      const page = await mountPage(NAMED_DATA_HASH);
      await moveTo(ENTRY_SCREEN);
      await enterPia(page, 1500);
      expect(birthdateFields(page)).toEqual(['', '', '']);
    });
  });

  describe('Forward after Back', () => {
    /** The report's "Primary Insurance Amount (PIA): $X / month" line. */
    function reportedPia(page: HTMLElement): string {
      const banner = page.querySelector('.pia-banner');
      if (!banner) throw new Error('the report has no PIA line');
      return banner.textContent ?? '';
    }

    it('shows the demo report again', async () => {
      const page = await mountPage();
      await loadDemo(page);
      const reportState = history.state;
      await moveTo(ENTRY_SCREEN);
      expect(showsEntryScreen(page)).toBe(true);
      await moveTo(reportState);
      expect(showsReport(page)).toBe(true);
      expect(demoBar(page)).not.toBeNull();
      expect(showsEntryScreen(page)).toBe(false);
    });

    it('shows both people of a couple again', async () => {
      const page = await mountPage();
      await loadDemo(page);
      const reportState = history.state;
      expect(reportNames(page)).toEqual(['Alex', 'Chris']);
      await moveTo(ENTRY_SCREEN);
      await moveTo(reportState);
      expect(reportNames(page)).toEqual(['Alex', 'Chris']);
    });

    it('shows a report of real data again, with the same figures', async () => {
      const page = await mountPage(REAL_DATA_HASH);
      const reportState = history.state;
      const before = reportedPia(page);
      expect(before).toContain('$2,000');
      await moveTo(ENTRY_SCREEN);
      await moveTo(reportState);
      expect(showsReport(page)).toBe(true);
      expect(demoBar(page)).toBeNull();
      expect(reportedPia(page)).toBe(before);
    });

    it('keeps the future earnings and filing ages the user set', async () => {
      const page = await mountPage();
      await loadDemo(page);
      await changeDemoSliders(page);
      const reportState = history.state;
      const settings = reportSettings(page);
      await moveTo(ENTRY_SCREEN);
      await moveTo(reportState);
      expect(reportSettings(page)).toEqual(settings);
    });

    it('keeps the wage of someone who plans no more years of work', async () => {
      const lastYear = CURRENT_YEAR - 1;
      const page = await mountPage(
        `#earnings1=${lastYear}:50000&dob1=${CURRENT_YEAR - 40}-06-02`
      );
      await pressKeys(page, 1, 'PageUp');
      await pressKeys(page, 0, 'Home');
      const reportState = history.state;
      const settings = reportSettings(page);
      expect(settings.sliders.slice(0, 2)).toEqual(['0', '$55,000']);
      await moveTo(ENTRY_SCREEN);
      await moveTo(reportState);
      expect(reportSettings(page)).toEqual(settings);
    });

    it('keeps the filing age of someone who entered only a PIA', async () => {
      const page = await mountPage(REAL_DATA_HASH);
      await pressKeys(page, 0, 'End');
      const reportState = history.state;
      const settings = reportSettings(page);
      expect(settings.sliders).toEqual(['70']);
      await moveTo(ENTRY_SCREEN);
      await moveTo(reportState);
      expect(reportSettings(page)).toEqual(settings);
    });

    it('keeps future earnings that were edited year by year', async () => {
      const page = await mountPage();
      await loadDemo(page);
      await turnOnEdit(page);
      await pressKeys(page, ALEX_YEARS, 'Home', 'ArrowRight', 'ArrowRight');
      const box = editBoxes(page)[0];
      box.value = '30000';
      box.dispatchEvent(new Event('change', { bubbles: true }));
      await settle();
      const reportState = history.state;
      const settings = reportSettings(page);
      expect(settings.editedWages[0]).toBe('30,000');
      // Alex's two years and Chris's 35.
      expect(settings.editedWages).toHaveLength(37);
      await moveTo(ENTRY_SCREEN);
      await moveTo(reportState);
      expect(reportSettings(page)).toEqual(settings);
    });

    it('lands on a sidebar section entry of the report it left', async () => {
      const page = await mountPage();
      await loadDemo(page);
      const sectionLink = page.querySelector<HTMLElement>('.sideBar li');
      if (!sectionLink) throw new Error('the sidebar has no section links');
      const reportState = history.state;
      sectionLink.click();
      await settle();
      const sectionState = history.state;
      expect(sectionState).not.toEqual(reportState);
      await moveTo(ENTRY_SCREEN);
      await moveTo(sectionState);
      expect(showsReport(page)).toBe(true);
    });

    it('lets Back leave the restored report again', async () => {
      const page = await mountPage();
      await loadDemo(page);
      const reportState = history.state;
      await moveTo(ENTRY_SCREEN);
      await moveTo(reportState);
      // Still within the restored report.
      await moveTo(reportState);
      expect(showsReport(page)).toBe(true);
      await moveTo(ENTRY_SCREEN);
      expect(showsEntryScreen(page)).toBe(true);
    });

    it('does not bring back a report the user chose to start over from', async () => {
      const page = await mountPage(REAL_DATA_HASH);
      const reportState = history.state;
      await clickCalculatorPill(page);
      await clickButton(confirmDialog(page), 'Start over');
      await moveTo(reportState);
      expect(showsEntryScreen(page)).toBe(true);
      expect(showsReport(page)).toBe(false);
    });

    it('does not bring back a demo left with the bar button', async () => {
      const page = await mountPage();
      await loadDemo(page);
      const reportState = history.state;
      await clickButton(page, 'Enter your own data');
      await moveTo(reportState);
      expect(showsEntryScreen(page)).toBe(true);
    });

    it('forgets the report it left once a new report is shown', async () => {
      const page = await mountPage();
      await loadDemo(page);
      const firstReportState = history.state;
      await moveTo(ENTRY_SCREEN);
      await loadDemo(page);
      // The first report's entry is no longer the report on screen.
      await moveTo(firstReportState);
      expect(showsEntryScreen(page)).toBe(true);
      // And it is not restored either.
      await moveTo(firstReportState);
      expect(showsEntryScreen(page)).toBe(true);
    });
  });

  describe('Back from another page of the site', () => {
    it('shows the report that was left by following a link', async () => {
      const first = await mountPage();
      await loadDemo(first);
      const reportState = history.state;
      // A link in the report leads to another page; Back returns to the
      // report's history entry, where the page mounts afresh.
      unmountPage();
      const page = await mountPage();
      expect(showsEntryScreen(page)).toBe(true);
      await moveTo(reportState);
      expect(showsReport(page)).toBe(true);
      expect(demoBar(page)).not.toBeNull();
      expect(reportNames(page)).toEqual(['Alex', 'Chris']);
      // And Back from there leaves the report as usual.
      await moveTo(ENTRY_SCREEN);
      expect(showsEntryScreen(page)).toBe(true);
    });

    it('keeps what the user set', async () => {
      const first = await mountPage();
      await loadDemo(first);
      await changeDemoSliders(first);
      const reportState = history.state;
      const settings = reportSettings(first);
      unmountPage();
      const page = await mountPage();
      await moveTo(reportState);
      expect(reportSettings(page)).toEqual(settings);
    });

    it('shows data entry on an entry that is not the report', async () => {
      const first = await mountPage();
      await loadDemo(first);
      unmountPage();
      const page = await mountPage();
      await moveTo(ENTRY_SCREEN);
      expect(showsEntryScreen(page)).toBe(true);
      expect(showsReport(page)).toBe(false);
    });
  });

  describe('a new report after starting over', () => {
    it('does not start with Edit on for either person', async () => {
      const page = await mountPage();
      await loadDemo(page);
      await turnOnEdit(page);
      expect(editBoxes(page)).toHaveLength(70);
      await clickButton(page, 'Enter your own data');
      await loadDemo(page);
      await pressKeys(page, ALEX_YEARS, 'End');
      await pressKeys(page, CHRIS_YEARS, 'End');
      expect(editBoxes(page)).toHaveLength(0);
    });

    it('starts with the default future earnings and filing ages', async () => {
      const page = await mountPage();
      await loadDemo(page);
      const defaults = reportSettings(page);
      await changeDemoSliders(page);
      await clickButton(page, 'Enter your own data');
      await loadDemo(page);
      expect(reportSettings(page)).toEqual(defaults);
    });
  });

  describe('a report of real data after a demo', () => {
    it('is not treated as sample data', async () => {
      const first = await mountPage();
      await loadDemo(first);
      unmountPage();
      const page = await mountPage(REAL_DATA_HASH);
      expect(showsReport(page)).toBe(true);
      expect(demoBar(page)).toBeNull();
      await clickCalculatorPill(page);
      expect(confirmDialog(page).open).toBe(true);
    });
  });

  describe('room for the top bar', () => {
    function withTopBar(page: HTMLElement): number {
      return page.querySelectorAll('.with-top-bar').length;
    }

    it('shifts the sliders and every section under the demo bar', async () => {
      const page = await mountPage();
      await loadDemo(page);
      expect(page.querySelector('.sliders.with-top-bar')).not.toBeNull();
      expect(
        page.querySelector('[data-sidebarsection]:not(.with-top-bar)')
      ).toBeNull();
    });

    it('leaves no gap when there is no bar', async () => {
      const page = await mountPage(REAL_DATA_HASH);
      expect(showsReport(page)).toBe(true);
      expect(withTopBar(page)).toBe(0);
    });
  });

  describe('history entries', () => {
    it('keep the URL the report was loaded from', async () => {
      const page = await mountPage(REAL_DATA_HASH);
      expect(showsReport(page)).toBe(true);
      // A reload, or a copied link, must still describe this report.
      expect(window.location.hash).toBe(REAL_DATA_HASH);
    });

    it('are made through the router, so Back from another page finds them', async () => {
      const page = await mountPage();
      expect(goto).not.toHaveBeenCalled();
      await loadDemo(page);
      expect(goto).toHaveBeenCalledTimes(1);
      const sectionLink = page.querySelector<HTMLElement>('.sideBar li');
      if (!sectionLink) throw new Error('the sidebar has no section links');
      sectionLink.click();
      await settle();
      expect(goto).toHaveBeenCalledTimes(2);
      // Both are new entries of this page, and belong to the same report.
      const options = vi.mocked(goto).mock.calls.map(([, opts]) => opts);
      for (const opts of options) {
        expect(opts).toMatchObject({ shallow: true });
        expect(opts?.replace).toBeFalsy();
      }
      const [reportEntry, sectionEntry] = options.map((opts) => opts?.state);
      expect(reportEntry.calculatorReport).toBeDefined();
      expect(sectionEntry.calculatorReport).toBe(reportEntry.calculatorReport);
      expect(sectionEntry.reportSection).toBeDefined();
    });

    it('scrolls to a section when Back lands on its entry', async () => {
      const page = await mountPage();
      await loadDemo(page);
      const links = page.querySelectorAll<HTMLElement>('.sideBar li');
      links[1].click();
      await settle();
      const firstSection = history.state as App.PageState;
      links[2].click();
      await settle();
      const scrolled = vi.mocked(Element.prototype.scrollIntoView);
      scrolled.mockClear();
      await moveTo(firstSection);
      expect(scrolled).toHaveBeenCalledTimes(1);
      const target = scrolled.mock.contexts[0] as Element;
      expect(target.id).toBe(firstSection.reportSection);
    });

    it('empties the entry state when starting over in place', async () => {
      const page = await mountPage();
      await loadDemo(page);
      await clickButton(page, 'Enter your own data');
      expect(goto).toHaveBeenCalledTimes(2);
      expect(vi.mocked(goto).mock.calls[1][1]).toEqual({
        shallow: true,
        replace: true,
        state: {},
      });
    });
  });

  describe('when the browser refuses a history change', () => {
    function refuse(): Promise<never> {
      return Promise.reject(
        new DOMException('too many history calls', 'SecurityError')
      );
    }

    beforeEach(() => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
    });

    it('still shows the report, and leaves Back alone', async () => {
      const page = await mountPage();
      vi.mocked(goto).mockImplementationOnce(refuse);
      await loadDemo(page);
      expect(demoBar(page)).not.toBeNull();
      expect(console.error).toHaveBeenCalledTimes(1);
      // The report has no entry of its own, so nothing here means "Back
      // went past the report".
      await moveTo(ENTRY_SCREEN);
      expect(showsReport(page)).toBe(true);
      // The bar still leads back to data entry.
      await clickButton(page, 'Enter your own data');
      expect(showsEntryScreen(page)).toBe(true);
    });

    it('still starts over, without reloading the report from the URL', async () => {
      const page = await mountPage(REAL_DATA_HASH);
      vi.mocked(goto).mockImplementationOnce(refuse);
      await clickCalculatorPill(page);
      await clickButton(confirmDialog(page), 'Start over');
      // The URL could not be tidied, so it still describes the report.
      expect(new UrlParams().hasValidRecipientParams()).toBe(true);
      expect(showsEntryScreen(page)).toBe(true);
      expect(showsReport(page)).toBe(false);
      expect(confirmDialog(page).open).toBe(false);
      expect(console.error).toHaveBeenCalledTimes(1);
    });
  });

  describe('on the data entry screen', () => {
    it('leaves the Calculator pill as an ordinary link', async () => {
      const page = await mountPage();
      expect(await clickCalculatorPill(page)).toBe(false);
      expect(showsEntryScreen(page)).toBe(true);
      expect(startOverEvents()).toEqual([]);
    });

    it('ignores Back', async () => {
      const page = await mountPage();
      await moveTo(ENTRY_SCREEN);
      expect(showsEntryScreen(page)).toBe(true);
      expect(startOverEvents()).toEqual([]);
    });
  });

  describe('a demo report under an integration', () => {
    const INTEGRATION_HASH = '#integration=opensocialsecurity.com';

    function integrationSection(page: HTMLElement): Element | null {
      return page.querySelector('[data-integration="true"]');
    }

    it('replaces the integration strip with the demo bar and keeps the report end section', async () => {
      const page = await mountPage(INTEGRATION_HASH);
      // The integration's banner is loaded with a dynamic import.
      await vi.waitFor(() => {
        flushSync();
        expect(page.querySelector('.intro-banner')).not.toBeNull();
      });
      await loadDemo(page);
      await vi.waitFor(() => {
        flushSync();
        expect(integrationSection(page)).not.toBeNull();
      });
      expect(demoBar(page)).not.toBeNull();
      expect(page.querySelector('.intro-banner')).toBeNull();
      expect(page.querySelector('.cta-container')).toBeNull();
    });

    it('keeps the integration when starting over', async () => {
      const page = await mountPage(INTEGRATION_HASH);
      await vi.waitFor(() => {
        flushSync();
        expect(page.querySelector('.intro-banner')).not.toBeNull();
      });
      await loadDemo(page);
      await clickButton(page, 'Enter your own data');
      expect(new UrlParams().getIntegration()).toBe('opensocialsecurity.com');
      expect(showsEntryScreen(page)).toBe(true);
      // Showing the report reloaded the integration's components.
      await vi.waitFor(() => {
        flushSync();
        expect(page.querySelector('.intro-banner')).not.toBeNull();
      });
    });
  });
});
