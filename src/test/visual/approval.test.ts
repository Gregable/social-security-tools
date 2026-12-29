import { rmSync } from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  splitByApproval,
  writeApproval,
} from '../../../scripts/visual/approval.js';
import { comparePictures } from '../../../scripts/visual/compare.js';
import { type Picture, temporaryDirectory, writePictures } from './pictures';

const NOTHING = { changed: [], added: [], removed: [] };
const LIGHT = { gray: 250 };
const MIDDLE = { gray: 150 };
const DARK = { gray: 50 };

type Pictures = Record<string, Picture>;

let root: string;
beforeEach(() => {
  root = temporaryDirectory();
});
afterEach(() => rmSync(root, { recursive: true }));

function push(name: string, before: Pictures, after: Pictures) {
  const pictures = path.join(root, name);
  const changes = comparePictures(
    writePictures(path.join(pictures, 'before'), before),
    writePictures(path.join(pictures, 'after'), after)
  );
  return { changes, pictures, approval: path.join(root, 'approval.json') };
}

describe('approval', () => {
  it('asks about everything when nothing was approved', () => {
    const { toReview, alreadyApproved } = splitByApproval(
      push('first', { a: LIGHT, c: LIGHT }, { a: DARK, b: DARK })
    );
    expect(toReview).toEqual({
      changed: ['a.png'],
      added: ['b.png'],
      removed: ['c.png'],
    });
    expect(alreadyApproved).toEqual(NOTHING);
  });

  it('does not ask again about what looks as approved', () => {
    const before = { a: LIGHT, c: LIGHT };
    const after = { a: DARK, b: DARK };
    writeApproval(push('first', before, after));
    const { toReview, alreadyApproved } = splitByApproval(
      push('second', before, after)
    );
    expect(toReview).toEqual(NOTHING);
    expect(alreadyApproved).toEqual({
      changed: ['a.png'],
      added: ['b.png'],
      removed: ['c.png'],
    });
  });

  it('asks about what changed, appeared or went away since', () => {
    const before = { a: LIGHT, b: LIGHT, c: LIGHT, e: LIGHT };
    writeApproval(push('first', before, { a: DARK, b: DARK, e: LIGHT }));
    const { toReview, alreadyApproved } = splitByApproval(
      push('second', before, { a: DARK, b: MIDDLE, d: DARK })
    );
    expect(toReview).toEqual({
      changed: ['b.png'],
      added: ['d.png'],
      removed: ['e.png'],
    });
    expect(alreadyApproved).toEqual({
      changed: ['a.png'],
      added: [],
      removed: ['c.png'],
    });
  });

  it('asks again when the story has changed on the base', () => {
    writeApproval(push('first', { a: LIGHT }, { a: DARK }));
    // Another pull request made it MIDDLE. Merging this one would undo that.
    const { toReview } = splitByApproval(
      push('second', { a: MIDDLE }, { a: DARK })
    );
    expect(toReview.changed).toEqual(['a.png']);
  });

  it('asks again when a story approved as new turns out to be changed', () => {
    writeApproval(push('first', {}, { a: DARK }));
    const { toReview } = splitByApproval(
      push('second', { a: LIGHT }, { a: DARK })
    );
    expect(toReview.changed).toEqual(['a.png']);
  });
});
