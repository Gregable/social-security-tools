/**
 * Remembers what was approved, so that a later push asks only about what is
 * new. An approval is a directory with the `before` and `after` pictures that
 * the reviewer saw; a new story has no picture before, a deleted one none
 * after.
 */

import { cpSync, existsSync } from 'node:fs';
import path from 'node:path';
import { changedNames, pictureFile, samePicture } from './compare.js';

/** @typedef {import('./compare.js').Changes} Changes */

const SIDES = ['before', 'after'];

/**
 * @param {object} options
 * @param {Changes} options.changes
 * @param {string} options.pictures directory with all pictures, by side
 * @param {string} options.approval directory to write to
 */
export function writeApproval({ changes, pictures, approval }) {
  for (const side of SIDES) {
    for (const name of changedNames(changes)) {
      const picture = pictureFile(path.join(pictures, side), name);
      if (existsSync(picture)) {
        cpSync(picture, pictureFile(path.join(approval, side), name));
      }
    }
  }
}

/**
 * A change is approved only while both sides look as they did then. When only
 * `after` was compared, a story that another change had altered on main could
 * go back to its approved look unseen.
 *
 * @param {object} options
 * @param {Changes} options.changes
 * @param {string} options.pictures directory with all pictures, by side
 * @param {string} options.approval written by {@link writeApproval}; may be
 *   missing
 * @returns {{ toReview: Changes, alreadyApproved: Changes }}
 */
export function splitByApproval({ changes, pictures, approval }) {
  const approved = new Set(
    changedNames(changes).filter((name) =>
      SIDES.every((side) =>
        samePicture(
          pictureFile(path.join(pictures, side), name),
          pictureFile(path.join(approval, side), name)
        )
      )
    )
  );
  /** @param {boolean} wanted */
  const select = (wanted) => {
    const isWanted = (/** @type {string} */ name) =>
      approved.has(name) === wanted;
    return {
      changed: changes.changed.filter(isWanted),
      added: changes.added.filter(isWanted),
      removed: changes.removed.filter(isWanted),
    };
  };
  return { toReview: select(false), alreadyApproved: select(true) };
}
