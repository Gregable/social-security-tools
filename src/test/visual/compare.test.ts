import { rmSync } from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  comparePictures,
  samePicture,
} from '../../../scripts/visual/compare.js';
import { type Picture, temporaryDirectory, writePictures } from './pictures';

let root: string;
beforeEach(() => {
  root = temporaryDirectory();
});
afterEach(() => rmSync(root, { recursive: true }));

function looksTheSame(before: Picture, after: Picture): boolean {
  const directory = writePictures(root, { before, after });
  return samePicture(
    path.join(directory, 'before.png'),
    path.join(directory, 'after.png')
  );
}

describe('comparePictures', () => {
  it('sorts pictures into changed, added and removed', () => {
    const before = writePictures(path.join(root, 'before'), {
      same: { gray: 245 },
      other: { gray: 245 },
      gone: { gray: 245 },
    });
    const after = writePictures(path.join(root, 'after'), {
      same: { gray: 245 },
      other: { gray: 200 },
      fresh: { gray: 245 },
    });
    expect(comparePictures(before, after)).toEqual({
      changed: ['other.png'],
      added: ['fresh.png'],
      removed: ['gone.png'],
    });
  });
});

describe('samePicture', () => {
  it('sees a gray that moves by two levels', () => {
    expect(looksTheSame({ gray: 245 }, { gray: 247 })).toBe(false);
  });

  it('ignores a difference of one level, which nobody can see', () => {
    expect(looksTheSame({ gray: 245 }, { gray: 246 })).toBe(true);
  });

  // reg-cli passes both of these.
  it('sees white space added below or beside', () => {
    const white = { gray: 255 };
    expect(looksTheSame(white, { ...white, height: 12 })).toBe(false);
    expect(looksTheSame(white, { ...white, width: 12 })).toBe(false);
  });

  it('sees a single pixel at a corner', () => {
    expect(looksTheSame({ gray: 255 }, { gray: 255, corner: 240 })).toBe(false);
  });

  it('fails on a file that is not a picture', () => {
    const directory = writePictures(root, { picture: { gray: 255 } });
    expect(() =>
      samePicture(
        path.join(directory, 'picture.png'),
        path.resolve('package.json')
      )
    ).toThrow();
  });
});
