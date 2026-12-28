/**
 * Builds the page that shows the changed stories, using reg-cli's viewer.
 */

import { execFileSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { changedNames, pictureFile } from './compare.js';

/** @typedef {import('./capture.js').Failure} Failure */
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
 * @param {string} options.output directory to write to
 */
export function writeReport({ groups, before, after, output }) {
  const at = (/** @type {string} */ side) => path.join(output, side);
  /**
   * @param {keyof Changes} kind
   * @param {Record<string, string>} sources directories to copy from, by side
   * @returns {string[]} the pictures' paths below each side
   */
  const addPictures = (kind, sources) =>
    groups.flatMap(({ directory, changes }) =>
      changes[kind].map((name) => {
        for (const [side, source] of Object.entries(sources)) {
          const copy = pictureFile(path.join(at(side), directory), name);
          cpSync(pictureFile(source, name), copy);
        }
        return `${directory}/${name}.png`;
      })
    );

  for (const side of ['before', 'after'])
    mkdirSync(at(side), { recursive: true });
  const failedItems = addPictures('changed', { before, after });
  const newItems = addPictures('added', { after });
  const deletedItems = addPictures('removed', { before });

  // With absolute paths, reg-cli does not find its files for `--from`.
  regCli(['after', 'before', 'diff', '--ignoreChange'], output);
  for (const file of failedItems) {
    // reg-cli draws nothing for a change it does not see. See compare.js.
    if (!existsSync(path.join(at('diff'), file))) {
      cpSync(path.join(at('after'), file), path.join(at('diff'), file));
    }
  }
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
  regCli(['--from', 'reg.json', '--report', 'index.html'], output);
}

/**
 * @param {string[]} args
 * @param {string} cwd
 */
function regCli(args, cwd) {
  execFileSync(path.resolve('node_modules/.bin/reg-cli'), args, {
    cwd,
    stdio: ['ignore', 'ignore', 'inherit'],
  });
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
 * @param {Failure[]} brokenBefore stories that have no picture before
 * @returns {string} Markdown for the page of the workflow run
 */
export function summarize(groups, brokenBefore) {
  const tables = groups
    .filter(({ changes }) => changedNames(changes).length > 0)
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
    });
  if (tables.length === 0) return 'No story changed.\n';
  if (brokenBefore.length === 0) return tables.join('\n');
  const broken = brokenBefore.map(
    ({ name, reason }) => `- ${name}: ${reason.split('\n', 1)[0]}`
  );
  const heading = '### Listed as new because they do not render on the base';
  return [...tables, [heading, '', ...broken, ''].join('\n')].join('\n');
}
