import { rmSync } from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  readApproval,
  splitByApproval,
  writeApproval,
} from '../../../scripts/visual/approval.js';
import { type Color, temporaryDirectory, writePictures } from './pictures';

const NOTHING = { changed: [], added: [], removed: [] };

let root: string;
beforeEach(() => {
  root = temporaryDirectory();
});
afterEach(() => rmSync(root, { recursive: true }));

function approve(
  changes: Parameters<typeof writeApproval>[0]['changes'],
  pictures: Record<string, Color>
) {
  const after = writePictures(path.join(root, 'approved-after'), pictures);
  writeApproval({ changes, after, output: path.join(root, 'approval') });
}

function review(
  changes: Parameters<typeof splitByApproval>[0],
  pictures: Record<string, Color>
) {
  const approved = readApproval({
    changes,
    after: writePictures(path.join(root, 'after'), pictures),
    approval: path.join(root, 'approval'),
    scratch: path.join(root, 'scratch'),
  });
  return splitByApproval(changes, approved);
}

describe('approval', () => {
  it('asks about everything when nothing was approved', () => {
    const changes = { changed: ['a'], added: ['b'], removed: ['c'] };
    expect(review(changes, { a: '#f5f5f5', b: '#f5f5f5' })).toEqual({
      toReview: changes,
      alreadyApproved: NOTHING,
    });
  });

  it('asks again about nothing that still looks as approved', () => {
    const changes = { changed: ['a'], added: ['b'], removed: ['c'] };
    approve(changes, { a: '#f5f5f5', b: '#f5f5f5' });
    expect(review(changes, { a: '#f5f5f5', b: '#f5f5f5' })).toEqual({
      toReview: NOTHING,
      alreadyApproved: changes,
    });
  });

  it('asks about what changed, appeared or went away since', () => {
    approve(
      { changed: ['a', 'b'], added: [], removed: ['c'] },
      { a: '#f5f5f5', b: '#f5f5f5' }
    );
    expect(
      review(
        { changed: ['a', 'b'], added: ['d'], removed: ['c', 'e'] },
        { a: '#f5f5f5', b: '#f8f9fa', d: '#f5f5f5' }
      )
    ).toEqual({
      toReview: { changed: ['b'], added: ['d'], removed: ['e'] },
      alreadyApproved: { changed: ['a'], added: [], removed: ['c'] },
    });
  });

  it('remembers an approval of deletions alone', () => {
    const changes = { changed: [], added: [], removed: ['c'] };
    approve(changes, {});
    // An upload does not keep empty directories.
    rmSync(path.join(root, 'approval', 'pictures'), { recursive: true });
    expect(review(changes, {}).toReview).toEqual(NOTHING);
    expect(
      review({ ...changes, added: ['d'] }, { d: '#f5f5f5' }).toReview
    ).toEqual({ ...NOTHING, added: ['d'] });
  });
});
