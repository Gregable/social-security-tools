import { rmSync } from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  embedPictures,
  packReport,
  summarize,
  writeReport,
} from '../../../scripts/visual/report.js';
import { temporaryDirectory, writePictures } from './pictures';

const NOTHING = { changed: [], added: [], removed: [] };

let root: string;
beforeEach(() => {
  root = temporaryDirectory();
});
afterEach(() => rmSync(root, { recursive: true }));

describe('the report', () => {
  it('holds every picture it shows, under its group', () => {
    const output = path.join(root, 'report');
    writeReport({
      groups: [
        {
          title: 'To review',
          directory: 'to-review',
          changes: { changed: ['a'], added: ['b'], removed: ['c'] },
        },
      ],
      before: writePictures(path.join(root, 'before'), {
        a: '#f5f5f5',
        c: '#f5f5f5',
      }),
      after: writePictures(path.join(root, 'after'), {
        a: '#f8f9fa',
        b: '#f5f5f5',
      }),
      diff: writePictures(path.join(root, 'diff'), { a: '#f6f6f6' }),
      output,
    });
    const page = packReport(output);
    for (const picture of [
      'before/to-review/a.png',
      'after/to-review/a.png',
      'diff/to-review/a.png',
      'after/to-review/b.png',
      'before/to-review/c.png',
    ]) {
      expect(page).toContain(`"${picture}":"data:image/png;base64,`);
    }
  });

  it('fails when the viewer no longer has the expected format', () => {
    expect(() => embedPictures('<main></main>', {})).toThrow(/format/);
  });

  it('does not let a file name end the script', () => {
    const page = embedPictures('<div id="app"></div>', {
      '</script><b>': 'data:,',
    });
    expect(page).not.toContain('</script><b>');
  });
});

describe('summarize', () => {
  it('lists each group that has changes', () => {
    const summary = summarize([
      {
        title: 'To review',
        directory: 'to-review',
        changes: { changed: ['a'], added: ['b'], removed: ['c'] },
      },
      {
        title: 'Already approved',
        directory: 'already-approved',
        changes: NOTHING,
      },
    ]);
    expect(summary).toContain('### To review: 3');
    expect(summary).toContain('| a | changed |');
    expect(summary).toContain('| b | new |');
    expect(summary).toContain('| c | deleted |');
    expect(summary).not.toContain('Already approved');
  });

  it('says so when nothing changed', () => {
    expect(summarize([])).toBe('No story changed.\n');
  });
});
