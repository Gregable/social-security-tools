/**
 * Loads the Svelte components that belong to a third-party integration.
 *
 * These loaders are kept out of `config.ts` on purpose. Every page loads the
 * root layout, which imports `config.ts` through `./context.ts`. For each
 * page, SvelteKit links the stylesheets of what the page's modules import,
 * one level of `import()` included, when the server build reaches them too.
 * Whether it does is up to the bundler. With the loaders in `config.ts`, a
 * Vite 8 build linked every integration's stylesheets from nearly every
 * page, where Vite 7 linked them only from the two pages that use them.
 *
 * Import this module only from pages that show integration components, and
 * list any new such page in PAGES_WITH_INTEGRATIONS in
 * scripts/check-integration-stylesheets.js, which fails `npm run build` when
 * any other page links their stylesheets.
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
