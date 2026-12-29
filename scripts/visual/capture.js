/// <reference path="./storybook-window.d.ts" />

/**
 * Takes the pictures of a built Storybook and of the built site.
 */

import { mkdirSync, readdirSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';
import { preview } from 'vite';
import { findFaintText } from './contrast.js';
import { pageTargets, storyTargets } from './targets.js';

/** @typedef {import('playwright').Browser} Browser */
/** @typedef {import('playwright').Page} Page */
/** @typedef {import('./targets.js').Target} Target */
/** @typedef {{ file: string, reason: string }} Failure */

/**
 * @typedef {object} Options
 * @property {string} directory what to serve: a built Storybook, or the site
 * @property {string} output directory to write pictures to
 * @property {string[]} [only] files of the pictures to take; all if left out
 * @property {boolean} [checkText] whether text that is hard to read is a failure
 */

/** Pages open at once, at most, to limit memory use. */
const MAX_PAGES = 12;
const TIMEOUT_MS = 20_000;
/** The date in the pages, the same as .storybook/fixed-clock.ts has. */
const NOW = new Date(2026, 6, 15, 12, 0, 0);
/**
 * Draws every part of the page afresh. By default, Chromium redraws only what
 * changed on top of what was there, so the edges of a border could come out
 * one of two ways, at random.
 */
const REPEATABLE_DRAWING = ['--disable-partial-raster'];

/**
 * @param {Options} options
 * @returns {Promise<Failure[]>} stories that do not render, or fail the check
 */
export function captureStories(options) {
  return captureAll(options, listStories, showStory);
}

/**
 * @param {Options} options
 * @returns {Promise<Failure[]>} pages that do not render, or fail the check
 */
export function capturePages(options) {
  return captureAll(options, () => listPages(options.directory), showPage);
}

/**
 * @param {Options} options
 * @param {(browser: Browser, origin: string) => Target[] | Promise<Target[]>} list
 * @param {(page: Page, url: string) => Promise<void>} show loads the URL, and
 *   resolves once the page is ready for its picture
 * @returns {Promise<Failure[]>}
 */
async function captureAll(options, list, show) {
  const { directory, output, only, checkText = false } = options;
  mkdirSync(output, { recursive: true });
  const server = await preview({
    configFile: false,
    root: directory,
    appType: 'mpa',
    logLevel: 'silent',
    build: { outDir: '.' },
    preview: { host: '127.0.0.1', port: 0, open: false },
  });
  const browser = await chromium.launch({ args: REPEATABLE_DRAWING });
  try {
    const origin = new URL(server.resolvedUrls.local[0]).origin;
    const all = await list(browser, origin);
    if (all.length === 0) throw new Error(`Nothing to picture: ${directory}`);
    // The later of two would hide the earlier one.
    if (new Set(all.map(({ file }) => file)).size < all.length) {
      throw new Error(`Two pictures have the same name: ${directory}`);
    }
    const queue = only ? all.filter(({ file }) => only.includes(file)) : all;
    /** @type {Failure[]} */
    const failures = [];
    const work = async () => {
      for (let target = queue.shift(); target; target = queue.shift()) {
        const page = await isolatedPage(browser, origin, target);
        try {
          await show(page, `${origin}${target.url}`);
          await takePicture(page, path.join(output, target.file));
          if (checkText) await expectReadableText(page);
        } catch (error) {
          failures.push({ file: target.file, reason: error.message });
        }
        await page.context().close();
      }
    };
    // Twice the cores, because a page spends half its time waiting.
    const pages = Math.min(MAX_PAGES, 2 * availableParallelism());
    await Promise.all(Array.from({ length: pages }, work));
    return failures;
  } finally {
    await browser.close();
    await server.close();
  }
}

/**
 * A page that cannot reach anything but the server, so no picture depends on
 * another site. Videos do not load either: they show their poster.
 *
 * @param {Browser} browser
 * @param {string} origin
 * @param {Partial<Target>} [target]
 * @returns {Promise<Page>}
 */
async function isolatedPage(browser, origin, target = {}) {
  const context = await browser.newContext({
    reducedMotion: 'reduce',
    timezoneId: 'America/Los_Angeles',
    colorScheme: target.colorScheme,
    viewport: target.width && { width: target.width, height: target.height },
  });
  await context.route(
    (url) =>
      url.protocol.startsWith('http') &&
      (url.origin !== origin || url.pathname.endsWith('.mp4')),
    (route) => route.abort()
  );
  return context.newPage();
}

/**
 * @param {Browser} browser
 * @param {string} origin
 * @returns {Promise<Target[]>}
 */
async function listStories(browser, origin) {
  const page = await isolatedPage(browser, origin);
  await page.goto(`${origin}/iframe.html?viewMode=story`);
  await page.waitForFunction(() => window.__STORYBOOK_PREVIEW__?.extract);
  const stories = await page.evaluate(async () => {
    const storybook = window.__STORYBOOK_PREVIEW__;
    // Until Storybook has loaded its index, `extract` throws.
    await storybook.ready();
    return Object.values(await storybook.extract()).map(
      ({ id, storyGlobals, parameters }) => ({
        id,
        storyGlobals,
        parameters: {
          visual: parameters?.visual,
          viewport: { options: parameters?.viewport?.options },
        },
      })
    );
  });
  await page.context().close();
  return storyTargets(stories);
}

/**
 * @param {string} site
 * @returns {Target[]}
 */
function listPages(site) {
  return pageTargets(
    readdirSync(site, { recursive: true, encoding: 'utf8' }).filter(
      (file) => path.extname(file) === '.html'
    )
  );
}

/**
 * @param {Page} page
 * @param {string} url
 */
async function showStory(page, url) {
  await page.goto(url, { waitUntil: 'networkidle', timeout: TIMEOUT_MS });
  await page.waitForFunction(
    () =>
      window.__STORYBOOK_PREVIEW__?.currentRender?.phase === 'finished' ||
      document.body.classList.contains('sb-show-errordisplay') ||
      document.body.classList.contains('sb-show-nopreview'),
    null,
    { timeout: TIMEOUT_MS }
  );
  // A story whose play function threw still looks like a finished one.
  const failure = await page.evaluate(() => {
    const channel = window.__STORYBOOK_ADDONS_CHANNEL__;
    const [error] =
      channel.last('storyThrewException') ??
      channel.last('playFunctionThrewException') ??
      [];
    if (error) return error.message;
    const isShown = document.body.classList.contains('sb-show-main');
    return isShown ? null : 'The story did not render.';
  });
  if (failure !== null) throw new Error(failure);
}

/**
 * @param {Page} page
 * @param {string} url
 */
async function showPage(page, url) {
  /** @type {Error[]} */
  const errors = [];
  page.on('pageerror', (error) => errors.push(error));
  await page.clock.setFixedTime(NOW);
  const response = await page.goto(url, {
    waitUntil: 'networkidle',
    timeout: TIMEOUT_MS,
  });
  if (!response?.ok()) throw new Error(`HTTP status ${response?.status()}`);
  // Pictures further down the page load only when they are scrolled to.
  await page.evaluate(() =>
    Promise.all(
      [...document.images].map((image) => {
        image.loading = 'eager';
        return image.decode().catch(() => {});
      })
    )
  );
  if (errors.length > 0) throw errors[0];
}

/** @param {Page} page */
async function expectReadableText(page) {
  const faint = await findFaintText(page);
  if (faint.length > 0) {
    throw new Error(
      `Text with too little contrast:\n    ${faint.join('\n    ')}`
    );
  }
}

/**
 * @param {Page} page
 * @param {string} file
 */
async function takePicture(page, file) {
  await page.evaluate(() => document.fonts.ready);
  // Lets canvases and charts that size themselves after layout settle.
  await page.waitForTimeout(250);
  const isPhoto = path.extname(file) === '.jpg';
  await page.screenshot({
    path: file,
    ...(isPhoto ? { type: 'jpeg', quality: 60 } : { type: 'png' }),
    fullPage: true,
    animations: 'disabled',
    caret: 'hide',
  });
}
