/**
 * Compares two directories of pictures with reg-cli.
 */

import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';

/**
 * @typedef {object} Changes names of pictures, without their extension
 * @property {string[]} changed
 * @property {string[]} added
 * @property {string[]} removed
 */

/**
 * How different two colors must be to count, from 0 to 1. This reports a gray
 * that moves by 2 of 255 levels, and ignores 1. At 0.02, #f8f9fa and #f5f5f5
 * counted as the same color.
 */
const COLOR_THRESHOLD = '0.005';

/**
 * @param {string[]} args
 * @param {string} [cwd]
 */
export function regCli(args, cwd) {
  execFileSync(path.resolve('node_modules/.bin/reg-cli'), args, {
    cwd,
    stdio: ['ignore', 'ignore', 'inherit'],
  });
}

/**
 * @param {object} options
 * @param {string} options.before directory of pictures
 * @param {string} options.after directory of pictures
 * @param {string} options.diff directory to write pictures of the differences to
 * @returns {Changes}
 */
export function comparePictures({ before, after, diff }) {
  const result = `${diff}.json`;
  const options = ['--matchingThreshold', COLOR_THRESHOLD, '--ignoreChange'];
  regCli([after, before, diff, '--json', result, ...options]);
  const { failedItems, newItems, deletedItems } = JSON.parse(
    readFileSync(result, 'utf8')
  );
  return {
    changed: failedItems.map(pictureName),
    added: newItems.map(pictureName),
    removed: deletedItems.map(pictureName),
  };
}

/**
 * @param {Changes} changes
 * @returns {number}
 */
export function countChanges({ changed, added, removed }) {
  return changed.length + added.length + removed.length;
}

/**
 * @param {string} file
 * @returns {string}
 */
function pictureName(file) {
  return path.basename(file, '.png');
}
