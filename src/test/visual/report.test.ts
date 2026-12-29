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

const CHANGES = {
  changed: ['a.png', 'wider.png'],
  added: ['b.png'],
  removed: ['c.png'],
};
const NOTHING = { changed: [], added: [], removed: [] };
const TO_REVIEW = { title: 'To review', directory: '1-to-review' };
const APPROVED = { title: 'Already approved', directory: '2-already-approved' };

let root: string;
beforeEach(() => {
  root = temporaryDirectory();
});
afterEach(() => rmSync(root, { recursive: true }));

describe('the report', () => {
  it('holds every picture it shows, under its group', () => {
    const output = path.join(root, 'report');
    writeReport({
      groups: [{ ...TO_REVIEW, changes: CHANGES }],
      before: writePictures(path.join(root, 'before'), {
        a: { gray: 250 },
        wider: { gray: 255 },
        c: { gray: 250 },
      }),
      after: writePictures(path.join(root, 'after'), {
        a: { gray: 50 },
        // reg-cli sees no change here, and draws no difference.
        wider: { gray: 255, width: 12 },
        b: { gray: 250 },
      }),
      output,
    });
    const page = packReport(output);
    for (const picture of [
      'before/1-to-review/a.png',
      'after/1-to-review/a.png',
      'diff/1-to-review/a.webp',
      'before/1-to-review/wider.png',
      'after/1-to-review/wider.png',
      'diff/1-to-review/wider.webp',
      'after/1-to-review/b.png',
      'before/1-to-review/c.png',
    ]) {
      expect(page).toContain(`"${picture}":"data:image/`);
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
    const summary = summarize(
      [
        { ...TO_REVIEW, changes: CHANGES },
        { ...APPROVED, changes: NOTHING },
      ],
      []
    );
    expect(summary).toContain('### To review: 4');
    expect(summary).toContain('| a.png | changed |');
    expect(summary).toContain('| b.png | new |');
    expect(summary).toContain('| c.png | deleted |');
    expect(summary).not.toContain('Already approved');
    expect(summary).not.toContain('do not render');
  });

  it('says which stories only look new because the base is broken', () => {
    const summary = summarize(
      [{ ...TO_REVIEW, changes: CHANGES }],
      [{ file: 'b.png', reason: 'Timeout\nCall log: ...' }]
    );
    expect(summary).toContain('do not render on the base');
    expect(summary).toContain('- b.png: Timeout\n');
    expect(summary).not.toContain('Call log');
  });

  it('says so when nothing changed', () => {
    expect(summarize([], [])).toBe('Nothing changed.\n');
  });
});
