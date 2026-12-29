/**
 * Decides which pictures differ. A picture counts as unchanged only when it is
 * shown to be: reg-cli, which draws the report, passes pictures that grew by
 * white space, and small changes to edges such as a rounder corner.
 */

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';

/**
 * @typedef {object} Changes file names of pictures
 * @property {string[]} changed
 * @property {string[]} added
 * @property {string[]} removed
 */

/** Of 255, per color channel. Nobody can see a difference of one. */
const TOLERANCE = 1;

/**
 * @param {string} before directory of pictures
 * @param {string} after directory of pictures
 * @returns {Changes}
 */
export function comparePictures(before, after) {
  const old = picturesIn(before);
  const current = picturesIn(after);
  return {
    changed: current.filter(
      (file) =>
        old.includes(file) &&
        !samePicture(path.join(before, file), path.join(after, file))
    ),
    added: current.filter((file) => !old.includes(file)),
    removed: old.filter((file) => !current.includes(file)),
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
  // JPEG spreads a difference over its surroundings, so any one counts.
  if (path.extname(one) !== '.png') return false;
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
export function changedFiles({ changed, added, removed }) {
  return [...changed, ...added, ...removed];
}

/**
 * @param {string} directory
 * @returns {string[]}
 */
function picturesIn(directory) {
  return readdirSync(directory).filter(isPicture).sort();
}

/**
 * @param {string} file
 * @returns {boolean}
 */
export function isPicture(file) {
  return ['.png', '.jpg', '.webp'].includes(path.extname(file));
}
