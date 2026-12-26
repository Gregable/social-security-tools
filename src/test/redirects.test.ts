/**
 * static/_redirects is read by Cloudflare Pages at deploy time, so nothing
 * else in the build notices a typo in it. The pages below lived at
 * /guide/<name>.html until 2023 and are still linked from other sites.
 */

import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { GUIDE_SLUGS } from '#lib/guide-dates.ts';

const OLD_GUIDE_PAGES = [
  '1st-and-2nd-of-month',
  'covid-awi-drop',
  'delayed-january-bump',
  'earnings-cap',
  'federal-taxes',
  'indexing-factors',
  'inflation',
  'international-agreements',
  'maximum',
];

interface Redirect {
  readonly from: string;
  readonly to: string;
  readonly status: string;
}

function redirects(): Redirect[] {
  const file = resolve(__dirname, '../../static/_redirects');
  return readFileSync(file, 'utf-8')
    .split('\n')
    .filter((line) => line !== '' && !line.startsWith('#'))
    .map((line) => {
      const [from, to, status, ...rest] = line.split(' ');
      expect(rest, line).toEqual([]);
      return { from, to, status };
    });
}

describe('static/_redirects', () => {
  it('sends every old guide page to its current address, permanently', () => {
    for (const slug of OLD_GUIDE_PAGES) {
      expect(redirects()).toContainEqual({
        from: `/guide/${slug}.html`,
        to: `/guides/${slug}`,
        status: '301',
      });
    }
  });

  it('only points at guides that exist, without another hop', () => {
    const targets = GUIDE_SLUGS.map((slug) => `/guides/${slug}`);
    for (const { from, to } of redirects()) {
      expect(targets, from).toContain(to);
      const page = resolve(__dirname, `../routes${to}/+page.svelte`);
      expect(existsSync(page), to).toBe(true);
    }
  });
});
