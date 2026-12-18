import posthog from 'posthog-js';
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AfterNavigate } from '$app/navigation';

vi.mock('posthog-js', () => ({
  default: { capture: vi.fn(), register: vi.fn() },
}));

/** The root layout's afterNavigate callback, captured as it mounts. */
let afterNavigateCallback: ((navigation: AfterNavigate) => void) | null = null;
vi.mock('$app/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('$app/navigation')>()),
  afterNavigate: (callback: (navigation: AfterNavigate) => void) => {
    afterNavigateCallback = callback;
  },
}));

// The layout's <svelte:head> links the site font. happy-dom does not load
// stylesheets, and reports each refusal as an error unless told that a file
// it did not load counts as loaded.
interface HappyDomSettings {
  handleDisabledFileLoadingAsSuccess: boolean;
}
const happyDom = (
  window as unknown as { happyDOM?: { settings: HappyDomSettings } }
).happyDOM;
if (happyDom) happyDom.settings.handleDisabledFileLoadingAsSuccess = true;

const { default: RootLayout } = await import('../../routes/+layout.svelte');

/** A navigation onto /calculator, as SvelteKit would describe it. */
function toCalculator(
  type: AfterNavigate['type'],
  shallow: boolean
): AfterNavigate {
  const url = new URL('/calculator#Earnings', window.location.origin);
  return {
    type,
    shallow,
    from: null,
    to: { url, params: {}, route: { id: '/calculator' }, scroll: null },
    willUnload: false,
    complete: Promise.resolve(),
  } as AfterNavigate;
}

/** Page View events captured so far, by name. */
function pageViews(): string[] {
  return vi
    .mocked(posthog.capture)
    .mock.calls.map(([event]) => event)
    .filter((event) => event.startsWith('Page View'));
}

/**
 * The root layout counts page views in afterNavigate. The calculator adds
 * history entries with shallow gotos, which also run afterNavigate but are
 * not page visits.
 */
describe('root layout page views', () => {
  let cleanup: (() => void) | null = null;

  beforeEach(() => {
    vi.mocked(posthog.capture).mockClear();
    const target = document.createElement('div');
    document.body.appendChild(target);
    const component = mount(RootLayout, { target });
    flushSync();
    cleanup = () => {
      unmount(component);
      target.remove();
    };
  });

  afterEach(() => {
    cleanup?.();
    cleanup = null;
    afterNavigateCallback = null;
  });

  function navigate(navigation: AfterNavigate): void {
    if (!afterNavigateCallback) throw new Error('afterNavigate not called');
    afterNavigateCallback(navigation);
  }

  it('counts a page that is entered or followed by a link', () => {
    navigate(toCalculator('enter', false));
    navigate(toCalculator('link', false));
    expect(pageViews()).toEqual([
      'Page View: Calculator',
      'Page View: Calculator',
    ]);
  });

  it('does not count a shallow goto', () => {
    navigate(toCalculator('goto', true));
    expect(pageViews()).toEqual([]);
  });

  it('counts Back from another page onto an entry a shallow goto made', () => {
    // SvelteKit marks this navigation shallow, but it loads the page again.
    // The payload is built by hand from Kit 3.5's client.js, where navigate()
    // passes `shallow: !!popped?.shallow`; recheck it when upgrading Kit.
    navigate(toCalculator('popstate', true));
    expect(pageViews()).toEqual(['Page View: Calculator']);
  });
});
