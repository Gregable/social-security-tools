/**
 * Loads the Svelte components that belong to a third-party integration.
 *
 * For each page, SvelteKit links the stylesheets of what the page's modules
 * import, one level of `import()` included, when the server build reaches
 * them too. Whether it does is up to the bundler, so where this module is
 * imported decides which pages link every integration's stylesheets:
 *
 * - It is kept out of `config.ts`, which every page loads through the root
 *   layout. With the loaders there, a Vite 8 build linked the stylesheets
 *   from nearly every page.
 * - The home page imports it inside `onMount`. With a static import, Vite 8
 *   put it in a server chunk the home page loads, though the page's server
 *   code never calls it, and the home page linked them all.
 *
 * Import it statically only from the pages in INTEGRATION_CSS_PAGES in
 * scripts/check-integration-stylesheets.js, which fails `npm run build` when
 * any other page links integration stylesheets.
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
