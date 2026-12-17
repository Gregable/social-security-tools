/**
 * Guards SvelteKit build settings in vite.config.js that no other check would
 * notice being loosened.
 */

import { describe, expect, it } from 'vitest';
import { kitConfig } from '../../vite.config.js';

describe('SvelteKit config', () => {
  // With 'warn', a page that throws while it is prerendered is left out of
  // the build and the build still succeeds, so the site deploys without it.
  it('fails the build when a page cannot be prerendered', () => {
    expect(kitConfig.prerender?.handleHttpError).toBe('fail');
  });
});
