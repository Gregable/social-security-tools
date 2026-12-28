/**
 * Builds the page that shows the changed stories, using reg-cli's viewer.
 */

import {
  cpSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { countChanges, regCli } from './compare.js';

/** @typedef {import('./compare.js').Changes} Changes */

/**
 * @typedef {object} Group stories listed together in the report
 * @property {string} title heading in the summary
 * @property {string} directory shown before each story's name in the report
 * @property {Changes} changes
 */

/** The pictures go right after this, before the viewer's own script. */
const APP_ROOT = '<div id="app"></div>';

/**
 * Runs in the report, before the viewer. The viewer asks for pictures by path;
 * this answers with the ones stored in the page.
 */
const SERVE_STORED_PICTURES = `(() => {
  const stored = (url) => window.__pictures__[decodeURI(String(url))] ?? url;
  const { set, ...src } = Object.getOwnPropertyDescriptor(
    HTMLImageElement.prototype, 'src');
  Object.defineProperty(HTMLImageElement.prototype, 'src',
    { ...src, set(url) { set.call(this, stored(url)); } });
  const { setAttribute } = Element.prototype;
  Element.prototype.setAttribute = function (name, value) {
    const isPicture = name === 'src' && this instanceof HTMLImageElement;
    setAttribute.call(this, name, isPicture ? stored(value) : value);
  };
})();`;

/**
 * Writes the report as a directory: `index.html` and the pictures it shows.
 *
 * @param {object} options
 * @param {Group[]} options.groups in the order to list them
 * @param {string} options.before directory of pictures
 * @param {string} options.after directory of pictures
 * @param {string} options.diff directory of pictures
 * @param {string} options.output directory to write to
 */
export function writeReport({ groups, before, after, diff, output }) {
  /**
   * @param {keyof Changes} kind
   * @param {Record<string, string>} sources directories to copy from, by the
   *   name of the directory in the report
   * @returns {string[]} the pictures' paths in those directories
   */
  const addPictures = (kind, sources) =>
    groups.flatMap(({ directory: group, changes }) =>
      changes[kind].map((name) => {
        const file = `${group}/${name}.png`;
        for (const [directory, source] of Object.entries(sources)) {
          cpSync(
            path.join(source, `${name}.png`),
            path.join(output, directory, file)
          );
        }
        return file;
      })
    );

  mkdirSync(output, { recursive: true });
  const failedItems = addPictures('changed', { before, after, diff });
  const newItems = addPictures('added', { after });
  const deletedItems = addPictures('removed', { before });
  writeFileSync(
    path.join(output, 'reg.json'),
    JSON.stringify({
      failedItems,
      newItems,
      deletedItems,
      passedItems: [],
      expectedItems: [...failedItems, ...deletedItems],
      actualItems: [...failedItems, ...newItems],
      diffItems: failedItems,
      actualDir: 'after',
      expectedDir: 'before',
      diffDir: 'diff',
    })
  );
  // With absolute paths, reg-cli fails to find its files here.
  regCli(['--from', 'reg.json', '--report', 'index.html'], output);
}

/**
 * Packs a report directory into one HTML file.
 *
 * @param {string} directory written by {@link writeReport}
 * @returns {string} the page
 */
export function packReport(directory) {
  const pictures = Object.fromEntries(
    readdirSync(directory, { recursive: true, encoding: 'utf8' })
      .filter((file) => path.extname(file) === '.png')
      .map((file) => [
        file.split(path.sep).join('/'),
        `data:image/png;base64,${readFileSync(path.join(directory, file), 'base64')}`,
      ])
  );
  return embedPictures(
    readFileSync(path.join(directory, 'index.html'), 'utf8'),
    pictures
  );
}

/**
 * @param {string} page the viewer's page
 * @param {Record<string, string>} pictures data URLs by path
 * @returns {string}
 */
export function embedPictures(page, pictures) {
  const [head, viewer, ...rest] = page.split(APP_ROOT);
  if (viewer === undefined || rest.length > 0) {
    throw new Error(
      `Expected ${APP_ROOT} once in reg-cli's report. Its format has changed.`
    );
  }
  // `<` would let a file name end the script element.
  const json = JSON.stringify(pictures).replaceAll('<', '\\u003c');
  const script = `window.__pictures__ = ${json};\n${SERVE_STORED_PICTURES}`;
  return `${head}${APP_ROOT}<script>${script}</script>${viewer}`;
}

/**
 * @param {Group[]} groups
 * @returns {string} Markdown for the page of the workflow run
 */
export function summarize(groups) {
  const shown = groups.filter(({ changes }) => countChanges(changes) > 0);
  if (shown.length === 0) return 'No story changed.\n';
  return shown
    .map(({ title, changes }) => {
      const rows = [
        ...changes.changed.map((name) => `| ${name} | changed |`),
        ...changes.added.map((name) => `| ${name} | new |`),
        ...changes.removed.map((name) => `| ${name} | deleted |`),
      ];
      return [
        `### ${title}: ${rows.length}`,
        '',
        '| Story | |',
        '| --- | --- |',
        ...rows,
        '',
      ].join('\n');
    })
    .join('\n');
}
