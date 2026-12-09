import posthog from 'posthog-js';
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { START_OVER_EVENT } from '$lib/analytics/start-over';
import { clearIntegration } from '$lib/integrations/context';
import { UrlParams } from '$lib/url-params';

vi.mock('posthog-js', () => ({
  default: { capture: vi.fn(), register: vi.fn() },
}));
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
    cleanup?.();
    cleanup = null;
    clearIntegration();
    window.sessionStorage.clear();
    history.replaceState(null, '', window.location.pathname);
    vi.restoreAllMocks();
  });

  function mountPage(hash = ''): HTMLElement {
    history.replaceState(null, '', `${window.location.pathname}${hash}`);
    const target = document.createElement('div');
    document.body.appendChild(target);
    const component = mount(CalculatorPage, { target });
    cleanup = () => {
      unmount(component);
      target.remove();
    };
    flushSync();
    return target;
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

  /** What the browser does on Back: fires popstate with that entry's state. */
  function goBackTo(state: unknown): void {
    window.dispatchEvent(new PopStateEvent('popstate', { state }));
    flushSync();
  }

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
    it('shows the demo bar', () => {
      const page = mountPage();
      expect(showsEntryScreen(page)).toBe(true);
      expect(demoBar(page)).toBeNull();
      loadDemo(page);
      expect(demoBar(page)).not.toBeNull();
    });

    it('returns to data entry from the bar without asking', () => {
      const page = mountPage();
      loadDemo(page);
      clickButton(page, 'Enter your own data');
      expect(showsEntryScreen(page)).toBe(true);
      expect(showsReport(page)).toBe(false);
      expect(demoBar(page)).toBeNull();
      expect(window.scrollTo).toHaveBeenCalledWith(0, 0);
      expect(startOverEvents()).toEqual([{ is_demo: true, trigger: 'bar' }]);
    });

    it('returns to data entry from the Calculator pill without asking', () => {
      const page = mountPage();
      loadDemo(page);
      expect(clickCalculatorPill(page)).toBe(true);
      expect(showsEntryScreen(page)).toBe(true);
      expect(confirmDialog(page).open).toBe(false);
      expect(startOverEvents()).toEqual([{ is_demo: true, trigger: 'nav' }]);
    });

    it('returns to data entry when Back leaves the report', () => {
      const page = mountPage();
      loadDemo(page);
      goBackTo(null);
      expect(showsEntryScreen(page)).toBe(true);
      expect(startOverEvents()).toEqual([{ is_demo: true, trigger: 'back' }]);
    });

    it('stays on the report when Back moves within it', () => {
      const page = mountPage();
      loadDemo(page);
      // Showing the report pushed an entry whose state is now current.
      goBackTo(history.state);
      expect(showsReport(page)).toBe(true);
      expect(startOverEvents()).toEqual([]);
    });

    it('marks sidebar section entries as part of the report', () => {
      const page = mountPage();
      loadDemo(page);
      const sectionLink = page.querySelector<HTMLElement>('.sideBar li');
      if (!sectionLink) throw new Error('the sidebar has no section links');
      sectionLink.click();
      flushSync();
      goBackTo(history.state);
      expect(showsReport(page)).toBe(true);
    });

    it('does not mistake an earlier report for the current one', () => {
      const page = mountPage();
      loadDemo(page);
      const firstReportState = history.state;
      clickButton(page, 'Enter your own data');
      loadDemo(page);
      goBackTo(firstReportState);
      expect(showsEntryScreen(page)).toBe(true);
    });
  });

  describe('from a report of real data', () => {
    it('shows no demo bar', () => {
      const page = mountPage(REAL_DATA_HASH);
      expect(showsReport(page)).toBe(true);
      expect(demoBar(page)).toBeNull();
    });

    it('asks before the Calculator pill discards the report', () => {
      const page = mountPage(REAL_DATA_HASH);
      expect(clickCalculatorPill(page)).toBe(true);
      expect(confirmDialog(page).open).toBe(true);
      expect(showsReport(page)).toBe(true);
      expect(startOverEvents()).toEqual([]);
    });

    it('keeps the report when the user declines', () => {
      const page = mountPage(REAL_DATA_HASH);
      clickCalculatorPill(page);
      clickButton(confirmDialog(page), 'Keep my report');
      expect(confirmDialog(page).open).toBe(false);
      expect(showsReport(page)).toBe(true);
      expect(startOverEvents()).toEqual([]);
    });

    it('returns to data entry, and stays there, when the user confirms', () => {
      const page = mountPage(REAL_DATA_HASH);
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

    it('returns to data entry on Back without asking', () => {
      const page = mountPage(REAL_DATA_HASH);
      goBackTo(null);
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

    it('shows the demo report again', () => {
      const page = mountPage();
      loadDemo(page);
      const reportState = history.state;
      goBackTo(null);
      expect(showsEntryScreen(page)).toBe(true);
      goBackTo(reportState);
      expect(showsReport(page)).toBe(true);
      expect(demoBar(page)).not.toBeNull();
      expect(showsEntryScreen(page)).toBe(false);
    });

    it('shows a report of real data again, with the same figures', () => {
      const page = mountPage(REAL_DATA_HASH);
      const reportState = history.state;
      const before = reportedPia(page);
      expect(before).toContain('$2,000');
      goBackTo(null);
      goBackTo(reportState);
      expect(showsReport(page)).toBe(true);
      expect(demoBar(page)).toBeNull();
      expect(reportedPia(page)).toBe(before);
    });

    it('lands on a sidebar section entry of the report it left', () => {
      const page = mountPage();
      loadDemo(page);
      const sectionLink = page.querySelector<HTMLElement>('.sideBar li');
      if (!sectionLink) throw new Error('the sidebar has no section links');
      sectionLink.click();
      flushSync();
      const sectionState = history.state;
      goBackTo(null);
      goBackTo(sectionState);
      expect(showsReport(page)).toBe(true);
    });

    it('lets Back leave the restored report again', () => {
      const page = mountPage();
      loadDemo(page);
      const reportState = history.state;
      goBackTo(null);
      goBackTo(reportState);
      // Still within the restored report.
      goBackTo(reportState);
      expect(showsReport(page)).toBe(true);
      goBackTo(null);
      expect(showsEntryScreen(page)).toBe(true);
    });

    it('does not bring back a report the user chose to start over from', () => {
      const page = mountPage(REAL_DATA_HASH);
      const reportState = history.state;
      clickCalculatorPill(page);
      clickButton(confirmDialog(page), 'Start over');
      goBackTo(reportState);
      expect(showsEntryScreen(page)).toBe(true);
      expect(showsReport(page)).toBe(false);
    });

    it('does not bring back a demo left with the bar button', () => {
      const page = mountPage();
      loadDemo(page);
      const reportState = history.state;
      clickButton(page, 'Enter your own data');
      goBackTo(reportState);
      expect(showsEntryScreen(page)).toBe(true);
    });

    it('forgets the report it left once a new report is shown', () => {
      const page = mountPage();
      loadDemo(page);
      const firstReportState = history.state;
      goBackTo(null);
      loadDemo(page);
      // The first report's entry is no longer the report on screen.
      goBackTo(firstReportState);
      expect(showsEntryScreen(page)).toBe(true);
      // And it is not restored either.
      goBackTo(firstReportState);
      expect(showsEntryScreen(page)).toBe(true);
    });
  });

  describe('on the data entry screen', () => {
    it('leaves the Calculator pill as an ordinary link', () => {
      const page = mountPage();
      expect(clickCalculatorPill(page)).toBe(false);
      expect(showsEntryScreen(page)).toBe(true);
      expect(startOverEvents()).toEqual([]);
    });

    it('ignores Back', () => {
      const page = mountPage();
      goBackTo(null);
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
      const page = mountPage(INTEGRATION_HASH);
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
      const page = mountPage(INTEGRATION_HASH);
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
