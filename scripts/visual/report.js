/**
 * Builds the page that shows the changed pictures, using reg-cli's viewer.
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
import { changedFiles, isPicture } from './compare.js';

/** @typedef {import('./capture.js').Failure} Failure */
/** @typedef {import('./compare.js').Changes} Changes */

/**
 * @typedef {object} Group pictures listed together in the report
 * @property {string} title heading in the summary
 * @property {string} directory shown before each file's name in the report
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
      changes[kind].map((file) => {
        for (const [side, source] of Object.entries(sources)) {
          cpSync(path.join(source, file), path.join(at(side), directory, file));
        }
        return `${directory}/${file}`;
      })
    );

  for (const side of ['before', 'after']) {
    mkdirSync(at(side), { recursive: true });
  }
  const failedItems = addPictures('changed', { before, after });
  const newItems = addPictures('added', { after });
  const deletedItems = addPictures('removed', { before });

  // A tenth of the size that the differences have as PNG.
  const format = ['--diffFormat', 'webp'];
  regCli(['after', 'before', 'diff', '--ignoreChange', ...format], output);
  for (const file of failedItems) {
    const { dir, name } = path.parse(file);
    const drawing = path.join(at('diff'), dir, `${name}.webp`);
    // reg-cli draws nothing for a change it does not see. See compare.js.
    if (!existsSync(drawing)) cpSync(path.join(at('after'), file), drawing);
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
      diffImageExtension: 'webp',
    })
  );
  // With absolute paths, reg-cli does not find its files here.
  regCli(['--from', 'reg.json', '--report', 'index.html', ...format], output);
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
      .filter(isPicture)
      .map((file) => [
        file.split(path.sep).join('/'),
        dataUrl(path.join(directory, file)),
      ])
  );
  return embedPictures(
    readFileSync(path.join(directory, 'index.html'), 'utf8'),
    pictures
  );
}

/**
 * @param {string} file
 * @returns {string}
 */
function dataUrl(file) {
  const type = path.extname(file).slice(1).replace('jpg', 'jpeg');
  return `data:image/${type};base64,${readFileSync(file, 'base64')}`;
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
 * @param {Failure[]} brokenBefore what has no picture before
 * @returns {string} Markdown for the page of the workflow run
 */
export function summarize(groups, brokenBefore) {
  const tables = groups
    .filter(({ changes }) => changedFiles(changes).length > 0)
    .map(({ title, changes }) => {
      const rows = [
        ...changes.changed.map((file) => `| ${file} | changed |`),
        ...changes.added.map((file) => `| ${file} | new |`),
        ...changes.removed.map((file) => `| ${file} | deleted |`),
      ];
      return [
        `### ${title}: ${rows.length}`,
        '',
        '| Picture | |',
        '| --- | --- |',
        ...rows,
        '',
      ].join('\n');
    });
  if (tables.length === 0) return 'Nothing changed.\n';
  if (brokenBefore.length === 0) return tables.join('\n');
  const broken = brokenBefore.map(
    ({ file, reason }) => `- ${file}: ${reason.split('\n', 1)[0]}`
  );
  const heading = '### Listed as new because they do not render on the base';
  return [...tables, [heading, '', ...broken, ''].join('\n')].join('\n');
}
