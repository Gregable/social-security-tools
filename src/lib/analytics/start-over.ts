/**
 * Logic for leaving the calculator's report and returning to data entry: the
 * event it reports and the URL hash data entry should have. Kept free of
 * Svelte and DOM access so it can be unit-tested.
 *
 * Privacy: the event carries a demo flag and one of three fixed trigger
 * labels, and nothing else. Do not add names, birthdates, earnings, or
 * benefit amounts.
 */

/** Reported once each time a report is actually left for data entry. */
export const START_OVER_EVENT = 'Calculator: Start Over';

/**
 * What the user did to start over: the demo bar's button, the Calculator
 * pill in the header (at once for the demo, or after confirming for the
 * user's own data), or the browser's Back button.
 */
export type StartOverTrigger = 'bar' | 'nav' | 'back';

export interface StartOverProperties {
  /** Whether the report being left showed the sample couple. */
  is_demo: boolean;
  trigger: StartOverTrigger;
}

export function startOverProperties(
  isDemo: boolean,
  trigger: StartOverTrigger
): StartOverProperties {
  return { is_demo: isDemo, trigger };
}

/**
 * The URL hash for the data entry screen: the active integration, if any,
 * and nothing else. Person parameters (pia1, dob1, earnings1, ...) are left
 * out on purpose: they describe the report just left, and a reload would
 * load it again.
 *
 * Returns '' or a string starting with '#'.
 */
export function entryScreenHash(integrationId: string | null): string {
  if (integrationId === null) return '';
  return `#${new URLSearchParams({ integration: integrationId }).toString()}`;
}
