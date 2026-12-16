/**
 * Renders every Storybook story, so that a story which throws fails the test
 * suite. Nothing else in CI renders stories except Chromatic, which skips
 * Dependabot and draft pull requests, and `storybook build` succeeds even
 * when a story cannot render.
 *
 * Each story file is loaded the way a fresh Storybook page loads it: with
 * newly evaluated modules, Storybook's own stand-ins for SvelteKit's router
 * modules, and the project's preview (fixed clock, fixed Treasury rates, the
 * default page store). Files under static/ are served as Storybook serves
 * them. This runs in happy-dom, so it finds stories that crash, not stories
 * that look wrong; Chromatic covers appearance.
 *
 * tsconfig.json leaves this file out of the type check, as it does the
 * stories: Storybook's type declarations do not check cleanly in this
 * project.
 */

import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { installInertCanvas } from '../helpers/inert-canvas';

vi.mock('posthog-js', () => ({
  default: { capture: vi.fn(), register: vi.fn() },
}));

// The chart stories draw as soon as they mount.
installInertCanvas();

/**
 * Stands in for the network. Requests for the site's own data files are
 * answered from static/, as Storybook's `staticDirs` answers them. Anything
 * else is refused: the preview answers the Treasury requests before they get
 * here, and no story should reach any other host.
 */
async function staticFilesOnly(input: RequestInfo | URL): Promise<Response> {
  const href = input instanceof Request ? input.url : input.toString();
  const url = new URL(href, window.location.href);
  if (url.origin !== window.location.origin) {
    throw new TypeError(`A story made a network request to ${url.href}`);
  }
  try {
    const file = path.join(process.cwd(), 'static', url.pathname);
    return new Response(await readFile(file, 'utf8'), { status: 200 });
  } catch {
    return new Response(null, { status: 404 });
  }
}

type StoryModule = Parameters<
  typeof import('@storybook/sveltekit')['composeStories']
>[0];
type Runnable = { run: () => Promise<void> };
/** The part of a story's own declaration that this test reads. */
type DeclaredStory = { globals?: { viewport?: { value?: string } } };
type StoryFile = {
  stories: Record<string, Runnable>;
  declared: Record<string, DeclaredStory>;
  viewportNames: string[];
};

/**
 * The SvelteKit modules that Storybook's Vite plugin swaps for its own
 * stand-ins, which read what `parameters.sveltekit_experimental` provides.
 * This is the same list, pointing at the same modules.
 */
const STORYBOOK_STAND_INS = {
  '$app/forms': () => import('@storybook/sveltekit/internal/mocks/app/forms'),
  '$app/navigation': () =>
    import('@storybook/sveltekit/internal/mocks/app/navigation'),
  '$app/state': () =>
    import('@storybook/sveltekit/internal/mocks/app/state.svelte.js'),
  '$app/stores': () => import('@storybook/sveltekit/internal/mocks/app/stores'),
};

const loaders = import.meta.glob<StoryModule>('../../stories/**/*.stories.ts');

/**
 * Loads one story file as a fresh Storybook page would. A story file may set
 * shared stores as it is imported, so each file gets its own copy of every
 * module; with one copy for all files, the last file imported would decide
 * what the others render.
 */
async function loadStoryFile(
  load: () => Promise<StoryModule>
): Promise<StoryFile> {
  vi.resetModules();
  for (const [module, standIn] of Object.entries(STORYBOOK_STAND_INS)) {
    vi.doMock(module, standIn);
  }
  // Set before the preview is imported: the preview wraps the fetch it finds.
  globalThis.fetch = staticFilesOnly;

  const { composeStories, setProjectAnnotations } = await import(
    '@storybook/sveltekit'
  );
  const { default: preview } = await import('../../../.storybook/preview');
  setProjectAnnotations(preview);

  const module = await load();
  return {
    stories: composeStories(module) as Record<string, Runnable>,
    declared: module as unknown as Record<string, DeclaredStory>,
    viewportNames: Object.keys(preview.parameters?.viewport?.options ?? {}),
  };
}

describe('every Storybook story', () => {
  it('finds the story files', () => {
    expect(Object.keys(loaders).length).toBeGreaterThan(0);
  });

  it.each(Object.entries(loaders))('%s renders', async (_file, load) => {
    const { stories, declared, viewportNames } = await loadStoryFile(load);
    expect(Object.keys(stories).length).toBeGreaterThan(0);

    const problems: string[] = [];
    for (const [name, Story] of Object.entries(stories)) {
      // An unknown viewport name is not an error to Storybook: the story is
      // shown at full width, and Chromatic records the wrong layout.
      const viewport = declared[name]?.globals?.viewport?.value;
      if (viewport !== undefined && !viewportNames.includes(viewport)) {
        problems.push(
          `${name}: viewport "${viewport}" is not defined in .storybook/preview.ts`
        );
      }
      try {
        await Story.run();
      } catch (error) {
        problems.push(`${name}: ${error}`);
      }
    }
    expect(problems).toEqual([]);
  });
});
