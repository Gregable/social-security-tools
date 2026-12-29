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
 * pointer is on it. axe-core cannot measure text on a gradient, a picture or a
 * canvas: src/test/quality/colors.test.ts looks after those colors. Changes the
 * page, so take its picture first.
 *
 * @param {Page} page
 * @returns {Promise<string[]>}
 */
export async function findFaintText(page) {
  await page.evaluate(AXE);
  const faint = await measure(page);
  await page.addStyleTag({
    content: '*, ::before, ::after { transition: none !important; }',
  });
  await page.evaluate(hoverEverything);
  const hovered = await measure(page);
  return [
    ...faint,
    ...hovered
      .filter((text) => !faint.includes(text))
      .map((text) => `on hover, ${text}`),
  ];
}

/**
 * @param {Page} page
 * @returns {Promise<string[]>}
 */
function measure(page) {
  return page.evaluate(async () => {
    const options = {
      runOnly: ['color-contrast'],
      // By default, it skips single characters.
      checks: { 'color-contrast': { options: { ignoreLength: true } } },
    };
    const { violations, incomplete } = await window.axe.run(options);
    const nodesOf = (/** @type {import('axe-core').Result[]} */ results) =>
      results.flatMap(({ nodes }) => nodes);
    // It is not sure about text in the very color of its background.
    const invisible = nodesOf(incomplete).filter(
      ({ any: [check] }) => check?.data?.messageKey === 'equalRatio'
    );
    return [...nodesOf(violations), ...invisible].map(
      ({ any: [{ data }], target }) =>
        `${data.fgColor} on ${data.bgColor} is ${data.contrastRatio}:1 at ` +
        target.join(' ')
    );
  });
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
