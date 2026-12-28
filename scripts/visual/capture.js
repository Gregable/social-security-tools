/// <reference path="./storybook-window.d.ts" />

/**
 * Takes a picture of every story in a built Storybook.
 */

import { mkdirSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';
import { preview } from 'vite';
import { storyTargets } from './targets.js';

/** @typedef {import('./targets.js').Target} Target */
/** @typedef {{ name: string, reason: string }} Failure */

/** Pages open at once, at most, to limit memory use. */
const MAX_PAGES = 12;
const TIMEOUT_MS = 20_000;
/**
 * Draws every part of the page afresh. By default, Chromium redraws only what
 * changed on top of what was there, so the edges of a border could come out
 * one of two ways, at random.
 */
const REPEATABLE_DRAWING = ['--disable-partial-raster'];

/**
 * @param {object} options
 * @param {string} options.storybook directory of the built Storybook
 * @param {string} options.output directory to write `<name>.png` files to
 * @param {string[]} [options.only] names of the pictures to take; all if left
 *   out. Names this Storybook does not have are ignored.
 * @returns {Promise<Failure[]>} stories that could not be pictured
 */
export async function captureStories({ storybook, output, only }) {
  mkdirSync(output, { recursive: true });
  const server = await preview({
    configFile: false,
    root: storybook,
    appType: 'mpa',
    logLevel: 'silent',
    build: { outDir: '.' },
    preview: { host: '127.0.0.1', port: 0, open: false },
  });
  const browser = await chromium.launch({ args: REPEATABLE_DRAWING });
  try {
    const origin = new URL(server.resolvedUrls.local[0]).origin;
    const all = await listTargets(browser, origin);
    const queue = only ? all.filter(({ name }) => only.includes(name)) : all;
    /** @type {Failure[]} */
    const failures = [];
    const work = async () => {
      const context = await isolatedContext(browser, origin);
      for (let target = queue.shift(); target; target = queue.shift()) {
        const page = await context.newPage();
        try {
          await capture(page, origin, target, output);
        } catch (error) {
          failures.push({ name: target.name, reason: error.message });
        }
        await page.close();
      }
      await context.close();
    };
    const pages = Math.min(MAX_PAGES, availableParallelism());
    await Promise.all(Array.from({ length: pages }, work));
    return failures;
  } finally {
    await browser.close();
    await server.close();
  }
}

/**
 * A browser context that cannot reach anything but the Storybook, so no
 * picture depends on another site.
 *
 * @param {import('playwright').Browser} browser
 * @param {string} origin
 */
async function isolatedContext(browser, origin) {
  const context = await browser.newContext({
    reducedMotion: 'reduce',
    timezoneId: 'America/Los_Angeles',
  });
  await context.route(
    (url) => url.protocol.startsWith('http') && url.origin !== origin,
    (route) => route.abort()
  );
  return context;
}

/**
 * @param {import('playwright').Browser} browser
 * @param {string} origin
 * @returns {Promise<Target[]>}
 */
async function listTargets(browser, origin) {
  const context = await isolatedContext(browser, origin);
  const page = await context.newPage();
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
  await context.close();
  if (stories.length === 0) throw new Error('The Storybook has no stories.');
  return storyTargets(stories);
}

/**
 * @param {import('playwright').Page} page
 * @param {string} origin
 * @param {Target} target
 * @param {string} output
 */
async function capture(page, origin, target, output) {
  await page.setViewportSize({ width: target.width, height: target.height });
  await page.goto(`${origin}/iframe.html?id=${target.storyId}&viewMode=story`, {
    waitUntil: 'networkidle',
    timeout: TIMEOUT_MS,
  });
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
  await page.evaluate(() => document.fonts.ready);
  // Lets canvases and charts that size themselves after layout settle.
  await page.waitForTimeout(250);
  await page.screenshot({
    path: path.join(output, `${target.name}.png`),
    fullPage: true,
    animations: 'disabled',
    caret: 'hide',
  });
}
