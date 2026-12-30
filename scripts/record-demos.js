/**
 * Records the animations on the home page and the example pictures on the
 * strategy page, in light and dark, from the real site.
 *
 *   npm run build && npm run record-demos            # all of them
 *   npm run build && npm run record-demos -- pia     # by name
 *
 * Run it after a change to how the calculator looks, or to its yearly numbers,
 * then check the alt texts of the example pictures against what they show.
 * Needs ffmpeg, and `npx playwright install --only-shell chromium` once.
 */

import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';
import { preview } from 'vite';

/** @typedef {import('playwright').Page} Page */
/** @typedef {import('playwright').Locator} Locator */
/** @typedef {() => Promise<void>} Snap takes the next frame */

/**
 * @typedef {object} Scene
 * @property {string} name
 * @property {string} url
 * @property {(page: Page) => Promise<Locator>} open gets the page ready, and
 *   returns the element to record
 * @property {(page: Page, snap: Snap) => Promise<void>} [play] what happens in
 *   an animation. Without it, the scene is a single picture.
 * @property {number} [framesPerSecond]
 */

const VIDEOS = 'src/lib/videos';
const PICTURES = 'src/routes/strategy/images';
/** The day the recordings show. Move it along now and then. */
const TODAY = new Date(2027, 0, 15, 12, 0, 0);
const FRAMES_PER_SECOND = 15;
/** How often each frame at a resting point repeats. */
const REST = 12;

const COUPLE =
  '#pia1=2600&dob1=1965-04-18&name1=Alex&gender1=male' +
  '&pia2=1300&dob2=1966-08-20&name2=Chris&gender2=female';
const SINGLE = '#pia1=2500&dob1=1964-09-15&name1=Alex';

/**
 * Moves elements onto an empty page of their own, where they keep working.
 *
 * @param {Page} page
 * @param {string[]} selectors the first match of each is moved
 * @param {number} width in CSS pixels
 * @param {string} [css]
 * @returns {Promise<Locator>}
 */
async function onStage(page, selectors, width, css = '') {
  await page.addStyleTag({
    content: `
      body > :not(#stage) { display: none !important; }
      #stage { width: ${width}px; padding: 16px; overflow: hidden;
        background: var(--color-page); }
      ${css}`,
  });
  await page.evaluate((found) => {
    const stage = document.createElement('div');
    stage.id = 'stage';
    for (const selector of found) {
      const element = document.querySelector(selector);
      if (!element) throw new Error(`Nothing matches ${selector}`);
      const { fontFamily } = getComputedStyle(element.parentElement);
      stage.style.fontFamily = fontFamily;
      stage.append(element);
    }
    document.body.append(stage);
    window.dispatchEvent(new Event('resize'));
  }, selectors);
  await page.waitForTimeout(400);
  // Every frame of a video has to be the same size.
  await page.evaluate(() => {
    const stage = document.getElementById('stage');
    stage.style.boxSizing = 'border-box';
    stage.style.height = `${stage.offsetHeight}px`;
  });
  return page.locator('#stage');
}

/**
 * @param {Page} page
 */
async function showDemoReport(page) {
  await page.getByRole('button', { name: /demo/i }).first().click();
  await page.locator('.chart-container').last().waitFor();
}

/**
 * Drags a slider's handle through the given positions, as shares of the bar.
 *
 * @param {Page} page
 * @param {Locator} slider
 * @param {number[]} stops
 * @param {Snap} snap
 */
async function drag(page, slider, stops, snap) {
  const bar = await slider.boundingBox();
  const y = bar.y + bar.height / 2;
  const x = (/** @type {number} */ share) => bar.x + bar.width * share;
  await page.mouse.move(x(stops[0]), y);
  await page.mouse.down();
  for (let i = 1; i < stops.length; i++) {
    for (const share of ease(stops[i - 1], stops[i])) {
      await page.mouse.move(x(share), y);
      await snap();
    }
  }
  await page.mouse.up();
  await page.mouse.move(2, 2);
}

/**
 * @param {number} from
 * @param {number} to
 * @returns {number[]} steps between the two that start and end slowly
 */
function ease(from, to) {
  const count = Math.max(4, Math.round(Math.abs(to - from) * 34));
  return Array.from({ length: count }, (_, i) => {
    const share = (1 - Math.cos((Math.PI * (i + 1)) / count)) / 2;
    return from + (to - from) * share;
  });
}

/**
 * @param {Snap} snap
 * @param {number} [times]
 */
async function rest(snap, times = REST) {
  for (let i = 0; i < times; i++) await snap();
}

/** An earnings record as ssa.gov shows it, being selected. */
const EARNINGS = [
  [2025, 58214],
  [2024, 56380],
  [2023, 54117],
  [2022, 52096],
  [2021, 49352],
  [2020, 47928],
  [2019, 47110],
  [2018, 45236],
  [2017, 43701],
  [2016, 42355],
];

/** @type {Scene[]} */
const SCENES = [
  {
    name: 'copy-paste-demo',
    url: '/about',
    async open(page) {
      await page.evaluate((earnings) => {
        const dollars = (/** @type {number} */ amount) =>
          `$${amount.toLocaleString('en-US')}`;
        const row = (/** @type {string[]} */ cells, tag = 'td') =>
          `<tr>${cells.map((cell) => `<${tag}><span>${cell}</span></${tag}>`).join('')}</tr>`;
        const table = document.createElement('table');
        table.className = 'record';
        table.innerHTML =
          row(
            [
              'Work Year',
              'Taxed Social Security Earnings',
              'Taxed Medicare Earnings',
            ],
            'th'
          ) +
          earnings
            .map(([year, amount]) =>
              row([String(year), dollars(amount), dollars(amount)])
            )
            .join('');
        document.body.append(table);
      }, EARNINGS);
      return onStage(
        page,
        ['table.record'],
        608,
        `.record { width: 100%; border-collapse: collapse; font-size: 15px;
           color: var(--color-ink); border: 2px solid var(--color-line-strong); }
         .record th, .record td { text-align: left; padding: 5px 12px; }
         .record tr:nth-child(even) { background: var(--color-panel); }
         .record .selected { background: light-dark(#f08466, #a34a30);
           color: #fff; }`
      );
    },
    async play(page, snap) {
      const cells = await page.locator('.record span').count();
      const select = (/** @type {number} */ count) =>
        page.evaluate((selected) => {
          document.querySelectorAll('.record span').forEach((cell, i) => {
            cell.classList.toggle('selected', i < selected);
          });
        }, count);
      await rest(snap, 8);
      for (const count of [1, 2, 3]) {
        await select(count);
        await rest(snap, 2);
      }
      for (let count = 6; count <= cells; count += 3) {
        await select(count);
        await rest(snap, 2);
      }
      await rest(snap, 14);
    },
  },
  {
    name: 'future-earnings-demo',
    url: '/calculator',
    async open(page) {
      await showDemoReport(page);
      return onStage(
        page,
        ['.sliders', 'table.benefitBrackets'],
        720,
        `#stage .sliders { position: static; border: 0; }
         #stage .edit-toggle { display: none; }
         #stage table { margin: 18px auto 0; }`
      );
    },
    async play(page, snap) {
      const years = page.locator('#stage .slider').first();
      const wage = page.locator('#stage .slider').last();
      await rest(snap, 6);
      await drag(page, years, [0.2, 0.65, 0.35], snap);
      await rest(snap, 8);
      await drag(page, wage, [0.37, 0.7, 0.2, 0.37], snap);
      await rest(snap, 4);
      await drag(page, years, [0.35, 0.2], snap);
      await rest(snap, 6);
    },
  },
  {
    name: 'pia-demo',
    url: '/calculator',
    async open(page) {
      await showDemoReport(page);
      return onStage(page, ['.chart-container'], 660);
    },
    async play(page, snap) {
      const chart = await page.locator('#stage canvas').boundingBox();
      const hover = async (/** @type {number} */ share) => {
        await page.mouse.move(
          chart.x + chart.width * share,
          chart.y + chart.height * 0.5
        );
        await snap();
      };
      await hover(0.05);
      await rest(snap, 4);
      for (const share of ease(0.05, 0.8))
        for (const _ of [0, 1]) await hover(share);
      await rest(snap, 6);
      for (const share of ease(0.8, 0.05)) await hover(share);
      await rest(snap, 4);
    },
  },
  {
    name: 'combined-demo',
    url: '/calculator',
    async open(page) {
      await showDemoReport(page);
      await page.evaluate(() => {
        const charts = document.querySelectorAll('.chart-container');
        charts[charts.length - 1].id = 'combined';
      });
      // The notes about earnings after filing come and go, below the chart.
      return onStage(
        page,
        ['#combined'],
        660,
        '#stage .note { display: none; }'
      );
    },
    async play(page, snap) {
      const sliders = page.locator('#stage .slider');
      const canvas = page.locator('#stage canvas');
      await rest(snap, 8);
      await drag(page, sliders.first(), [0.625, 0.95, 0.25, 0.55], snap);
      await rest(snap, 8);
      await drag(page, sliders.last(), [0.625, 0.2], snap);
      await rest(snap, 8);
      const chart = await canvas.boundingBox();
      for (const share of [...ease(0.3, 0.9), ...ease(0.9, 0.55)]) {
        await page.mouse.move(
          chart.x + chart.width * share,
          chart.y + chart.height * 0.7
        );
        await snap();
      }
      await rest(snap, 16);
      await page.mouse.move(2, 2);
      await drag(page, sliders.last(), [0.2, 0.625], snap);
      await drag(page, sliders.first(), [0.55, 0.625], snap);
    },
  },
  {
    name: 'strategy-demo',
    url: `/strategy${COUPLE}`,
    framesPerSecond: 7,
    async open(page) {
      await page.getByRole('button', { name: 'Continue' }).click();
      await page.locator('.matrix-container').first().waitFor();
      return onStage(
        page,
        ['.health-card', '.matrix-container'],
        840,
        `#stage .health-card { margin-bottom: 14px; }
         #stage .matrix-container { zoom: 0.8; }`
      );
    },
    async play(page, snap) {
      const health = page.locator('#stage input[type=range]');
      const from = Number(await health.inputValue());
      const [low, high] = await health.evaluate((input) => [
        input.min,
        input.max,
      ]);
      const lowest = Number(low) + (Number(high) - Number(low)) * 0.03;
      const steps = 14;
      const stops = Array.from({ length: steps + 1 }, (_, i) =>
        String(from + ((lowest - from) * i) / steps)
      );
      await rest(snap, 5);
      for (const stop of [...stops, ...stops.toReversed()]) {
        await health.fill(stop);
        // The optimizer runs in the background after each move.
        await page.waitForTimeout(900);
        await snap();
      }
      await rest(snap, 5);
    },
  },
  recommendation('single', SINGLE),
  recommendation('couple', COUPLE),
  // A link cannot fill in this form.
  recommendation('widowed', '', fillWidowedForm),
  {
    name: 'single-death-age-chart',
    url: `/strategy${SINGLE}`,
    async open(page) {
      await page.getByRole('button', { name: 'Continue' }).click();
      await page.locator('canvas').waitFor();
      await page.waitForTimeout(1500);
      return page.locator('canvas');
    },
  },
  {
    name: 'assumptions-panel',
    url: `/strategy${SINGLE}`,
    async open(page) {
      await page.setViewportSize({ width: 560, height: 900 });
      await page.getByRole('button', { name: 'Continue' }).click();
      await page.locator('.tunable-wrapper').waitFor();
      await page.waitForTimeout(1000);
      return page.locator('.tunable-wrapper');
    },
  },
];

/**
 * The top of a recommendation card, without the lifetime amount.
 *
 * @param {string} mode
 * @param {string} hash fills in the form
 * @param {(page: Page) => Promise<void>} [fillForm]
 * @returns {Scene}
 */
function recommendation(mode, hash, fillForm) {
  return {
    name: `${mode}-recommendation`,
    url: `/strategy${hash}`,
    async open(page) {
      await fillForm?.(page);
      await page.getByRole('button', { name: 'Continue' }).click();
      await page.locator('.headline').waitFor();
      await page.waitForTimeout(1000);
      return onStage(
        page,
        ['.headline'],
        553,
        `#stage { padding: 0; }
         #stage .headline { margin: 0; max-width: none; border-radius: 0; }
         #stage .headline .footer, #stage .headline button,
         #stage .headline .filed-hint { display: none; }`
      );
    },
  };
}

/**
 * @param {Page} page
 */
async function fillWidowedForm(page) {
  await page
    .getByRole('button', { name: /Widowed/ })
    .first()
    .click();
  await page.locator('#gender0').selectOption({ label: 'Female' });
  const fields = {
    'birthdate0-month': '07',
    'birthdate0-day': '20',
    'birthdate0-year': '1966',
    pia0: '2000',
    'birthdate1-month': '03',
    'birthdate1-day': '10',
    'birthdate1-year': '1960',
    'death-month-year': '2024',
    pia1: '2300',
  };
  for (const [id, value] of Object.entries(fields)) {
    await page.locator(`#${id}`).fill(value);
  }
  await page.locator('#death-month-month').selectOption({ label: 'March' });
  await page.getByLabel('No Social Security benefits yet').check();
}

/**
 * @param {Scene} scene
 * @param {'light' | 'dark'} colorScheme
 * @param {string} origin
 * @param {import('playwright').Browser} browser
 */
async function record(scene, colorScheme, origin, browser) {
  const context = await browser.newContext({
    colorScheme,
    deviceScaleFactor: scene.play ? 1.5 : 2,
    viewport: { width: 1280, height: 1100 },
    timezoneId: 'America/Los_Angeles',
  });
  // Also keeps the recording out of the site's analytics.
  await context.route(
    (url) =>
      url.protocol.startsWith('http') &&
      url.origin !== origin &&
      !/^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname),
    (route) => route.abort()
  );
  // On the site a Cloudflare function answers this. A fixed rate keeps the
  // recordings the same from one day to the next.
  await context.route(`${origin}/api/treasury-rate`, (route) =>
    route.fulfill({ json: { date: '2026-12-29', ratePercent: 2.5 } })
  );
  const page = await context.newPage();
  await page.clock.setFixedTime(TODAY);
  await page.goto(`${origin}${scene.url}`, { waitUntil: 'networkidle' });
  const element = await scene.open(page);
  await page.evaluate(() => document.fonts.ready);
  const suffix = colorScheme === 'dark' ? '-dark' : '';

  if (!scene.play) {
    await element.screenshot({
      path: path.join(PICTURES, `${scene.name}${suffix}.png`),
    });
    await context.close();
    return;
  }

  const frames = mkdtempSync(path.join(tmpdir(), 'demo-'));
  let count = 0;
  await scene.play(page, async () => {
    const file = `${String(count++).padStart(4, '0')}.png`;
    await element.screenshot({ path: path.join(frames, file) });
  });
  const rate = String(scene.framesPerSecond ?? FRAMES_PER_SECOND);
  const even = 'crop=trunc(iw/2)*2:trunc(ih/2)*2';
  const target = path.join(VIDEOS, `${scene.name}${suffix}`);
  ffmpeg([
    ...['-framerate', rate, '-i', path.join(frames, '%04d.png'), '-vf', even],
    ...['-c:v', 'libx264', '-preset', 'veryslow', '-crf', '27'],
    ...['-pix_fmt', 'yuv420p', '-movflags', '+faststart', `${target}.mp4`],
  ]);
  ffmpeg([
    ...['-i', path.join(frames, '0000.png'), '-vf', even, '-q:v', '9'],
    `${target}-poster.jpg`,
  ]);
  rmSync(frames, { recursive: true });
  await context.close();
}

/**
 * @param {string[]} args
 */
function ffmpeg(args) {
  execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: 'inherit' });
}

async function main() {
  const wanted = process.argv.slice(2);
  const scenes = SCENES.filter(
    ({ name }) =>
      wanted.length === 0 || wanted.some((part) => name.includes(part))
  );
  if (scenes.length === 0) throw new Error(`No scene matches ${wanted}`);
  const server = await preview({
    logLevel: 'silent',
    preview: { host: '127.0.0.1', port: 0, open: false },
  });
  const browser = await chromium.launch();
  const origin = new URL(server.resolvedUrls.local[0]).origin;
  try {
    await Promise.all(
      scenes.flatMap((scene) =>
        /** @type {const} */ (['light', 'dark']).map(async (colorScheme) => {
          await record(scene, colorScheme, origin, browser);
          console.log(`${scene.name}, ${colorScheme}`);
        })
      )
    );
  } finally {
    await browser.close();
    await server.close();
  }
}

await main();
