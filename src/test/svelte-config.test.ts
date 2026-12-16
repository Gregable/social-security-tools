/**
 * Guards build settings in svelte.config.js that no other check would notice
 * being loosened.
 */

import { describe, expect, it } from 'vitest';
import config from '../../svelte.config.js';

describe('svelte.config.js', () => {
  // With 'warn', a page that throws while it is prerendered is left out of
  // the build and the build still succeeds, so the site deploys without it.
  it('fails the build when a page cannot be prerendered', () => {
    expect(config.kit?.prerender?.handleHttpError).toBe('fail');
  });
});
