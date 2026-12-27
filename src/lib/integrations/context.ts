/**
 * Integration context for managing active third-party integrations.
 *
 * This module provides a Svelte store that tracks which integration
 * (if any) is currently active based on URL parameters.
 */

import posthog from 'posthog-js';
import { writable } from 'svelte/store';
import { UrlParams } from '#lib/url-params.ts';
import { browser } from '$app/env';
import {
  getIntegration,
  getIntegrationByRefAlias,
  type IntegrationConfig,
} from './config';
import {
  parseRcpHandoff,
  saveRcpHandoff,
} from './retirement-chartplotter-handoff';

const SESSION_STORAGE_KEY = 'activeIntegrationId';

/**
 * Store for the currently active integration.
 * null if no integration is active.
 */
export const activeIntegration = writable<IntegrationConfig | null>(null);

/**
 * The integrations reported as activated. `initializeIntegration` runs several
 * times per page load, and each integration should count once.
 */
const reportedIntegrationIds = new Set<string>();

/**
 * Save integration ID to session storage.
 */
function saveIntegrationToSession(integrationId: string | null): void {
  if (typeof window === 'undefined') return;
  if (integrationId) {
    window.sessionStorage.setItem(SESSION_STORAGE_KEY, integrationId);
  } else {
    window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
  }
}

/**
 * Load integration ID from session storage.
 */
function loadIntegrationFromSession(): IntegrationConfig | null {
  if (typeof window === 'undefined') return null;
  const integrationId = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
  if (!integrationId) return null;
  return getIntegration(integrationId);
}

/**
 * Parse the URL hash to detect integration parameter.
 * Expected format: #integration=opensocialsecurity.com
 * or combined with other params: #integration=opensocialsecurity.com&other=value
 */
export function parseIntegrationFromHash(): IntegrationConfig | null {
  if (typeof window === 'undefined') return null;

  const urlParams = new UrlParams();
  const integrationId = urlParams.getIntegration();

  if (!integrationId) return null;

  // Validate against allowed integrations
  const config = getIntegration(integrationId);
  if (!config) {
    console.warn(
      `Unknown integration ID in URL: ${integrationId}. Only whitelisted integrations are supported.`
    );
    return null;
  }

  return config;
}

/**
 * The ID of the registered integration that `url` names, in its hash or by a
 * legacy `?ref=` alias, or null. Unlike `initializeIntegration` this changes
 * nothing, so it can run before the page is set up.
 *
 * The result goes to analytics, so it must never be text taken from the URL. A
 * link whose separators were encoded, `integration=x%26pia1=2000`, would
 * otherwise pass the visitor's data off as an integration.
 */
export function integrationIdInUrl(
  url: Pick<URL, 'hash' | 'search'>
): string | null {
  const id = new URLSearchParams(url.hash.slice(1)).get('integration');
  const ref = new URLSearchParams(url.search).get('ref');
  const config =
    (id && getIntegration(id)) || (ref && getIntegrationByRefAlias(ref));
  return config ? config.id : null;
}

/**
 * If the URL has a `?ref=<alias>` query param matching a registered
 * integration alias, rewrite the URL to the canonical
 * `#integration=<id>` form (preserving any other hash params) and strip
 * `ref` from the query. Returns the resolved integration if migrated.
 */
function migrateRefQueryParam(): IntegrationConfig | null {
  if (typeof window === 'undefined') return null;
  const search = new URLSearchParams(window.location.search);
  const ref = search.get('ref');
  if (!ref) return null;

  const config = getIntegrationByRefAlias(ref);
  if (!config) {
    console.warn(
      `Unknown ?ref= alias in URL: ${ref}. Only registered integration aliases are supported.`
    );
    return null;
  }

  const hashParams = new URLSearchParams(window.location.hash.slice(1));
  // Don't overwrite an explicit hash integration if one is already present.
  if (!hashParams.has('integration')) {
    hashParams.set('integration', config.id);
  }
  search.delete('ref');

  const newSearch = search.toString();
  const newHash = hashParams.toString();
  const newUrl =
    window.location.pathname +
    (newSearch ? `?${newSearch}` : '') +
    (newHash ? `#${newHash}` : '');

  // history.replaceState can throw SecurityError in sandboxed iframes or
  // some restricted contexts. The integration is still resolved in-memory,
  // so swallow the failure rather than aborting initialization.
  //
  // Keep the entry's state: SvelteKit records its position in the history
  // there, and without it, Back changes the URL but not the page.
  try {
    window.history.replaceState(window.history.state, '', newUrl);
  } catch (e) {
    console.warn('Failed to rewrite URL during ?ref= migration', e);
  }
  return config;
}

/**
 * Retirement Chartplotter opens ssa.tools with a return origin and request
 * ID in the hash, for sending the estimates back. Keep them for the session,
 * since the hash does not survive moving from the homepage to the calculator
 * or the paste flow. A hash without valid ones leaves any earlier hand-off in
 * place.
 */
function captureRcpHandoff(config: IntegrationConfig): void {
  if (typeof window === 'undefined') return;
  if (config.id !== 'retirementchartplotter.com') return;
  const handoff = parseRcpHandoff(window.location.hash);
  if (handoff !== null) saveRcpHandoff(handoff, window.sessionStorage);
}

/**
 * Initialize the integration context by parsing the URL or session storage.
 * Priority: URL hash > session storage
 * Should be called on page mount.
 */
export function initializeIntegration(): void {
  // First try URL hash (explicit parameter takes precedence), then a
  // legacy `?ref=` query alias (which also rewrites the URL to the
  // canonical hash form).
  let config = parseIntegrationFromHash() ?? migrateRefQueryParam();
  const fromUrl = config !== null;

  // If not in URL, try session storage
  if (!config) {
    config = loadIntegrationFromSession();
  }

  // Save to session storage if found
  if (config) {
    saveIntegrationToSession(config.id);
    captureRcpHandoff(config);

    // Track integration activation (only when first detected from URL)
    if (fromUrl && browser && !reportedIntegrationIds.has(config.id)) {
      reportedIntegrationIds.add(config.id);
      const urlParams = new UrlParams();
      const hasPreloadedData =
        urlParams.hasValidRecipientParams() ||
        urlParams.hasValidRecipientEarnings() ||
        urlParams.hasValidSpouseParams() ||
        urlParams.hasValidSpouseEarnings();

      posthog.capture('Integration: Activated', {
        integration_id: config.id,
        has_preloaded_data: hasPreloadedData,
      });
    }
  }

  activeIntegration.set(config);
}

/**
 * Clear the active integration from both store and session storage.
 */
export function clearIntegration(): void {
  activeIntegration.set(null);
  saveIntegrationToSession(null);
  reportedIntegrationIds.clear();
}
