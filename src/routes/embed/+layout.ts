import posthog from 'posthog-js';
import { POSTHOG_CONFIG, POSTHOG_KEY } from '#lib/analytics/posthog-config.ts';
import { browser } from '$app/env';

export const prerender = true;

export const load = async () => {
  if (browser) {
    posthog.init(POSTHOG_KEY, {
      ...POSTHOG_CONFIG,
      capture_pageview: false,
      persistence: 'memory',
      opt_out_capturing_by_default: false,
    });
  }
  return;
};
