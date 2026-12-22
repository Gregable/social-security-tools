import type { CaptureResult, PostHog, PostHogConfig } from 'posthog-js';

export const POSTHOG_KEY = 'phc_hCY7L2NR1CymU5BYBsvZOQ7eblUWH1eOrKX8jQ3ZcUK';

/**
 * Cuts every string at its first "#", including the keys of objects.
 *
 * A page address can carry the visitor's data (pia1, dob1, name1, earnings1,
 * ...) after the "#". This applies to all strings rather than to the ones that
 * look like addresses, because PostHog also puts links inside longer strings.
 */
function cutAtHash(value: unknown): unknown {
  if (typeof value === 'string') return value.split('#')[0];
  if (Array.isArray(value)) return value.map(cutAtHash);
  if (typeof value !== 'object' || value === null || value instanceof Date)
    return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, entry]) => [
      cutAtHash(key),
      cutAtHash(entry),
    ])
  );
}

/** PostHog's own limit for an address it stores, to keep its cookie small. */
const MAX_ADDRESS_LENGTH = 1000;

/**
 * Cleans the page addresses PostHog stores in the browser: the first page this
 * visitor ever opened, the first page of the current session, and the page
 * that led to this one. PostHog sends the first of these with its feature flag
 * request, which before_send never sees. It leaves existing values alone, so
 * storing clean ones here also stops it from storing the full address later.
 */
function cleanStoredAddresses(posthog: PostHog): void {
  const referrer = document.referrer || '$direct';
  const firstPage = posthog.get_property('$initial_person_info') ?? {
    r: referrer.slice(0, MAX_ADDRESS_LENGTH),
    u: window.location.href.slice(0, MAX_ADDRESS_LENGTH),
  };
  const session = posthog.get_property('$client_session_props');
  posthog.register({
    $initial_person_info: cutAtHash(firstPage),
    ...(session && { $client_session_props: cutAtHash(session) }),
  });

  const sessionReferrer =
    posthog.sessionPersistence?.get_property('$referrer') ?? referrer;
  posthog.register_for_session({ $referrer: cutAtHash(sessionReferrer) });
}

/** Settings shared by the site and the pages embedded in other sites. */
export const POSTHOG_CONFIG: Partial<PostHogConfig> = {
  api_host: 'https://ssa.tools/api/v1',
  autocapture: false,
  disable_session_recording: true,
  mask_all_text: true,
  before_send: (event) => cutAtHash(event) as CaptureResult | null,
  // Runs before the first request, and again whenever a session starts. The
  // first call is explicit because onSessionId only calls back right away if
  // PostHog happens to have started a session by now.
  loaded: (posthog) => {
    cleanStoredAddresses(posthog);
    posthog.onSessionId(() => cleanStoredAddresses(posthog));
  },
};
