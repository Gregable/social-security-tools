import { gunzipSync } from 'node:zlib';
import { PostHog } from 'posthog-js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Runs the two PostHog setups against the real posthog-js and records every
 * request it makes. A report link carries birthdates, benefit amounts, names
 * and earnings after the "#", and posthog-js copies the page URL into events,
 * a cookie, localStorage and its feature flag request on its own. Mocking the
 * library would hide exactly those copies.
 */

// The amounts have cents so that they cannot turn up by chance in a random id
// or a timestamp, both of which PostHog sends.
const HASH =
  '#pia1=2417.19&dob1=1953-03-15&name1=Zelda&pia2=1811.73&dob2=1961-07-22&died2=2025-06';
const USER_DATA =
  /(pia|dob|name|died)[12](=|%3D)|2417\.19|1811\.73|1953-03-15|1961-07-22|Zelda/;

interface SentRequest {
  path: string;
  /** The whole address and the body, as readable text. */
  content: string;
}

// posthog-js keeps the fetch it finds when it is imported, so this has to be
// in place before the imports run. Nothing here may reach the real PostHog.
const network = vi.hoisted(() => {
  const calls: { url: string; body: unknown }[] = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), body: init?.body });
    return new Response('{"flags":{}}', { status: 200 });
  };
  navigator.sendBeacon = (url, body) => {
    calls.push({ url: String(url), body });
    return true;
  };
  // Its fallback when there is no fetch.
  Object.assign(globalThis, { XMLHttpRequest: undefined });
  return { calls };
});

interface HappyDomApi {
  setURL(url: string): void;
  settings: { handleDisabledFileLoadingAsSuccess: boolean };
}
const happyDom = (window as unknown as { happyDOM: HappyDomApi }).happyDOM;
// PostHog adds a script tag for its settings, which happy-dom does not load.
happyDom.settings.handleDisabledFileLoadingAsSuccess = true;

let openPosthog: PostHog | null = null;

/** The request body as text, whichever encoding posthog-js chose for it. */
async function decodeBody(body: unknown): Promise<string> {
  if (body === undefined || body === null) return '';
  const bytes = Buffer.from(await new Response(body as BodyInit).arrayBuffer());
  const isGzip = bytes[0] === 0x1f && bytes[1] === 0x8b;
  const text = (isGzip ? gunzipSync(bytes) : bytes).toString();
  const base64 = new URLSearchParams(text).get('data');
  return base64 ? atob(base64) : text;
}

/** Everything posthog-js has tried to send so far. */
function sentRequests(): Promise<SentRequest[]> {
  return Promise.all(
    network.calls.map(async ({ url, body }) => ({
      path: new URL(url).pathname,
      content: `${decodeURIComponent(url)}\n${await decodeBody(body)}`,
    }))
  );
}

/** The requests that carry any of the report's data. */
function leaksIn(sent: SentRequest[]): SentRequest[] {
  return sent.filter(({ content }) => USER_DATA.test(content));
}

function findTestEvent(sent: SentRequest[]): string | undefined {
  return sent.find(({ content }) => content.includes('Test Event'))?.content;
}

/** Everything posthog-js has stored in this browser, as readable text. */
function storedData(): string {
  const values = [localStorage, sessionStorage].flatMap((storage) =>
    Array.from({ length: storage.length }, (_, i) =>
      storage.getItem(storage.key(i) ?? '')
    )
  );
  return decodeURIComponent([document.cookie, ...values].join('\n'));
}

/** Loads a page: a new PostHog instance, then the layout's own setup. */
async function openPage(url: string): Promise<PostHog> {
  happyDom.setURL(url);
  vi.resetModules();
  // posthog-js exports one shared instance that can only be set up once.
  const posthog = new PostHog();
  openPosthog = posthog;
  vi.doMock('posthog-js', () => ({ default: posthog }));
  const layout = url.includes('/embed/')
    ? await import('../../routes/embed/+layout.ts')
    : await import('../../routes/+layout.ts');
  await layout.load();
  await vi.advanceTimersByTimeAsync(5000);
  return posthog;
}

/** Leaves the page, which makes posthog-js send whatever it still holds. */
async function leavePage(): Promise<SentRequest[]> {
  window.dispatchEvent(new Event('pagehide'));
  await vi.advanceTimersByTimeAsync(5000);
  return sentRequests();
}

function clearBrowserData(): void {
  localStorage.clear();
  sessionStorage.clear();
  for (const cookie of document.cookie.split('; ')) {
    const name = cookie.split('=')[0];
    // biome-ignore lint/suspicious/noDocumentCookie: happy-dom has no cookieStore
    document.cookie = `${name}=; Max-Age=0; Domain=.ssa.tools; Path=/`;
  }
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  network.calls.length = 0;
  // PostHog drops every event from an automated browser.
  Object.defineProperty(navigator, 'webdriver', {
    value: false,
    configurable: true,
  });
});

afterEach(() => {
  // It would otherwise keep listening, and send on the next test's pagehide.
  // opt_out_capturing() would not last: clearBrowserData() erases that choice.
  openPosthog?.set_config({ opt_out_capturing_by_default: true });
  happyDom.setURL('https://ssa.tools/');
  clearBrowserData();
  vi.useRealTimers();
});

describe('user data in the page URL stays out of PostHog', () => {
  it.each([
    ['a report link', `https://ssa.tools/strategy${HASH}`],
    ['an embedded widget', `https://ssa.tools/embed/filing-age-couple${HASH}`],
  ])('sends none of it from %s', async (_name, url) => {
    const posthog = await openPage(url);
    posthog.capture('Test Event');
    const sent = await leavePage();

    // The flags request skips before_send, so check that it was readable.
    const flags = sent.find(({ path }) => path === '/api/v1/flags/');
    expect(flags?.content).toContain(
      `"$initial_current_url":"${url.split('#')[0]}"`
    );
    expect(findTestEvent(sent)).toBeDefined();
    expect(leaksIn(sent)).toEqual([]);
  });

  it('stores nothing at all from an embedded widget', async () => {
    const posthog = await openPage(
      `https://ssa.tools/embed/filing-age-couple${HASH}`
    );
    posthog.capture('Test Event');
    await leavePage();

    expect(storedData().trim()).toBe('');
  });

  it('keeps the page address without the part after the "#"', async () => {
    const posthog = await openPage(`https://ssa.tools/strategy${HASH}`);
    posthog.capture('Test Event');
    const sent = await leavePage();

    const event = findTestEvent(sent);
    expect(event).toContain('"$current_url":"https://ssa.tools/strategy"');
    expect(event).toContain(
      '"$session_entry_url":"https://ssa.tools/strategy"'
    );
  });

  it('covers links in any other event data', async () => {
    const posthog = await openPage('https://ssa.tools/calculator');
    posthog.capture('Test Event', {
      clicked: `a.button:href="/strategy${HASH}"`,
      points: { [`https://ssa.tools/strategy${HASH}`]: [{ x: 1 }] },
    });
    const sent = await leavePage();

    const event = findTestEvent(sent);
    expect(event).toContain('"https://ssa.tools/strategy":[{"x":1}]');
    expect(event).toMatch(/"timestamp":"\d{4}-/);
    expect(leaksIn(sent)).toEqual([]);
  });

  it('stores none of it in the browser', async () => {
    const posthog = await openPage(`https://ssa.tools/strategy${HASH}`);
    posthog.capture('Test Event');
    await leavePage();

    expect(storedData()).toContain('https://ssa.tools/strategy');
    expect(storedData()).not.toMatch(USER_DATA);
  });

  it('stores no part of a referrer after the "#"', async () => {
    // Browsers should leave that part out of the referrer. Not all of them do.
    const referrer = vi
      .spyOn(document, 'referrer', 'get')
      .mockReturnValue(`https://ssa.tools/calculator${HASH}`);
    const posthog = await openPage('https://ssa.tools/strategy');
    posthog.capture('Test Event');
    const sent = await leavePage();
    referrer.mockRestore();

    const event = findTestEvent(sent);
    expect(event).toContain('"$referrer":"https://ssa.tools/calculator"');
    expect(leaksIn(sent)).toEqual([]);
    expect(storedData()).not.toMatch(USER_DATA);
  });

  it('keeps the stored address short enough for a cookie', async () => {
    const posthog = await openPage(
      `https://ssa.tools/strategy?note=${'x'.repeat(5000)}`
    );
    posthog.capture('Test Event');
    await leavePage();

    // Browsers reject a cookie over 4096 bytes.
    expect(decodeURIComponent(document.cookie)).toContain(
      '$initial_person_info'
    );
    expect(document.cookie.length).toBeLessThan(4096);
  });

  it('cleans what an earlier version of the site stored', async () => {
    happyDom.setURL('https://ssa.tools/');
    const { POSTHOG_KEY } = await import('#lib/analytics/posthog-config.ts');
    const stored = {
      distinct_id: 'visitor',
      $initial_person_info: {
        r: '$direct',
        u: `https://ssa.tools/strategy${HASH}`,
      },
    };
    const name = `ph_${POSTHOG_KEY}_posthog`;
    localStorage.setItem(name, JSON.stringify(stored));
    // biome-ignore lint/suspicious/noDocumentCookie: happy-dom has no cookieStore
    document.cookie = `${name}=${encodeURIComponent(JSON.stringify(stored))}; Domain=.ssa.tools; Path=/`;
    expect(storedData()).toMatch(USER_DATA);

    const posthog = await openPage('https://ssa.tools/guides/cola');
    posthog.capture('Test Event');
    const sent = await leavePage();

    expect(posthog.get_distinct_id()).toBe('visitor');
    expect(leaksIn(sent)).toEqual([]);
    expect(storedData()).not.toMatch(USER_DATA);
  });

  it('covers a session that starts while a report link is open', async () => {
    const posthog = await openPage('https://ssa.tools/strategy');
    history.replaceState(null, '', `/strategy${HASH}`);
    // PostHog starts a new session after 30 idle minutes.
    await vi.advanceTimersByTimeAsync(31 * 60 * 1000);
    posthog.capture('Test Event');
    const sent = await leavePage();

    expect(findTestEvent(sent)).toBeDefined();
    expect(leaksIn(sent)).toEqual([]);
    expect(storedData()).not.toMatch(USER_DATA);
  });
});
