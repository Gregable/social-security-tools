/**
 * Post-build check: only the pages in INTEGRATION_CSS_PAGES link the
 * stylesheets of partner integrations (src/lib/components/integrations/).
 *
 * For each page, SvelteKit links the stylesheets of what the page's modules
 * import, one level of `import()` included, when the server build reaches
 * them too, so how the bundler splits chunks decides which pages link them.
 * Upgrading to Vite 8 linked every integration's stylesheets from nearly
 * every page, and later from the home page, with no failing test and no
 * visible change (see src/lib/integrations/component-loaders.ts). This check
 * makes that fail the build.
 *
 * Runs after `vite build` as part of `npm run build`.
 */

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { Window } from 'happy-dom';

const BUILD_DIR = 'build';
const MANIFEST_PATH = '.svelte-kit/output/client/.vite/manifest.json';
const INTEGRATIONS_DIR = 'src/lib/components/integrations/';

/**
 * Built pages, relative to BUILD_DIR, that link integration stylesheets: the
 * calculator, whose report shows integration components. The home page shows
 * an integration's banner too, but loads it on demand.
 */
const INTEGRATION_CSS_PAGES = ['calculator.html'];

/** Stand-in origin for resolving a page's links against the build root. */
const SITE = new URL('https://build.invalid/');

/** @typedef {import('vite').Manifest} Manifest */

/**
 * @param {Manifest} manifest
 * @param {string[]} roots manifest keys
 * @returns {Set<string>} the roots and every chunk they reach through static
 *   imports
 */
function staticClosure(manifest, roots) {
  const seen = new Set();
  const pending = [...roots];
  while (pending.length > 0) {
    const key = pending.pop();
    if (seen.has(key)) continue;
    seen.add(key);
    pending.push(...(manifest[key].imports ?? []));
  }
  return seen;
}

/**
 * Stylesheets that only integration components need: the CSS of chunks that
 * integration components reach through static imports and no other entry
 * does. Dynamic imports are not followed: the pages with integrations reach
 * every integration component through one, so following them would count
 * every integration chunk as shared. Each dynamically imported chunk is an
 * entry here, so none is skipped.
 *
 * @param {Manifest} manifest
 * @returns {Set<string>} paths relative to BUILD_DIR
 */
function integrationStylesheets(manifest) {
  const roots = Object.keys(manifest).filter(
    (key) => manifest[key].isEntry || manifest[key].isDynamicEntry
  );
  const isIntegration = (key) =>
    manifest[key].src?.startsWith(INTEGRATIONS_DIR) ?? false;
  const fromIntegrations = staticClosure(manifest, roots.filter(isIntegration));
  const fromElsewhere = staticClosure(
    manifest,
    roots.filter((key) => !isIntegration(key))
  );
  return new Set(
    [...fromIntegrations]
      .filter((key) => !fromElsewhere.has(key))
      .flatMap((key) => manifest[key].css ?? [])
  );
}

/**
 * @param {import('happy-dom').Window} window
 * @param {string} page path relative to BUILD_DIR
 * @returns {string[]} the stylesheets the page links from the build, relative
 *   to BUILD_DIR; links to other origins, such as Google Fonts, are dropped
 */
function linkedStylesheets(window, page) {
  const html = readFileSync(path.join(BUILD_DIR, page), 'utf8');
  const document = new window.DOMParser().parseFromString(html, 'text/html');
  const pageUrl = new URL(page.split(path.sep).join('/'), SITE);
  return [...document.querySelectorAll('link[rel~="stylesheet"][href]')]
    .map((link) => new URL(link.getAttribute('href'), pageUrl))
    .filter((url) => url.origin === SITE.origin)
    .map((url) => decodeURIComponent(url.pathname).slice(1));
}

async function main() {
  const manifest = JSON.parse(readFileSync(MANIFEST_PATH, 'utf8'));
  const integrationCss = integrationStylesheets(manifest);
  const problems = [];
  const leakedCss = new Set();

  if (integrationCss.size === 0) {
    problems.push(
      `Found no integration stylesheets in ${MANIFEST_PATH}. The manifest ` +
        `format or ${INTEGRATIONS_DIR} may have changed.`
    );
  }
  for (const page of INTEGRATION_CSS_PAGES) {
    if (!existsSync(path.join(BUILD_DIR, page))) {
      problems.push(`${page} is missing. Update INTEGRATION_CSS_PAGES.`);
    }
  }

  const pages = readdirSync(BUILD_DIR, { recursive: true, encoding: 'utf8' })
    .filter((file) => path.extname(file) === '.html')
    .sort();
  // happy-dom's defaults run no scripts and load no stylesheets.
  const window = new Window();
  for (const page of pages) {
    const stylesheets = linkedStylesheets(window, page);
    // If links stopped resolving to build files, or SvelteKit stopped writing
    // stylesheets as links, no page would match an integration stylesheet and
    // the check would pass without checking anything. These two checks make
    // that fail instead.
    for (const stylesheet of stylesheets) {
      if (!existsSync(path.join(BUILD_DIR, stylesheet))) {
        problems.push(
          `${page} links ${stylesheet}, which is not in the build.`
        );
      }
    }
    const linked = stylesheets.filter((s) => integrationCss.has(s));
    if (INTEGRATION_CSS_PAGES.includes(page)) {
      if (linked.length === 0) {
        problems.push(
          `${page} links none of the integration stylesheets, so this check ` +
            'cannot see them on other pages either.'
        );
      }
    } else if (linked.length > 0) {
      problems.push(`${page} links ${linked.length} integration stylesheets.`);
      for (const stylesheet of linked) leakedCss.add(stylesheet);
    }
  }
  await window.happyDOM.close();

  if (problems.length > 0) {
    console.error('Integration stylesheet check failed:');
    for (const problem of problems) console.error(`  - ${problem}`);
    if (leakedCss.size > 0) {
      console.error('Integration stylesheets linked from those pages:');
      for (const stylesheet of [...leakedCss].sort()) {
        console.error(`  - ${stylesheet}`);
      }
      console.error(
        'Only the pages in INTEGRATION_CSS_PAGES should link integration ' +
          'stylesheets. See src/lib/integrations/component-loaders.ts.'
      );
    }
    // Not process.exit(), which can cut off the messages above on a pipe.
    process.exitCode = 1;
    return;
  }
  console.log(
    `Integration stylesheet check passed: none of the ` +
      `${integrationCss.size} integration stylesheets is linked from the ` +
      `${pages.length - INTEGRATION_CSS_PAGES.length} pages other than ` +
      `${INTEGRATION_CSS_PAGES.join(' and ')}.`
  );
}

await main();
