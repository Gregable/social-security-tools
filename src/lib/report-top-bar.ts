/**
 * Whether the calculator's report has a bar stuck to the top of the window:
 * the demo bar for sample data, or an integration's strip.
 *
 * Both bars are 50px tall. The earnings sliders, the section scroll margins
 * and the sidebar's scroll tracking all shift down by that much when this is
 * true, so they read this store instead of checking for a bar themselves.
 */

import { derived, type Readable } from 'svelte/store';
import { isDemo } from '$lib/context';
import { activeIntegration } from '$lib/integrations/context';

export const reportTopBar: Readable<boolean> = derived(
  [isDemo, activeIntegration],
  ([$isDemo, $activeIntegration]) => $isDemo || $activeIntegration !== null
);
