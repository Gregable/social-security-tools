/**
 * Configuration for third-party site integrations.
 *
 * This module defines the registry of allowed third-party integrations
 * that can display custom content within the calculator.
 */

import type { ComponentType, SvelteComponent } from 'svelte';

/**
 * Configuration for a single integration.
 */
export interface IntegrationConfig {
  /** Unique identifier for the integration (matches URL parameter) */
  id: string;
  /** Display name of the integration */
  displayName: string;
  /** Label for the report end section in the sidebar */
  reportEndLabel: string;
  /** Maximum number of household members the integration supports */
  maxHouseholdMembers?: number;
  /**
   * Legacy `?ref=` query-string aliases that should be migrated to this
   * integration. Matched case-insensitively against the `ref` query param
   * when the page first loads.
   */
  refAliases?: string[];
  /** Function that returns the favicon URL (processed by Vite) */
  getFavicon: () => Promise<string>;
}

/**
 * Registry of all supported integrations.
 * Only integrations listed here will be activated via URL parameters.
 */
export const INTEGRATIONS: Record<string, IntegrationConfig> = {
  'opensocialsecurity.com': {
    id: 'opensocialsecurity.com',
    displayName: 'Open Social Security',
    reportEndLabel: 'Open Social Security',
    getFavicon: async () => {
      const module = await import(
        '../components/integrations/opensocialsecurity.com/favicon.ico'
      );
      return module.default;
    },
  },
  'linopt.com': {
    id: 'linopt.com',
    displayName: 'Linopt',
    reportEndLabel: 'Linopt',
    getFavicon: async () => {
      const module = await import(
        '../components/integrations/linopt.com/linopt-fig.png'
      );
      return module.default;
    },
  },
  'firecalc.com': {
    id: 'firecalc.com',
    displayName: 'FIRECalc',
    reportEndLabel: 'FIRECalc',
    getFavicon: async () => {
      const module = await import(
        '../components/integrations/firecalc.com/firecalc-icon.svg'
      );
      return module.default;
    },
  },
  'fireproofme.com': {
    id: 'fireproofme.com',
    displayName: 'FIREProof',
    reportEndLabel: 'FIREProof',
    getFavicon: async () => {
      const module = await import(
        '../components/integrations/fireproofme.com/favicon.ico'
      );
      return module.default;
    },
  },
  'ficalc.app': {
    id: 'ficalc.app',
    displayName: 'FI Calc',
    reportEndLabel: 'FI Calc',
    getFavicon: async () => {
      const module = await import(
        '../components/integrations/ficalc.app/favicon.ico'
      );
      return module.default;
    },
  },
  'cfiresim.com': {
    id: 'cfiresim.com',
    displayName: 'cFIREsim',
    reportEndLabel: 'cFIREsim',
    getFavicon: async () => {
      const module = await import(
        '../components/integrations/cfiresim.com/cfiresim-logo.svg'
      );
      return module.default;
    },
  },
  'finpodsai.com': {
    id: 'finpodsai.com',
    displayName: 'Fin Pods AI',
    reportEndLabel: '',
    getFavicon: async () => {
      const module = await import(
        '../components/integrations/finpodsai.com/favicon.ico'
      );
      return module.default;
    },
  },
  'owlplanner.streamlit.app': {
    id: 'owlplanner.streamlit.app',
    displayName: 'Owl Retirement Planner',
    reportEndLabel: 'Owl Retirement Planner',
    maxHouseholdMembers: 1,
    getFavicon: async () => {
      const module = await import(
        '../components/integrations/owlplanner.streamlit.app/owl.png'
      );
      return module.default;
    },
  },
  'projectionlab.com': {
    id: 'projectionlab.com',
    displayName: 'ProjectionLab',
    reportEndLabel: '',
    refAliases: ['projectionlab'],
    getFavicon: async () => {
      const module = await import(
        '../components/integrations/projectionlab.com/icon-logo.png'
      );
      return module.default;
    },
  },
  'tpawplanner.com': {
    id: 'tpawplanner.com',
    displayName: 'TPAW Planner',
    reportEndLabel: 'TPAW Planner',
    getFavicon: async () => {
      const module = await import(
        '../components/integrations/tpawplanner.com/favicon.ico'
      );
      return module.default;
    },
  },
  'retirementscenario.com': {
    id: 'retirementscenario.com',
    displayName: 'Retirement Scenario Explorer',
    reportEndLabel: 'Retirement Scenario',
    getFavicon: async () => {
      const module = await import(
        '../components/integrations/retirementscenario.com/favicon.svg'
      );
      return module.default;
    },
  },
  'retirementchartplotter.com': {
    id: 'retirementchartplotter.com',
    displayName: 'Retirement Chartplotter',
    reportEndLabel: 'Retirement Chartplotter',
    getFavicon: async () => {
      const module = await import(
        '../components/integrations/retirementchartplotter.com/favicon.svg'
      );
      return module.default;
    },
  },
  'retirementfigures.com': {
    id: 'retirementfigures.com',
    displayName: 'Retirement Figures',
    reportEndLabel: 'Retirement Figures',
    getFavicon: async () => {
      const module = await import(
        '../components/integrations/retirementfigures.com/favicon.png'
      );
      return module.default;
    },
  },
  'bridgetofi.com': {
    id: 'bridgetofi.com',
    displayName: 'BridgeToFI',
    reportEndLabel: 'BridgeToFI',
    getFavicon: async () => {
      const module = await import(
        '../components/integrations/bridgetofi.com/favicon.svg'
      );
      return module.default;
    },
  },
  'rachaelcampwealth.com': {
    id: 'rachaelcampwealth.com',
    displayName: 'Rachael Camp Wealth',
    reportEndLabel: '',
    getFavicon: async () => {
      const module = await import(
        '../components/integrations/rachaelcampwealth.com/rachel-camp.png'
      );
      return module.default;
    },
  },
};

/**
 * Get integration configuration by ID.
 * Returns null if the integration ID is not in the allowed list.
 */
export function getIntegration(id: string): IntegrationConfig | null {
  return INTEGRATIONS[id] ?? null;
}

/**
 * Look up an integration by a legacy `?ref=` query-string alias.
 * Match is case-insensitive. Returns null if no integration claims the alias.
 */
export function getIntegrationByRefAlias(
  ref: string
): IntegrationConfig | null {
  const needle = ref.toLowerCase();
  for (const config of Object.values(INTEGRATIONS)) {
    if (config.refAliases?.some((alias) => alias.toLowerCase() === needle)) {
      return config;
    }
  }
  return null;
}

/**
 * Dynamically import the IntroBanner component for a given integration.
 */
export async function loadIntroBanner(
  integrationId: string
): Promise<ComponentType<SvelteComponent> | null> {
  try {
    const module = await import(
      `$lib/components/integrations/${integrationId}/IntroBanner.svelte`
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
      `$lib/components/integrations/${integrationId}/ReportEnd.svelte`
    );
    return module.default;
  } catch (_e) {
    // Silently return null if the ReportEnd component doesn't exist
    // Some integrations may only have an IntroBanner component
    return null;
  }
}
