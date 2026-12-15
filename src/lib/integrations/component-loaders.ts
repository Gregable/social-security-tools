/**
 * Loads the Svelte components that belong to a third-party integration.
 *
 * These loaders are kept out of `config.ts` on purpose. The root layout
 * reaches `config.ts` through `context.ts`, and SvelteKit links the styles of
 * every component that the modules behind a page can load. With the loaders
 * in `config.ts`, every integration's stylesheets can end up on every page of
 * the site. Import this module only from the pages that show integration
 * components.
 */

import type { ComponentType, SvelteComponent } from 'svelte';

/**
 * Dynamically import the IntroBanner component for a given integration.
 */
export async function loadIntroBanner(
  integrationId: string
): Promise<ComponentType<SvelteComponent> | null> {
  try {
    const module = await import(
      `../components/integrations/${integrationId}/IntroBanner.svelte`
    );
    return module.default;
  } catch (e) {
    console.error(
      `Failed to load IntroBanner for integration: ${integrationId}`,
      e
    );
    return null;
  }
}

/**
 * Dynamically import the ReportEnd component for a given integration.
 * Returns null if the component doesn't exist (some integrations may only have IntroBanner).
 */
export async function loadReportEnd(
  integrationId: string
): Promise<ComponentType<SvelteComponent> | null> {
  try {
    const module = await import(
      `../components/integrations/${integrationId}/ReportEnd.svelte`
    );
    return module.default;
  } catch (_e) {
    // Silently return null if the ReportEnd component doesn't exist
    // Some integrations may only have an IntroBanner component
    return null;
  }
}
