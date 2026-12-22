import posthog from 'posthog-js';
import { POSTHOG_CONFIG, POSTHOG_KEY } from '#lib/analytics/posthog-config.ts';
import { browser } from '$app/env';

export const prerender = true;

function isInternalTraffic(): boolean {
  const host = window.location.hostname;
  if (host === 'localhost' || host === '127.0.0.1' || host.endsWith('.local'))
    return true;
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('internal') === '1') {
      localStorage.setItem('ssa_internal_traffic', '1');
    }
    return localStorage.getItem('ssa_internal_traffic') === '1';
  } catch {
    return false;
  }
}

export const load = async () => {
  if (browser) {
    if (window.location.pathname.startsWith('/embed/')) {
      // Embed routes set up PostHog in src/routes/embed/+layout.ts, which
      // stores nothing in the browser inside third-party iframes.
      return;
    }
    posthog.init(POSTHOG_KEY, {
      ...POSTHOG_CONFIG,
      ui_host: 'https://app.posthog.com',
      opt_out_capturing_by_default: isInternalTraffic(),
    });
  }
  return;
};
