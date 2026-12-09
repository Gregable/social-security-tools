import posthog from 'posthog-js';
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { pushState, replaceState } from '$app/navigation';
import { page as routerPage } from '$app/stores';
import { START_OVER_EVENT } from '$lib/analytics/start-over';
import { isDemo, recipient, spouse } from '$lib/context';
import { clearIntegration } from '$lib/integrations/context';
import { UrlParams } from '$lib/url-params';

vi.mock('posthog-js', () => ({
  default: { capture: vi.fn(), register: vi.fn() },
}));
/**
 * A stand-in for SvelteKit's router, which does not run in a component test.
 * It keeps the two promises the page relies on: pushState and replaceState
 * put the entry's state in `$page.state`, and afterNavigate callbacks run
 * once the page has mounted. Each entry's state is also written to
 * `history.state`, so a test can read "the state of the entry I am on" and
 * later move back onto it with `moveTo`.
 */
vi.mock('$app/stores', async () => {
  const { writable } = await import('svelte/store');
  return { page: writable<{ state: App.PageState }>({ state: {} }) };
});
vi.mock('$app/navigation', async (importOriginal) => {
  const { page } = (await import('$app/stores')) as unknown as {
    page: { set: (value: { state: App.PageState }) => void };
  };
  return {
    ...(await importOriginal<typeof import('$app/navigation')>()),
    afterNavigate: (callback: () => void) => callback(),
    pushState: vi.fn((url: string, state: App.PageState) => {
      history.pushState(state, '', url || window.location.href);
      page.set({ state });
    }),
    replaceState: vi.fn((url: string, state: App.PageState) => {
      history.replaceState(state, '', url || window.location.href);
      page.set({ state });
    }),
  };
});
const router = routerPage as unknown as {
  set: (value: { state: App.PageState }) => void;
};

// A slide with no duration takes Svelte's synchronous path, so nothing is
// still animating when the page changes view or unmounts.
vi.mock('svelte/transition', async (importOriginal) => ({
  ...(await importOriginal<typeof import('svelte/transition')>()),
  slide: () => ({ duration: 0 }),
}));

// The report's recommendation card loads mortality tables and the Treasury
// rate over the network when it mounts. Neither matters here, so both stay
// pending and the card stays in its loading state.
vi.mock('$lib/life-tables', async (importOriginal) => ({
  ...(await importOriginal<typeof import('$lib/life-tables')>()),
  getDeathProbabilityDistribution: vi.fn(() => new Promise(() => {})),
}));
vi.mock('$lib/strategy/data', async (importOriginal) => ({
  ...(await importOriginal<typeof import('$lib/strategy/data')>()),
  fetchRecommendedDiscountRate: vi.fn(() => new Promise(() => {})),
}));

/**
 * happy-dom has no canvas renderer, and the report's charts draw as soon as
 * they mount. This context accepts every drawing call and draws nothing.
 */
function inertCanvasContext(): CanvasRenderingContext2D {
  const textMetrics = { width: 0 };
  const gradient = { addColorStop: () => {} };
  return new Proxy(
    {},
    {
      get(target: Record<string | symbol, unknown>, property) {
        if (property in target) return target[property];
        if (property === 'measureText') return () => textMetrics;
        if (
          property === 'createLinearGradient' ||
          property === 'createRadialGradient'
        ) {
          return () => gradient;
        }
        return () => {};
      },
      set(target: Record<string | symbol, unknown>, property, value) {
        target[property] = value;
        return true;
      },
    }
  ) as unknown as CanvasRenderingContext2D;
}
HTMLCanvasElement.prototype.getContext = (() =>
  inertCanvasContext()) as unknown as HTMLCanvasElement['getContext'];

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
    vi.mocked(pushState).mockClear();
    vi.mocked(replaceState).mockClear();
    vi.restoreAllMocks();
  });

  /**
   * Mounts the page at /calculator plus this hash, and waits for the router
   * to count as started, which is when a report loaded from the URL gets its
   * history entry.
   */
  async function mountPage(hash = ''): Promise<HTMLElement> {
    history.replaceState({}, '', `${window.location.pathname}${hash}`);
    router.set({ state: {} });
    const target = document.createElement('div');
    document.body.appendChild(target);
    const component = mount(CalculatorPage, { target });
    cleanup = () => {
      unmount(component);
      target.remove();
    };
    await Promise.resolve();
    flushSync();
    return target;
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

  function clickButton(scope: ParentNode, label: string): void {
    const button = findButton(scope, label);
    if (!button) throw new Error(`no button labelled "${label}"`);
    button.click();
    flushSync();
  }

  /** Clicks the header's Calculator pill; true if the page handled it. */
  function clickCalculatorPill(page: HTMLElement): boolean {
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
    flushSync();
    return handled;
  }

  /**
   * Back or Forward onto the history entry with this state, as the router
   * reports it. A state taken from `history.state` earlier is an entry of
   * the report that was showing then.
   */
  function moveTo(state: App.PageState): void {
    router.set({ state });
    flushSync();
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

  function loadDemo(page: HTMLElement): void {
    clickButton(page, 'Try the Demo');
    expect(showsReport(page)).toBe(true);
  }

  describe('from a demo report', () => {
    it('shows the demo bar', async () => {
      const page = await mountPage();
      expect(showsEntryScreen(page)).toBe(true);
      expect(demoBar(page)).toBeNull();
      loadDemo(page);
      expect(demoBar(page)).not.toBeNull();
    });

    it('returns to data entry from the bar without asking', async () => {
      const page = await mountPage();
      loadDemo(page);
      clickButton(page, 'Enter your own data');
      expect(showsEntryScreen(page)).toBe(true);
      expect(showsReport(page)).toBe(false);
      expect(demoBar(page)).toBeNull();
      expect(window.scrollTo).toHaveBeenCalledWith(0, 0);
      expect(startOverEvents()).toEqual([{ is_demo: true, trigger: 'bar' }]);
    });

    it('returns to data entry from the Calculator pill without asking', async () => {
      const page = await mountPage();
      loadDemo(page);
      expect(clickCalculatorPill(page)).toBe(true);
      expect(showsEntryScreen(page)).toBe(true);
      expect(confirmDialog(page).open).toBe(false);
      expect(startOverEvents()).toEqual([{ is_demo: true, trigger: 'nav' }]);
    });

    it('returns to data entry when Back leaves the report', async () => {
      const page = await mountPage();
      loadDemo(page);
      moveTo(ENTRY_SCREEN);
      expect(showsEntryScreen(page)).toBe(true);
      expect(startOverEvents()).toEqual([{ is_demo: true, trigger: 'back' }]);
    });

    it('stays on the report when Back moves within it', async () => {
      const page = await mountPage();
      loadDemo(page);
      // Showing the report pushed an entry whose state is now current.
      moveTo(history.state);
      expect(showsReport(page)).toBe(true);
      expect(startOverEvents()).toEqual([]);
    });

    it('marks sidebar section entries as part of the report', async () => {
      const page = await mountPage();
      loadDemo(page);
      const sectionLink = page.querySelector<HTMLElement>('.sideBar li');
      if (!sectionLink) throw new Error('the sidebar has no section links');
      const reportState = history.state;
      sectionLink.click();
      flushSync();
      expect(history.state).not.toEqual(reportState);
      moveTo(history.state);
      expect(showsReport(page)).toBe(true);
    });

    it('does not mistake an earlier report for the current one', async () => {
      const page = await mountPage();
      loadDemo(page);
      const firstReportState = history.state;
      clickButton(page, 'Enter your own data');
      loadDemo(page);
      moveTo(firstReportState);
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
      expect(clickCalculatorPill(page)).toBe(true);
      expect(confirmDialog(page).open).toBe(true);
      expect(showsReport(page)).toBe(true);
      expect(startOverEvents()).toEqual([]);
    });

    it('keeps the report when the user declines', async () => {
      const page = await mountPage(REAL_DATA_HASH);
      clickCalculatorPill(page);
      clickButton(confirmDialog(page), 'Keep my report');
      expect(confirmDialog(page).open).toBe(false);
      expect(showsReport(page)).toBe(true);
      expect(startOverEvents()).toEqual([]);
    });

    it('returns to data entry, and stays there, when the user confirms', async () => {
      const page = await mountPage(REAL_DATA_HASH);
      clickCalculatorPill(page);
      clickButton(confirmDialog(page), 'Start over');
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
      moveTo(ENTRY_SCREEN);
      // Forward brings the report back, so Back discards nothing.
      expect(confirmDialog(page).open).toBe(false);
      expect(showsEntryScreen(page)).toBe(true);
      expect(showsReport(page)).toBe(false);
      expect(new UrlParams().hasValidRecipientParams()).toBe(false);
      expect(startOverEvents()).toEqual([{ is_demo: false, trigger: 'back' }]);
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
      loadDemo(page);
      const reportState = history.state;
      moveTo(ENTRY_SCREEN);
      expect(showsEntryScreen(page)).toBe(true);
      moveTo(reportState);
      expect(showsReport(page)).toBe(true);
      expect(demoBar(page)).not.toBeNull();
      expect(showsEntryScreen(page)).toBe(false);
    });

    it('shows both people of a couple again', async () => {
      const page = await mountPage();
      loadDemo(page);
      const reportState = history.state;
      expect(reportNames(page)).toEqual(['Alex', 'Chris']);
      moveTo(ENTRY_SCREEN);
      moveTo(reportState);
      expect(reportNames(page)).toEqual(['Alex', 'Chris']);
    });

    it('shows a report of real data again, with the same figures', async () => {
      const page = await mountPage(REAL_DATA_HASH);
      const reportState = history.state;
      const before = reportedPia(page);
      expect(before).toContain('$2,000');
      moveTo(ENTRY_SCREEN);
      moveTo(reportState);
      expect(showsReport(page)).toBe(true);
      expect(demoBar(page)).toBeNull();
      expect(reportedPia(page)).toBe(before);
    });

    it('lands on a sidebar section entry of the report it left', async () => {
      const page = await mountPage();
      loadDemo(page);
      const sectionLink = page.querySelector<HTMLElement>('.sideBar li');
      if (!sectionLink) throw new Error('the sidebar has no section links');
      const reportState = history.state;
      sectionLink.click();
      flushSync();
      const sectionState = history.state;
      expect(sectionState).not.toEqual(reportState);
      moveTo(ENTRY_SCREEN);
      moveTo(sectionState);
      expect(showsReport(page)).toBe(true);
    });

    it('lets Back leave the restored report again', async () => {
      const page = await mountPage();
      loadDemo(page);
      const reportState = history.state;
      moveTo(ENTRY_SCREEN);
      moveTo(reportState);
      // Still within the restored report.
      moveTo(reportState);
      expect(showsReport(page)).toBe(true);
      moveTo(ENTRY_SCREEN);
      expect(showsEntryScreen(page)).toBe(true);
    });

    it('does not bring back a report the user chose to start over from', async () => {
      const page = await mountPage(REAL_DATA_HASH);
      const reportState = history.state;
      clickCalculatorPill(page);
      clickButton(confirmDialog(page), 'Start over');
      moveTo(reportState);
      expect(showsEntryScreen(page)).toBe(true);
      expect(showsReport(page)).toBe(false);
    });

    it('does not bring back a demo left with the bar button', async () => {
      const page = await mountPage();
      loadDemo(page);
      const reportState = history.state;
      clickButton(page, 'Enter your own data');
      moveTo(reportState);
      expect(showsEntryScreen(page)).toBe(true);
    });

    it('forgets the report it left once a new report is shown', async () => {
      const page = await mountPage();
      loadDemo(page);
      const firstReportState = history.state;
      moveTo(ENTRY_SCREEN);
      loadDemo(page);
      // The first report's entry is no longer the report on screen.
      moveTo(firstReportState);
      expect(showsEntryScreen(page)).toBe(true);
      // And it is not restored either.
      moveTo(firstReportState);
      expect(showsEntryScreen(page)).toBe(true);
    });
  });

  describe('Back from another page of the site', () => {
    it('shows the report that was left by following a link', async () => {
      const first = await mountPage();
      loadDemo(first);
      const reportState = history.state;
      // A link in the report leads to another page; Back returns to the
      // report's history entry, where the page mounts afresh.
      unmountPage();
      const page = await mountPage();
      expect(showsEntryScreen(page)).toBe(true);
      moveTo(reportState);
      expect(showsReport(page)).toBe(true);
      expect(demoBar(page)).not.toBeNull();
      expect(reportNames(page)).toEqual(['Alex', 'Chris']);
      // And Back from there leaves the report as usual.
      moveTo(ENTRY_SCREEN);
      expect(showsEntryScreen(page)).toBe(true);
    });

    it('shows data entry on an entry that is not the report', async () => {
      const first = await mountPage();
      loadDemo(first);
      unmountPage();
      const page = await mountPage();
      moveTo(ENTRY_SCREEN);
      expect(showsEntryScreen(page)).toBe(true);
      expect(showsReport(page)).toBe(false);
    });
  });

  describe('a report of real data after a demo', () => {
    it('is not treated as sample data', async () => {
      const first = await mountPage();
      loadDemo(first);
      unmountPage();
      const page = await mountPage(REAL_DATA_HASH);
      expect(showsReport(page)).toBe(true);
      expect(demoBar(page)).toBeNull();
      clickCalculatorPill(page);
      expect(confirmDialog(page).open).toBe(true);
    });
  });

  describe('room for the top bar', () => {
    function withTopBar(page: HTMLElement): number {
      return page.querySelectorAll('.with-top-bar').length;
    }

    it('shifts the sliders and every section under the demo bar', async () => {
      const page = await mountPage();
      loadDemo(page);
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
      expect(pushState).not.toHaveBeenCalled();
      loadDemo(page);
      expect(pushState).toHaveBeenCalledTimes(1);
      const sectionLink = page.querySelector<HTMLElement>('.sideBar li');
      if (!sectionLink) throw new Error('the sidebar has no section links');
      sectionLink.click();
      flushSync();
      expect(pushState).toHaveBeenCalledTimes(2);
      // Both entries belong to the same report.
      const [reportEntry, sectionEntry] = vi
        .mocked(pushState)
        .mock.calls.map(([, state]) => state);
      expect(reportEntry.calculatorReport).toBeDefined();
      expect(sectionEntry.calculatorReport).toBe(reportEntry.calculatorReport);
      expect(sectionEntry.reportSection).toBeDefined();
    });

    it('scrolls to a section when Back lands on its entry', async () => {
      const page = await mountPage();
      loadDemo(page);
      const links = page.querySelectorAll<HTMLElement>('.sideBar li');
      links[1].click();
      flushSync();
      const firstSection = history.state as App.PageState;
      links[2].click();
      flushSync();
      const scrolled = vi.mocked(Element.prototype.scrollIntoView);
      scrolled.mockClear();
      moveTo(firstSection);
      expect(scrolled).toHaveBeenCalledTimes(1);
      const target = scrolled.mock.contexts[0] as Element;
      expect(target.id).toBe(firstSection.reportSection);
    });

    it('empties the entry state when starting over in place', async () => {
      const page = await mountPage();
      loadDemo(page);
      clickButton(page, 'Enter your own data');
      expect(replaceState).toHaveBeenCalledTimes(1);
      expect(vi.mocked(replaceState).mock.calls[0][1]).toEqual({});
    });
  });

  describe('when the browser refuses a history change', () => {
    function refuse(): never {
      throw new DOMException('too many history calls', 'SecurityError');
    }

    beforeEach(() => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
    });

    it('still shows the report, and leaves Back alone', async () => {
      const page = await mountPage();
      vi.mocked(pushState).mockImplementationOnce(refuse);
      loadDemo(page);
      expect(demoBar(page)).not.toBeNull();
      expect(console.error).toHaveBeenCalledTimes(1);
      // The report has no entry of its own, so nothing here means "Back
      // went past the report".
      moveTo(ENTRY_SCREEN);
      expect(showsReport(page)).toBe(true);
      // The bar still leads back to data entry.
      clickButton(page, 'Enter your own data');
      expect(showsEntryScreen(page)).toBe(true);
    });

    it('still starts over, without reloading the report from the URL', async () => {
      const page = await mountPage(REAL_DATA_HASH);
      vi.mocked(replaceState).mockImplementationOnce(refuse);
      clickCalculatorPill(page);
      clickButton(confirmDialog(page), 'Start over');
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
      expect(clickCalculatorPill(page)).toBe(false);
      expect(showsEntryScreen(page)).toBe(true);
      expect(startOverEvents()).toEqual([]);
    });

    it('ignores Back', async () => {
      const page = await mountPage();
      moveTo(ENTRY_SCREEN);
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
      loadDemo(page);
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
      loadDemo(page);
      clickButton(page, 'Enter your own data');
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
