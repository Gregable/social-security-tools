/// <reference path="./axe-window.d.ts" />

/**
 * Finds text on a page that is hard to read.
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** @typedef {import('playwright').Page} Page */

const AXE = readFileSync(
  fileURLToPath(import.meta.resolve('axe-core/axe.min.js')),
  'utf8'
);

/**
 * Lists the text with less contrast than WCAG AA asks for, also while the
 * pointer is on it. Cannot see text on a canvas, whose colors are in
 * src/test/quality/colors.test.ts. Changes the page, so take its picture first.
 *
 * @param {Page} page
 * @returns {Promise<string[]>}
 */
export async function findFaintText(page) {
  await page.evaluate(AXE);
  await page.addStyleTag({
    content: '*, ::before, ::after { transition: none !important; }',
  });
  const faint = await measureBothEnds(page);
  await page.evaluate(hoverEverything);
  const hovered = await measureBothEnds(page);
  return [
    ...faint,
    ...hovered
      .filter((text) => !faint.includes(text))
      .map((text) => `on hover, ${text}`),
  ];
}

/**
 * Text on a gradient is hardest to read at one of its ends.
 *
 * @param {Page} page
 * @returns {Promise<string[]>}
 */
async function measureBothEnds(page) {
  const first = await page.evaluate(measure, 0);
  const last = await page.evaluate(measure, -1);
  return [...new Set([...first, ...last])];
}

/**
 * Runs in the page. Measures it with every gradient in one of its colors,
 * because axe-core skips text on a gradient.
 *
 * @param {number} end index of that color: 0 is the first, -1 the last
 * @returns {Promise<string[]>}
 */
async function measure(end) {
  const gradients = [
    .../** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll('*')),
  ].flatMap((element) => {
    const image = getComputedStyle(element).backgroundImage;
    if (!image.startsWith('linear-gradient(')) return [];
    const color = image.match(/rgba?\([^()]*\)/g)?.at(end) ?? '';
    return [{ element, color, style: element.style.cssText }];
  });
  for (const { element, color } of gradients) {
    element.style.setProperty('background', color, 'important');
  }

  // By default, it also skips single characters, symbols, and text with a
  // ::before or ::after near it.
  const everyText = {
    ignoreLength: true,
    ignoreUnicode: false,
    ignorePseudo: true,
  };
  const options = {
    runOnly: ['color-contrast'],
    checks: { 'color-contrast': { options: everyText } },
  };
  const { violations, incomplete } = await window.axe.run(options);
  for (const { element, style } of gradients) element.style.cssText = style;

  // It reports its own crash as a result that is incomplete.
  const crash = incomplete.find(({ error }) => error);
  if (crash) throw new Error(`axe-core failed: ${crash.error?.message}`);
  const tooFaint = violations.flatMap(({ nodes }) => nodes);
  // It is not sure about text in the very color of its background.
  const invisible = incomplete
    .flatMap(({ nodes }) => nodes)
    .filter(({ any: [check] }) => check?.data?.messageKey === 'equalRatio');
  return [...tooFaint, ...invisible].map(
    ({ any: [{ data }], target }) =>
      `${data.fgColor} on ${data.bgColor} is ${data.contrastRatio}:1 at ` +
      target.join(' ')
  );
}

/** Runs in the page. Makes every `:hover` rule apply, as strong as before. */
function hoverEverything() {
  /** @param {CSSStyleSheet | CSSGroupingRule} group */
  function rewrite(group) {
    for (const rule of group.cssRules) {
      if (rule instanceof CSSStyleRule) {
        rule.selectorText = rule.selectorText.replaceAll(':hover', ':not(.x)');
      } else if (rule instanceof CSSGroupingRule) {
        rewrite(rule);
      }
    }
  }
  for (const sheet of document.styleSheets) {
    // Those of another site did not load, and cannot be read.
    if (!sheet.href || sheet.href.startsWith(location.origin)) rewrite(sheet);
  }
}
