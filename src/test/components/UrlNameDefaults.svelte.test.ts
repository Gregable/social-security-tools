/**
 * The names shown for people loaded from a link that does not name them.
 */

import { flushSync, mount, unmount } from 'svelte';
import { get } from 'svelte/store';
import { afterEach, describe, expect, it, vi } from 'vitest';
import EmbedRoot from '#lib/components/embed/EmbedRoot.svelte';
import PasteFlow from '#lib/components/PasteFlow.svelte';
import { recipient, spouse } from '#lib/context.ts';

vi.mock('posthog-js', () => ({ default: { capture: vi.fn() } }));

const PIA_COUPLE = '#pia1=2500&dob1=1964-06-15&pia2=600&dob2=1964-07-10';
const EARNINGS_COUPLE =
  '#earnings1=2020:80000,2021:85000&dob1=1964-06-15' +
  '&earnings2=2020:40000,2021:42000&dob2=1964-07-10';

describe('names of people loaded from a link', () => {
  let cleanup: (() => void) | null = null;

  afterEach(() => {
    cleanup?.();
    cleanup = null;
    recipient.set(null);
    spouse.set(null);
    window.location.hash = '';
  });

  function names(): [string | undefined, string | undefined] {
    return [get(recipient)?.name, get(spouse)?.name];
  }

  function load(page: 'calculator' | 'embed', hash: string): void {
    window.location.hash = hash;
    const target = document.createElement('div');
    document.body.appendChild(target);
    const component =
      page === 'calculator'
        ? mount(PasteFlow, { target })
        : mount(EmbedRoot, {
            target,
            props: { widget: 'test', requires: 'couple-pia-and-dob' },
          });
    cleanup = () => {
      unmount(component);
      target.remove();
    };
    flushSync();
  }

  it.each([
    ['calculator', 'PIAs', PIA_COUPLE],
    ['calculator', 'earnings', EARNINGS_COUPLE],
    ['embed', 'PIAs', PIA_COUPLE],
    ['embed', 'PIAs and earnings', `${PIA_COUPLE}&earnings2=2020:40000`],
  ] as const)('%s with %s calls them Self and Spouse', (page, _data, hash) => {
    load(page, hash);
    expect(names()).toEqual(['Self', 'Spouse']);
  });

  it.each(['calculator', 'embed'] as const)(
    '%s keeps names given in the link',
    (page) => {
      load(page, `${PIA_COUPLE}&name1=Alex&name2=Chris`);
      expect(names()).toEqual(['Alex', 'Chris']);
    }
  );
});
