/**
 * Remembers what was approved, so that a later push asks only about what is
 * new. An approval is a file with a fingerprint of both pictures that the
 * reviewer saw of each change: before and after.
 */

import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { changedFiles } from './compare.js';

/** @typedef {import('./compare.js').Changes} Changes */

/**
 * @typedef {Record<string, string>} Approval for each file, the fingerprints
 *   of its two pictures
 */

/**
 * @param {object} options
 * @param {Changes} options.changes
 * @param {string} options.pictures directory with the pictures, by side
 * @param {string} options.approval file to write to
 */
export function writeApproval({ changes, pictures, approval }) {
  /** @type {Approval} */
  const seen = Object.fromEntries(
    changedFiles(changes).map((file) => [file, fingerprints(pictures, file)])
  );
  writeFileSync(approval, JSON.stringify(seen, null, 2));
}

/**
 * A change is approved only while both sides look as they did then. When only
 * the picture after counted, a story that another change had altered on main
 * could go back to its approved look unseen.
 *
 * @param {object} options
 * @param {Changes} options.changes
 * @param {string} options.pictures directory with the pictures, by side
 * @param {string} options.approval file that {@link writeApproval} wrote; may
 *   be missing
 * @returns {{ toReview: Changes, alreadyApproved: Changes }}
 */
export function splitByApproval({ changes, pictures, approval }) {
  /** @type {Approval} */
  const seen = existsSync(approval)
    ? JSON.parse(readFileSync(approval, 'utf8'))
    : {};
  const approved = new Set(
    changedFiles(changes).filter(
      (file) => seen[file] === fingerprints(pictures, file)
    )
  );
  /** @param {boolean} wanted */
  const select = (wanted) => {
    const isWanted = (/** @type {string} */ file) =>
      approved.has(file) === wanted;
    return {
      changed: changes.changed.filter(isWanted),
      added: changes.added.filter(isWanted),
      removed: changes.removed.filter(isWanted),
    };
  };
  return { toReview: select(false), alreadyApproved: select(true) };
}

/**
 * @param {string} pictures directory with the pictures, by side
 * @param {string} file
 * @returns {string}
 */
function fingerprints(pictures, file) {
  return ['before', 'after']
    .map((side) => {
      const picture = path.join(pictures, side, file);
      // A new story has no picture before, a deleted one none after.
      if (!existsSync(picture)) return 'none';
      return createHash('sha256').update(readFileSync(picture)).digest('hex');
    })
    .join(' ');
}
