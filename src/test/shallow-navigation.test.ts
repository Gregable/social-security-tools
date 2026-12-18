import { describe, expect, it } from 'vitest';
import { isShallowGoto } from '#lib/shallow-navigation.ts';

describe('isShallowGoto', () => {
  it('is true for goto(url, { shallow: true })', () => {
    expect(isShallowGoto({ type: 'goto', shallow: true })).toBe(true);
  });

  it('is false for Back or Forward onto an entry made by a shallow goto', () => {
    // SvelteKit marks such a navigation shallow, but when it comes from
    // another page it loads this page again, which is a real page visit.
    expect(isShallowGoto({ type: 'popstate', shallow: true })).toBe(false);
  });

  it('is false for navigations that load a page', () => {
    expect(isShallowGoto({ type: 'goto', shallow: false })).toBe(false);
    expect(isShallowGoto({ type: 'link', shallow: false })).toBe(false);
    expect(isShallowGoto({ type: 'enter', shallow: false })).toBe(false);
    expect(isShallowGoto({ type: 'popstate', shallow: false })).toBe(false);
  });
});
