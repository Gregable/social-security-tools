import { get } from 'svelte/store';
import { afterEach, describe, expect, it } from 'vitest';
import { isDemo } from '#lib/context.ts';
import { getIntegration } from '#lib/integrations/config.ts';
import { activeIntegration } from '#lib/integrations/context.ts';
import { reportTopBar } from '#lib/report-top-bar.ts';

describe('reportTopBar', () => {
  afterEach(() => {
    isDemo.set(false);
    activeIntegration.set(null);
  });

  it('is false for an ordinary report', () => {
    expect(get(reportTopBar)).toBe(false);
  });

  it('is true for a demo report', () => {
    isDemo.set(true);
    expect(get(reportTopBar)).toBe(true);
  });

  it('is true when an integration is active', () => {
    activeIntegration.set(getIntegration('opensocialsecurity.com'));
    expect(get(reportTopBar)).toBe(true);
  });

  it('is true for a demo report under an integration', () => {
    isDemo.set(true);
    activeIntegration.set(getIntegration('opensocialsecurity.com'));
    expect(get(reportTopBar)).toBe(true);
  });
});
