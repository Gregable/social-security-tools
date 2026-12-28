/**
 * Decides which pictures differ. A picture counts as unchanged only when it is
 * shown to be: reg-cli, which draws the report, passes pictures that grew by
 * white space, and small changes to edges such as a rounder corner.
 */

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';

/**
 * @typedef {object} Changes names of pictures, without their extension
 * @property {string[]} changed
 * @property {string[]} added
 * @property {string[]} removed
 */

/** Of 255, per color channel. Nobody can see a difference of one. */
const TOLERANCE = 1;

/**
 * @param {string} directory
 * @param {string} name
 * @returns {string}
 */
export function pictureFile(directory, name) {
  return path.join(directory, `${name}.png`);
}

/**
 * @param {string} before directory of pictures
 * @param {string} after directory of pictures
 * @returns {Changes}
 */
export function comparePictures(before, after) {
  const old = pictureNames(before);
  const current = pictureNames(after);
  return {
    changed: current.filter(
      (name) =>
        old.includes(name) &&
        !samePicture(pictureFile(before, name), pictureFile(after, name))
    ),
    added: current.filter((name) => !old.includes(name)),
    removed: old.filter((name) => !current.includes(name)),
  };
}

/**
 * @param {string} one path of a picture, which may be missing
 * @param {string} other path of a picture, which may be missing
 * @returns {boolean} whether both look the same, or both are missing
 */
export function samePicture(one, other) {
  if (!existsSync(one) || !existsSync(other)) {
    return existsSync(one) === existsSync(other);
  }
  const [oneFile, otherFile] = [readFileSync(one), readFileSync(other)];
  if (oneFile.equals(otherFile)) return true;
  const [a, b] = [PNG.sync.read(oneFile), PNG.sync.read(otherFile)];
  return (
    a.width === b.width &&
    a.height === b.height &&
    a.data.every((level, i) => Math.abs(level - b.data[i]) <= TOLERANCE)
  );
}

/**
 * @param {Changes} changes
 * @returns {string[]}
 */
export function changedNames({ changed, added, removed }) {
  return [...changed, ...added, ...removed];
}

/**
 * @param {string} directory
 * @returns {string[]}
 */
function pictureNames(directory) {
  return readdirSync(directory)
    .filter((file) => path.extname(file) === '.png')
    .map((file) => path.basename(file, '.png'))
    .sort();
}
