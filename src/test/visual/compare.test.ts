import { rmSync } from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  comparePictures,
  countChanges,
} from '../../../scripts/visual/compare.js';
import { temporaryDirectory, writePictures } from './pictures';

let root: string;
beforeEach(() => {
  root = temporaryDirectory();
});
afterEach(() => rmSync(root, { recursive: true }));

describe('comparePictures', () => {
  it('sorts pictures into changed, added and removed', () => {
    const changes = comparePictures({
      before: writePictures(path.join(root, 'before'), {
        same: '#f5f5f5',
        gray: '#f5f5f5',
        gone: '#f5f5f5',
      }),
      after: writePictures(path.join(root, 'after'), {
        same: '#f5f5f5',
        // A swap that reg-cli's looser thresholds count as the same color.
        gray: '#f8f9fa',
        fresh: '#f5f5f5',
      }),
      diff: path.join(root, 'diff'),
    });
    expect(changes).toEqual({
      changed: ['gray'],
      added: ['fresh'],
      removed: ['gone'],
    });
    expect(countChanges(changes)).toBe(3);
  });

  it('ignores a difference of one level, which nobody can see', () => {
    const changes = comparePictures({
      before: writePictures(path.join(root, 'before'), { a: '#f5f5f5' }),
      after: writePictures(path.join(root, 'after'), { a: '#f6f6f6' }),
      diff: path.join(root, 'diff'),
    });
    expect(countChanges(changes)).toBe(0);
  });
});
