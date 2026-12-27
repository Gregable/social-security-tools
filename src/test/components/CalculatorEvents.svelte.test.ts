/**
 * The analytics events of a visit to the calculator, from opening the page to
 * the report. Funnels are built on these, so each has to be sent once, and
 * for a visitor from a partner site each has to say which.
 */

import { flushSync, mount, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isDemo, recipient, spouse } from '#lib/context.ts';
import {
  clearIntegration,
  initializeIntegration,
} from '#lib/integrations/context.ts';
import firstPaste from '#lib/pastes/averagepaste.txt?raw';
import spousePaste from '#lib/pastes/averagepaste-spouse.txt?raw';
import type { OnNavigate } from '$app/navigation';
import { installInertCanvas } from '../helpers/inert-canvas';

type Properties = Record<string, unknown>;

/** Keeps registered properties and adds them to later events, as PostHog does. */
const analytics = vi.hoisted(() => ({
  registered: {} as Record<string, unknown>,
  events: [] as { name: string; properties: Record<string, unknown> }[],
}));
vi.mock('posthog-js', () => ({
  default: {
    init: vi.fn(),
    register: (properties: Properties) => {
      Object.assign(analytics.registered, properties);
    },
    capture: (name: string, properties: Properties = {}) => {
      analytics.events.push({
        name,
        properties: { ...analytics.registered, ...properties },
      });
    },
  },
}));
vi.mock('$app/state', () => import('../helpers/router-page.svelte'));
// The router does not run in a component test. The layout's onNavigate callback
// is kept, to run where SvelteKit does: before the next page mounts.
const router = vi.hoisted(() => ({
  onNavigate: null as ((navigation: OnNavigate) => void) | null,
}));
vi.mock('$app/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('$app/navigation')>()),
  afterNavigate: () => {},
  onNavigate: (callback: (navigation: OnNavigate) => void) => {
    router.onNavigate = callback;
  },
  goto: vi.fn(async () => {}),
}));
vi.mock('svelte/transition', async (importOriginal) => ({
  ...(await importOriginal<typeof import('svelte/transition')>()),
  slide: () => ({ duration: 0 }),
}));
// The report's recommendation card stays in its loading state.
vi.mock('#lib/life-tables.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('#lib/life-tables.ts')>()),
  getDeathProbabilityDistribution: vi.fn(() => new Promise(() => {})),
}));
vi.mock('#lib/strategy/data/index.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('#lib/strategy/data/index.ts')>()),
  fetchRecommendedDiscountRate: vi.fn(() => new Promise(() => {})),
}));
installInertCanvas();

// happy-dom does not load the page's stylesheets and scripts, and reports
// each refusal as an error unless told otherwise.
interface HappyDomSettings {
  handleDisabledFileLoadingAsSuccess: boolean;
}
const happyDom = (
  window as unknown as { happyDOM?: { settings: HappyDomSettings } }
).happyDOM;
if (happyDom) happyDom.settings.handleDisabledFileLoadingAsSuccess = true;

class NoopIntersectionObserver {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}
vi.stubGlobal('IntersectionObserver', NoopIntersectionObserver);

const { load } = await import('../../routes/+layout.ts');
const { default: RootLayout } = await import('../../routes/+layout.svelte');
const { default: CalculatorPage } = await import(
  '../../routes/calculator/+page.svelte'
);

describe('the events of a visit to the calculator', () => {
  let page: HTMLElement;
  let cleanups: (() => void)[] = [];

  beforeEach(() => {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    Element.prototype.scrollIntoView = vi.fn();
  });

  afterEach(() => {
    for (const cleanup of cleanups) cleanup();
    cleanups = [];
    recipient.set(null);
    spouse.set(null);
    isDemo.set(false);
    clearIntegration();
    window.sessionStorage.clear();
    analytics.registered = {};
    analytics.events = [];
    history.replaceState(null, '', '/');
    vi.restoreAllMocks();
  });

  async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 0));
    flushSync();
  }

  /** Opens /calculator with this query and hash, in a new page load. */
  async function open(queryAndHash: string): Promise<void> {
    history.replaceState({}, '', `/calculator${queryAndHash}`);
    await load();
    page = document.createElement('div');
    document.body.appendChild(page);
    // Svelte runs onMount for a page before it does for the layout around it.
    for (const component of [CalculatorPage, RootLayout]) {
      const mounted = mount(component, { target: page });
      cleanups.push(() => unmount(mounted));
      flushSync();
    }
    cleanups.push(() => page.remove());
    await settle();
  }

  async function click(label: string): Promise<void> {
    const button = [...page.querySelectorAll('button')].find((candidate) =>
      candidate.textContent?.includes(label)
    );
    if (!button) throw new Error(`no button labelled "${label}"`);
    button.click();
    await settle();
  }

  async function type(selector: string, value: string): Promise<void> {
    const field = page.querySelector<HTMLInputElement | HTMLTextAreaElement>(
      selector
    );
    if (!field) throw new Error(`no field ${selector}`);
    field.value = value;
    field.dispatchEvent(new Event('input', { bubbles: true }));
    await settle();
  }

  async function enterPerson(paste: string): Promise<void> {
    await type('textarea', paste);
    await click('Looks correct');
    await type('input[placeholder=MM]', '06');
    await type('input[placeholder=DD]', '15');
    await type('input[placeholder=YYYY]', '1965');
    await click('Next');
  }

  const names = () => analytics.events.map(({ name }) => name);
  const count = (name: string) => names().filter((n) => n === name).length;

  function properties(name: string): Properties {
    const event = analytics.events.find((candidate) => candidate.name === name);
    if (!event) throw new Error(`no "${name}" in ${names().join(', ')}`);
    return event.properties;
  }

  it('asks a couple about a spouse once', async () => {
    await open('');
    await enterPerson(firstPaste);
    await click("Yes, Enter Spouse's Data");
    await click('Use these names');
    await enterPerson(spousePaste);

    expect(count('Pasted with spousal')).toBe(1);
    expect(count('Paste Flow: Spouse Question Shown')).toBe(1);
    expect(names().at(-1)).toBe('Pasted with spousal');
  });

  it('asks a single person about a spouse once', async () => {
    await open('');
    await enterPerson(firstPaste);
    await click('No, Continue');

    expect(count('Pasted')).toBe(1);
    expect(count('Paste Flow: Spouse Question Shown')).toBe(1);
  });

  it('counts a visit from a partner once, through to the report', async () => {
    await open('#integration=ficalc.app');
    await enterPerson(firstPaste);
    await click('No, Continue');

    expect(count('Pasted')).toBe(1);
    expect(count('Integration: Activated')).toBe(1);
    expect(properties('Integration: Activated')).toMatchObject({
      integration_id: 'ficalc.app',
      has_preloaded_data: false,
    });
  });

  it.each([
    ['its own link', '#integration=ficalc.app', 'ficalc.app'],
    ['an older link', '?ref=projectionlab', 'projectionlab.com'],
  ])(
    'names the partner from the first event on, for %s',
    async (_kind, link, id) => {
      await open(link);
      expect(names()).toContain('Paste Flow: Started');
      for (const { name, properties } of analytics.events) {
        expect(properties.integration_id, name).toBe(id);
      }
    }
  );

  it('names the partner for a link with the visitor’s data', async () => {
    await open('#integration=ficalc.app&pia1=2000&dob1=1965-06-15');
    expect(properties('Hash Pasted').integration_id).toBe('ficalc.app');
    expect(properties('Integration: Activated').has_preloaded_data).toBe(true);
  });

  it('names the partner of a link followed from another page of the site', async () => {
    // Another page: the layout is up, and stays up, and `load` does not rerun.
    history.replaceState({}, '', '/guides/integrations');
    await load();
    page = document.createElement('div');
    document.body.appendChild(page);
    const layout = mount(RootLayout, { target: page });
    flushSync();

    history.replaceState({}, '', '/calculator#integration=ficalc.app');
    router.onNavigate?.({
      to: { url: new URL(window.location.href) },
    } as OnNavigate);
    const calculator = mount(CalculatorPage, { target: page });
    cleanups.push(
      () => unmount(calculator),
      () => unmount(layout),
      () => page.remove()
    );
    await settle();

    expect(properties('Paste Flow: Started').integration_id).toBe('ficalc.app');
    expect(count('Integration: Activated')).toBe(1);
  });

  it('sends nothing from a link whose separators were encoded', async () => {
    // Read as one long partner name, this holds an amount and a birthdate.
    await open('#integration=ficalc.app%26pia1=2000%26dob1=1965-06-15');
    expect(names()).toContain('Paste Flow: Started');
    expect(JSON.stringify(analytics)).not.toMatch(/2000|1965|pia1|dob1/);
  });

  it('counts each partner once when moving between their links', async () => {
    await open('#integration=ficalc.app');
    for (const id of ['projectionlab.com', 'ficalc.app']) {
      history.replaceState({}, '', `/calculator#integration=${id}`);
      initializeIntegration();
    }
    expect(count('Integration: Activated')).toBe(2);
  });

  it('names no partner for anyone else', async () => {
    await open('');
    expect(count('Integration: Activated')).toBe(0);
    expect(properties('Paste Flow: Started')).not.toHaveProperty(
      'integration_id'
    );
  });
});
