/**
 * Mounts every Storybook story and runs its play function, so that a story
 * which throws fails the test suite. The only other check that renders
 * stories is Chromatic, and it does not cover every pull request:
 * .github/workflows/visual-regression.yml skips drafts, Dependabot and forks.
 * Building Storybook in CI would not help, because `storybook build` succeeds
 * even when a story cannot render.
 *
 * Each story file is loaded the way a fresh Storybook page loads it: with
 * newly evaluated site modules, Storybook's own stand-ins for SvelteKit's
 * `$app` modules, and the project's preview (fixed clock, fixed Treasury
 * rates). Files under static/ are served as Storybook serves them. This runs
 * in happy-dom, so it finds stories that crash, not stories that look wrong;
 * Chromatic covers appearance.
 */

import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { storybookSveltekitPlugin } from '@storybook/sveltekit/vite-plugin';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { installInertCanvas } from '../helpers/inert-canvas';

vi.mock('posthog-js', () => ({
  default: { capture: vi.fn(), register: vi.fn() },
}));

// The chart stories draw as soon as they mount.
installInertCanvas();

/**
 * One file's stories share this much time. The slowest file, the
 * alternative strategies grid, takes 6 to 10 seconds; Vitest's default is 5.
 */
const STORY_FILE_TIMEOUT_MS = 30_000;

/**
 * How many rounds of timers a story may run after it has mounted before the
 * test moves on. A story that renders in steps needs a round per step. For
 * one that keeps a timer going forever, the test stops here and discards the
 * timer.
 */
const TIMER_ROUNDS_PER_STORY = 200;

/** The preview replaces Date. Each story file starts from the real one. */
const realDate = globalThis.Date;

/**
 * Array methods as they are before this file has loaded any Svelte. Svelte's
 * development build wraps these on `Array.prototype` to warn about
 * comparisons with state proxies, and each copy of Svelte keeps the
 * `includes` and `indexOf` it finds when it loads. Without this, every story
 * file after the first gets a Svelte whose own lookups go through the
 * previous copy's wrappers, which scan the whole array again on every miss.
 * Svelte 5.57.2 added such a lookup for each dependency of a reconnected
 * derived, and the alternative strategies grid story went from about 6
 * seconds to past the 30-second timeout. Each story file starts from these,
 * as a fresh page would.
 */
const realArrayMethods = {
  includes: Array.prototype.includes,
  indexOf: Array.prototype.indexOf,
  lastIndexOf: Array.prototype.lastIndexOf,
};

/** Requests the current story has made that have not been answered yet. */
const requestsInFlight = new Set<Promise<Response>>();
/** What went wrong with requests since the last story finished. */
const requestProblems: string[] = [];

async function answerFromStatic(url: URL): Promise<Response> {
  try {
    const file = path.join(process.cwd(), 'static', url.pathname);
    return new Response(await readFile(file, 'utf8'), { status: 200 });
  } catch {
    requestProblems.push(`requested ${url.pathname}, which static/ lacks`);
    return new Response(null, { status: 404 });
  }
}

/**
 * Stands in for the network. A request to the page's own origin is answered
 * from static/, as Storybook's `staticDirs` answers it. A request for a file
 * that is not there, or to any other origin, fails the story even when the
 * component copes with it: the preview has already answered the Treasury and
 * FRED rate requests, and no story should need anything else.
 */
function staticFilesOnly(input: RequestInfo | URL): Promise<Response> {
  const href = input instanceof Request ? input.url : input.toString();
  const url = new URL(href, window.location.href);
  if (url.origin !== window.location.origin) {
    requestProblems.push(`made a network request to ${url.href}`);
    return Promise.reject(new TypeError(`No network in tests: ${url.href}`));
  }
  const response = answerFromStatic(url);
  requestsInFlight.add(response);
  response.finally(() => requestsInFlight.delete(response));
  return response;
}

/**
 * Finishes what a story started and did not wait for: its requests, its
 * timers, and whatever those lead to. Without this, most of a story that
 * renders in steps would run during later stories, and an error in it would
 * be blamed on one of them or lost. Timers are Vitest's fake ones, so
 * waiting for them here costs no time.
 */
async function settle(): Promise<void> {
  for (let round = 0; round < TIMER_ROUNDS_PER_STORY; round++) {
    await Promise.allSettled([...requestsInFlight]);
    await vi.runOnlyPendingTimersAsync();
    if (requestsInFlight.size === 0 && vi.getTimerCount() === 0) return;
  }
  // Still going after every round: do not let it run into the next story.
  vi.clearAllTimers();
}

/**
 * The SvelteKit modules that Storybook swaps for its own stand-ins, taken
 * from the Vite plugin Storybook itself uses, so this cannot drift from it.
 * Storybook's SvelteKit preview, which `setProjectAnnotations` from
 * `@storybook/sveltekit` applies, resets them before each story (for
 * `page`: an empty `state` and the origin as `url`). A story that needs
 * other values sets them in its own `beforeEach`.
 */
const STORYBOOK_STAND_INS: Record<string, string> = Object.assign(
  {},
  ...storybookSveltekitPlugin().map(
    (plugin) => plugin.config?.()?.resolve?.alias ?? {}
  )
);

/**
 * A viewport value Storybook accepts without a definition: a width and a
 * height, such as `390-844`. The pattern is Storybook's own.
 */
const CUSTOM_VIEWPORT_SIZE =
  /^([0-9]{1,4})([a-z]{0,4})-([0-9]{1,4})([a-z]{0,4})$/;

type StoryModule = Parameters<
  typeof import('@storybook/sveltekit')['composeStories']
>[0];
type ComposedStory = {
  run: (context?: { abortSignal?: AbortSignal }) => Promise<void>;
  load: () => Promise<void>;
  globals?: { viewport?: string | { value?: string } };
  parameters?: { viewport?: { options?: Record<string, unknown> } };
};

// The same files that `stories` in .storybook/main.ts takes.
const loaders = import.meta.glob<StoryModule>(
  '../../**/*.stories.{js,jsx,ts,tsx,svelte}'
);

/**
 * Loads one story file as a fresh Storybook page would. A story file may set
 * shared stores as it is imported, so each file gets its own copy of the
 * site's modules and of everything else Vitest transforms (Svelte, the
 * preview, the stand-ins); with one copy for all files, the last file
 * imported would decide what the others render. Storybook's core
 * (`storybook/*`) is loaded by Node and stays one copy for the whole run.
 */
async function loadStoryFile(
  load: () => Promise<StoryModule>
): Promise<Record<string, ComposedStory>> {
  vi.resetModules();
  for (const [module, standIn] of Object.entries(STORYBOOK_STAND_INS)) {
    vi.doMock(module, () => import(/* @vite-ignore */ standIn));
  }
  // Set before the imports below: the preview wraps the fetch and Date it
  // finds, and Svelte keeps the Array methods it finds.
  globalThis.fetch = staticFilesOnly;
  globalThis.Date = realDate;
  Object.assign(Array.prototype, realArrayMethods);

  const { composeStories, setProjectAnnotations } = await import(
    '@storybook/sveltekit'
  );
  const { default: preview } = await import('../../../.storybook/preview');
  setProjectAnnotations(preview);

  return composeStories(await load()) as Record<string, ComposedStory>;
}

/**
 * The problem with a story's viewport, if any. Storybook does not report a
 * viewport name that nothing defines. It falls back to the first viewport
 * the preview lists, so the snapshot is not of the layout the story is for.
 */
function viewportProblem(Story: ComposedStory): string | undefined {
  const declared = Story.globals?.viewport;
  const name = typeof declared === 'string' ? declared : declared?.value;
  const defined = Object.keys(Story.parameters?.viewport?.options ?? {});
  if (
    name === undefined ||
    defined.includes(name) ||
    CUSTOM_VIEWPORT_SIZE.test(name)
  ) {
    return undefined;
  }
  return `viewport "${name}" is not one of: ${defined.join(', ')}`;
}

function describeError(error: unknown): string {
  return error instanceof Error
    ? (error.stack ?? String(error))
    : String(error);
}

describe('every Storybook story', () => {
  it('finds the story files and the modules Storybook stands in for', () => {
    expect(Object.keys(loaders).length).toBeGreaterThan(0);
    expect(Object.keys(STORYBOOK_STAND_INS)).toContain('$app/state');
  });

  it.for(Object.entries(loaders))(
    '%s renders',
    { timeout: STORY_FILE_TIMEOUT_MS },
    async ([_file, load], { signal }) => {
      const problems: string[] = [];
      let current = 'while loading';
      const record = (problem: string) => {
        problems.push(`${current}: ${problem}`);
      };

      // Errors that nothing awaits reach the process, or the window when an
      // event listener threw, or are only logged by a component that caught
      // them. Each is recorded against the story running at the time.
      const onWindowError = (event: ErrorEvent) => {
        record(describeError(event.error ?? event.message));
      };
      const onUncaught = (error: unknown) => {
        record(`uncaught: ${describeError(error)}`);
      };
      window.addEventListener('error', onWindowError);
      process.on('uncaughtException', onUncaught);
      process.on('unhandledRejection', onUncaught);
      const logged = vi
        .spyOn(console, 'error')
        .mockImplementation((...args: unknown[]) => {
          record(`logged an error: ${args.map(describeError).join(' ')}`);
        });
      // Real time still passes, so a play function that waits is not stuck.
      vi.useFakeTimers({
        shouldAdvanceTime: true,
        toFake: [
          'setTimeout',
          'clearTimeout',
          'setInterval',
          'clearInterval',
          'requestAnimationFrame',
          'cancelAnimationFrame',
        ],
      });
      // Runs even when the test times out, so nothing is left listening.
      onTestFinished(() => {
        window.removeEventListener('error', onWindowError);
        process.off('uncaughtException', onUncaught);
        process.off('unhandledRejection', onUncaught);
        logged.mockRestore();
        vi.useRealTimers();
      });

      const stories = await loadStoryFile(load);
      expect(Object.keys(stories).length).toBeGreaterThan(0);

      for (const [name, Story] of Object.entries(stories)) {
        // After a timeout Vitest moves on, but this function keeps running.
        if (signal.aborted) break;
        current = name;
        try {
          await Story.run({ abortSignal: signal });
          await settle();
          // Storybook unmounts a story only when the next one starts, and
          // `load` begins with that same clean-up. Calling it here unmounts
          // this story while its errors are still recorded against it.
          current = `${name}, while unmounting`;
          await Story.load();
          await settle();
        } catch (error) {
          record(describeError(error));
        }
        current = name;
        for (const problem of requestProblems.splice(0)) record(problem);
        const viewport = viewportProblem(Story);
        if (viewport) record(viewport);
      }
      expect(problems).toEqual([]);
    }
  );
});
