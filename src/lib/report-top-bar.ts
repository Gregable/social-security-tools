/**
 * Whether the calculator's report is laid out for a bar stuck to the top of
 * the window: true for sample data (the demo bar) and whenever an
 * integration is active (its strip).
 *
 * The earnings sliders, the section scroll margins and the sidebar's scroll
 * tracking all assume the bar is 50px tall and shift down by that much when
 * this is true, so they read this store instead of checking for a bar
 * themselves. DemoBar fixes its height at 50px. The integration strip's
 * height comes from its padding and content, so a change to it must keep it
 * at that height.
 */

import { derived, type Readable } from 'svelte/store';
import { isDemo } from '#lib/context.ts';
import { activeIntegration } from '#lib/integrations/context.ts';

export const reportTopBar: Readable<boolean> = derived(
  [isDemo, activeIntegration],
  ([$isDemo, $activeIntegration]) => $isDemo || $activeIntegration !== null
);
