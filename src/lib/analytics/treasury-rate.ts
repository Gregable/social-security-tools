/**
 * Reported when the current Treasury rate cannot be loaded, at most once per
 * session, so that an outage is noticed. PostHog adds the page.
 *
 * Privacy: carries the response status and nothing else. Do not add anything
 * the visitor entered.
 */
export const TREASURY_RATE_UNAVAILABLE = 'Treasury Rate: Unavailable';

export interface TreasuryRateUnavailableProperties {
  /** The HTTP status, or null when there was no response at all. */
  readonly status: number | null;
}
