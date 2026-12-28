/**
 * Remembers which changes were approved, so that a later push asks only about
 * what is new. An approval is a directory: `pictures/` holds the approved
 * picture of each changed or new story, `removed.json` the deleted stories.
 */

import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { comparePictures } from './compare.js';

/** @typedef {import('./compare.js').Changes} Changes */

/**
 * @typedef {object} Approved
 * @property {string[]} pictures changed or new stories that still look as
 *   they did when they were approved
 * @property {string[]} removed deleted stories whose deletion was approved
 */

/**
 * @param {object} options
 * @param {Changes} options.changes
 * @param {string} options.after directory of pictures
 * @param {string} options.output directory to write to
 */
export function writeApproval({ changes, after, output }) {
  copyPictures([...changes.changed, ...changes.added], after, output);
  writeFileSync(
    path.join(output, 'removed.json'),
    JSON.stringify(changes.removed)
  );
}

/**
 * @param {object} options
 * @param {Changes} options.changes
 * @param {string} options.after directory of pictures
 * @param {string} options.approval written by {@link writeApproval}; may be
 *   missing
 * @param {string} options.scratch directory to use for the comparison
 * @returns {Approved}
 */
export function readApproval({ changes, after, approval, scratch }) {
  const removedFile = path.join(approval, 'removed.json');
  if (!existsSync(removedFile)) return { pictures: [], removed: [] };
  const removed = JSON.parse(readFileSync(removedFile, 'utf8'));

  const names = [...changes.changed, ...changes.added];
  const approved = path.join(approval, 'pictures');
  // An approval of deletions alone has no pictures, and loses the directory.
  if (names.length === 0 || !existsSync(approved)) {
    return { pictures: [], removed };
  }
  copyPictures(names, after, scratch);
  const since = comparePictures({
    before: approved,
    after: path.join(scratch, 'pictures'),
    diff: path.join(scratch, 'diff'),
  });
  const different = new Set([...since.changed, ...since.added]);
  return { pictures: names.filter((name) => !different.has(name)), removed };
}

/**
 * @param {Changes} changes
 * @param {Approved} approved
 * @returns {{ toReview: Changes, alreadyApproved: Changes }}
 */
export function splitByApproval(changes, approved) {
  const pictures = new Set(approved.pictures);
  const removed = new Set(approved.removed);
  /** @param {boolean} wanted */
  const select = (wanted) => ({
    changed: changes.changed.filter((name) => pictures.has(name) === wanted),
    added: changes.added.filter((name) => pictures.has(name) === wanted),
    removed: changes.removed.filter((name) => removed.has(name) === wanted),
  });
  return { toReview: select(false), alreadyApproved: select(true) };
}

/**
 * @param {string[]} names
 * @param {string} source
 * @param {string} output
 */
function copyPictures(names, source, output) {
  mkdirSync(path.join(output, 'pictures'), { recursive: true });
  for (const name of names) {
    const file = `${name}.png`;
    cpSync(path.join(source, file), path.join(output, 'pictures', file));
  }
}
