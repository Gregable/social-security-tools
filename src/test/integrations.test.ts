/**
 * Tests for the third-party integration configuration and context.
 */

import { get } from 'svelte/store';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  loadIntroBanner,
  loadReportEnd,
} from '#lib/integrations/component-loaders.ts';
import { getIntegration, INTEGRATIONS } from '#lib/integrations/config.ts';
import {
  activeIntegration,
  clearIntegration,
  initializeIntegration,
  parseIntegrationFromHash,
} from '#lib/integrations/context.ts';
import { loadRcpHandoff } from '#lib/integrations/retirement-chartplotter-handoff.ts';

describe('Integration Configuration', () => {
  it('should have Open Social Security registered', async () => {
    expect(INTEGRATIONS['opensocialsecurity.com']).toBeDefined();
    expect(INTEGRATIONS['opensocialsecurity.com'].id).toBe(
      'opensocialsecurity.com'
    );
    expect(INTEGRATIONS['opensocialsecurity.com'].displayName).toBe(
      'Open Social Security'
    );
    expect(INTEGRATIONS['opensocialsecurity.com'].getFavicon).toBeDefined();
    expect(typeof INTEGRATIONS['opensocialsecurity.com'].getFavicon).toBe(
      'function'
    );
    // Test that getFavicon returns a string
    const faviconUrl =
      await INTEGRATIONS['opensocialsecurity.com'].getFavicon();
    expect(faviconUrl).toBeDefined();
    expect(typeof faviconUrl).toBe('string');
  });

  it('should have cFIREsim registered', async () => {
    expect(INTEGRATIONS['cfiresim.com']).toBeDefined();
    expect(INTEGRATIONS['cfiresim.com'].id).toBe('cfiresim.com');
    expect(INTEGRATIONS['cfiresim.com'].displayName).toBe('cFIREsim');
    const faviconUrl = await INTEGRATIONS['cfiresim.com'].getFavicon();
    expect(faviconUrl).toBeDefined();
    expect(typeof faviconUrl).toBe('string');
  });

  it('should have TPAW Planner registered', async () => {
    const tpaw = INTEGRATIONS['tpawplanner.com'];
    expect(tpaw).toBeDefined();
    expect(tpaw.id).toBe('tpawplanner.com');
    expect(tpaw.displayName).toBe('TPAW Planner');
    expect(tpaw.reportEndLabel).toBe('TPAW Planner');
    expect(tpaw.maxHouseholdMembers).toBeUndefined();
    expect(typeof (await tpaw.getFavicon())).toBe('string');
  });

  it('should have Retirement Scenario Explorer registered', async () => {
    const rs = INTEGRATIONS['retirementscenario.com'];
    expect(rs).toBeDefined();
    expect(rs.id).toBe('retirementscenario.com');
    expect(rs.displayName).toBe('Retirement Scenario Explorer');
    expect(rs.reportEndLabel).toBe('Retirement Scenario');
    expect(rs.maxHouseholdMembers).toBeUndefined();
    expect(typeof (await rs.getFavicon())).toBe('string');
  });

  it('should have Retirement Chartplotter registered', async () => {
    const rcp = INTEGRATIONS['retirementchartplotter.com'];
    expect(rcp).toBeDefined();
    expect(rcp.id).toBe('retirementchartplotter.com');
    expect(rcp.displayName).toBe('Retirement Chartplotter');
    expect(rcp.reportEndLabel).toBe('Retirement Chartplotter');
    expect(rcp.maxHouseholdMembers).toBeUndefined();
    expect(typeof (await rcp.getFavicon())).toBe('string');
  });

  it('should have Retirement Figures registered', async () => {
    const rf = INTEGRATIONS['retirementfigures.com'];
    expect(rf).toBeDefined();
    expect(rf.id).toBe('retirementfigures.com');
    expect(rf.displayName).toBe('Retirement Figures');
    expect(rf.reportEndLabel).toBe('Retirement Figures');
    expect(rf.maxHouseholdMembers).toBeUndefined();
    expect(typeof (await rf.getFavicon())).toBe('string');
  });

  it('should have BridgeToFI registered', async () => {
    const btf = INTEGRATIONS['bridgetofi.com'];
    expect(btf).toBeDefined();
    expect(btf.id).toBe('bridgetofi.com');
    expect(btf.displayName).toBe('BridgeToFI');
    expect(btf.reportEndLabel).toBe('BridgeToFI');
    expect(btf.maxHouseholdMembers).toBeUndefined();
    expect(typeof (await btf.getFavicon())).toBe('string');
  });

  it('should have Owl Retirement Planner registered', async () => {
    expect(INTEGRATIONS['owlplanner.streamlit.app']).toBeDefined();
    expect(INTEGRATIONS['owlplanner.streamlit.app'].id).toBe(
      'owlplanner.streamlit.app'
    );
    expect(INTEGRATIONS['owlplanner.streamlit.app'].displayName).toBe(
      'Owl Retirement Planner'
    );
    expect(INTEGRATIONS['owlplanner.streamlit.app'].reportEndLabel).toBe(
      'Owl Retirement Planner'
    );
    expect(INTEGRATIONS['owlplanner.streamlit.app'].maxHouseholdMembers).toBe(
      1
    );
    const faviconUrl =
      await INTEGRATIONS['owlplanner.streamlit.app'].getFavicon();
    expect(faviconUrl).toBeDefined();
    expect(typeof faviconUrl).toBe('string');
  });

  it('should have FIREProof registered', async () => {
    expect(INTEGRATIONS['fireproofme.com']).toBeDefined();
    expect(INTEGRATIONS['fireproofme.com'].id).toBe('fireproofme.com');
    expect(INTEGRATIONS['fireproofme.com'].displayName).toBe('FIREProof');
    expect(INTEGRATIONS['fireproofme.com'].reportEndLabel).toBe('FIREProof');
    const faviconUrl = await INTEGRATIONS['fireproofme.com'].getFavicon();
    expect(faviconUrl).toBeDefined();
    expect(typeof faviconUrl).toBe('string');
  });

  it('should return integration config for valid ID', () => {
    const config = getIntegration('opensocialsecurity.com');
    expect(config).not.toBeNull();
    expect(config?.id).toBe('opensocialsecurity.com');
  });

  it('should return null for invalid integration ID', () => {
    const config = getIntegration('invalid-site.com');
    expect(config).toBeNull();
  });

  it('should return null for empty integration ID', () => {
    const config = getIntegration('');
    expect(config).toBeNull();
  });
});

describe('Integration Context', () => {
  let originalWindow: typeof globalThis.window;
  let mockSessionStorage: { [key: string]: string };

  beforeEach(() => {
    // Save original window if it exists
    if (typeof window !== 'undefined') {
      originalWindow = window;
    }

    // Reset mock sessionStorage
    mockSessionStorage = {};

    // Set up mock window with sessionStorage before clearing
    (globalThis as any).window = {
      location: { hash: '' },
      sessionStorage: {
        getItem: (key: string) => mockSessionStorage[key] || null,
        setItem: (key: string, value: string) => {
          mockSessionStorage[key] = value;
        },
        removeItem: (key: string) => {
          delete mockSessionStorage[key];
        },
      },
    };

    // Reset the store after mock is set up
    clearIntegration();
  });

  afterEach(() => {
    // Restore original window if it was saved
    if (originalWindow) {
      (globalThis as any).window = originalWindow;
    }
  });

  // Mock window.location.hash and sessionStorage
  const mockWindow = (hash: string) => {
    (globalThis as any).window = {
      location: { hash },
      sessionStorage: {
        getItem: (key: string) => mockSessionStorage[key] || null,
        setItem: (key: string, value: string) => {
          mockSessionStorage[key] = value;
        },
        removeItem: (key: string) => {
          delete mockSessionStorage[key];
        },
      },
    };
  };

  it('should parse valid integration from hash', () => {
    mockWindow('#integration=opensocialsecurity.com');
    const config = parseIntegrationFromHash();
    expect(config).not.toBeNull();
    expect(config?.id).toBe('opensocialsecurity.com');
  });

  it('should parse integration with other parameters', () => {
    mockWindow('#integration=opensocialsecurity.com&other=value');
    const config = parseIntegrationFromHash();
    expect(config).not.toBeNull();
    expect(config?.id).toBe('opensocialsecurity.com');
  });

  it('should return null for invalid integration ID', () => {
    const consoleWarnSpy = vi
      .spyOn(console, 'warn')
      .mockImplementation(() => {});
    mockWindow('#integration=unknown-site.com');
    const config = parseIntegrationFromHash();
    expect(config).toBeNull();
    expect(consoleWarnSpy).toHaveBeenCalledWith(
      expect.stringContaining('Unknown integration ID in URL')
    );
    consoleWarnSpy.mockRestore();
  });

  it('should return null when no integration parameter', () => {
    mockWindow('#results');
    const config = parseIntegrationFromHash();
    expect(config).toBeNull();
  });

  it('should return null when no hash', () => {
    mockWindow('');
    const config = parseIntegrationFromHash();
    expect(config).toBeNull();
  });

  it('should initialize integration store from URL', () => {
    mockWindow('#integration=opensocialsecurity.com');
    initializeIntegration();
    const storeValue = get(activeIntegration);
    expect(storeValue).not.toBeNull();
    expect(storeValue?.id).toBe('opensocialsecurity.com');
  });

  it('should clear active integration', () => {
    mockWindow('#integration=opensocialsecurity.com');
    initializeIntegration();
    expect(get(activeIntegration)).not.toBeNull();

    clearIntegration();
    expect(get(activeIntegration)).toBeNull();
  });

  it('should persist integration to sessionStorage', () => {
    mockWindow('#integration=opensocialsecurity.com');
    initializeIntegration();
    expect(mockSessionStorage.activeIntegrationId).toBe(
      'opensocialsecurity.com'
    );
  });

  it('should restore integration from sessionStorage', () => {
    // Set up sessionStorage with an integration
    mockWindow('');
    mockSessionStorage.activeIntegrationId = 'opensocialsecurity.com';

    // Initialize without URL hash - should load from sessionStorage
    initializeIntegration();
    const storeValue = get(activeIntegration);
    expect(storeValue).not.toBeNull();
    expect(storeValue?.id).toBe('opensocialsecurity.com');
  });

  describe('Retirement Chartplotter hand-off', () => {
    const RCP_ORIGIN = 'https://www.retirementchartplotter.com';
    const handoffHash = (integration: string, requestId: string) =>
      `#${new URLSearchParams({
        integration,
        returnOrigin: RCP_ORIGIN,
        requestId,
        expiresAt: '2026-12-04T22:00:00Z',
      })}`;
    const stored = () =>
      loadRcpHandoff({
        getItem: (key: string) => mockSessionStorage[key] ?? null,
        setItem: () => {},
      });

    it('stores the hand-off from the hash', () => {
      mockWindow(handoffHash('retirementchartplotter.com', 'r1'));
      initializeIntegration();
      expect(stored()).toEqual({
        returnOrigin: RCP_ORIGIN,
        requestId: 'r1',
        expiresAt: '2026-12-04T22:00:00Z',
      });
    });

    it('keeps the stored hand-off when a later hash has none or a bad one', () => {
      mockWindow(handoffHash('retirementchartplotter.com', 'r1'));
      initializeIntegration();
      mockWindow('#integration=retirementchartplotter.com');
      initializeIntegration();
      mockWindow(
        '#integration=retirementchartplotter.com&returnOrigin=https%3A%2F%2Fevil.example&requestId=r2&expiresAt=1'
      );
      initializeIntegration();
      mockWindow('');
      initializeIntegration();
      expect(stored()?.requestId).toBe('r1');
    });

    it('replaces the stored hand-off with a newer one', () => {
      mockWindow(handoffHash('retirementchartplotter.com', 'r1'));
      initializeIntegration();
      mockWindow(handoffHash('retirementchartplotter.com', 'r2'));
      initializeIntegration();
      expect(stored()?.requestId).toBe('r2');
    });

    it('ignores hand-off values for another integration', () => {
      mockWindow(handoffHash('opensocialsecurity.com', 'r1'));
      initializeIntegration();
      expect(stored()).toBeNull();
    });

    it('rejects an unencoded + in the expiry, which reads as a space', () => {
      mockWindow(
        `#integration=retirementchartplotter.com&returnOrigin=${encodeURIComponent(RCP_ORIGIN)}&requestId=r1&expiresAt=2026-12-04T22:00:00+00:00`
      );
      initializeIntegration();
      expect(stored()).toBeNull();
    });
  });

  it('should prioritize URL hash over sessionStorage', () => {
    mockWindow('#integration=opensocialsecurity.com');
    // Put a different value in sessionStorage
    mockSessionStorage.activeIntegrationId = 'other-site.com';

    initializeIntegration();
    const storeValue = get(activeIntegration);
    expect(storeValue?.id).toBe('opensocialsecurity.com');
  });

  it('should migrate ?ref=projectionlab to integration hash', () => {
    const replaceState = vi.fn();
    // SvelteKit's own bookkeeping for this history entry. Without it, Back
    // onto the entry changes the URL but not the page.
    const state = { 'sveltekit:metadata': { index: 1 } };
    (globalThis as any).window = {
      location: {
        hash: '',
        search: '?ref=projectionlab',
        pathname: '/',
      },
      sessionStorage: {
        getItem: (key: string) => mockSessionStorage[key] || null,
        setItem: (key: string, value: string) => {
          mockSessionStorage[key] = value;
        },
        removeItem: (key: string) => {
          delete mockSessionStorage[key];
        },
      },
      history: { replaceState, state },
    };

    initializeIntegration();

    const storeValue = get(activeIntegration);
    expect(storeValue?.id).toBe('projectionlab.com');
    expect(replaceState).toHaveBeenCalledWith(
      state,
      '',
      '/#integration=projectionlab.com'
    );
  });

  it('should ignore unknown ?ref= aliases', () => {
    const consoleWarnSpy = vi
      .spyOn(console, 'warn')
      .mockImplementation(() => {});
    const replaceState = vi.fn();
    (globalThis as any).window = {
      location: {
        hash: '',
        search: '?ref=somethingelse',
        pathname: '/',
      },
      sessionStorage: {
        getItem: (key: string) => mockSessionStorage[key] || null,
        setItem: (key: string, value: string) => {
          mockSessionStorage[key] = value;
        },
        removeItem: (key: string) => {
          delete mockSessionStorage[key];
        },
      },
      history: { replaceState },
    };

    initializeIntegration();
    expect(get(activeIntegration)).toBeNull();
    expect(replaceState).not.toHaveBeenCalled();
    expect(consoleWarnSpy).toHaveBeenCalledWith(
      expect.stringContaining('Unknown ?ref= alias')
    );
    consoleWarnSpy.mockRestore();
  });

  it('should let an explicit hash integration win over ?ref=', () => {
    const replaceState = vi.fn();
    (globalThis as any).window = {
      location: {
        hash: '#integration=opensocialsecurity.com',
        search: '?ref=projectionlab',
        pathname: '/',
      },
      sessionStorage: {
        getItem: (key: string) => mockSessionStorage[key] || null,
        setItem: (key: string, value: string) => {
          mockSessionStorage[key] = value;
        },
        removeItem: (key: string) => {
          delete mockSessionStorage[key];
        },
      },
      history: { replaceState },
    };

    initializeIntegration();
    // Hash-based parser runs first, so the resolved integration is the
    // explicit hash value; the ?ref= migration is short-circuited and
    // does not rewrite the URL.
    expect(get(activeIntegration)?.id).toBe('opensocialsecurity.com');
    expect(replaceState).not.toHaveBeenCalled();
  });

  it('should match ?ref= aliases case-insensitively', () => {
    const replaceState = vi.fn();
    (globalThis as any).window = {
      location: {
        hash: '',
        search: '?ref=ProjectionLab',
        pathname: '/',
      },
      sessionStorage: {
        getItem: (key: string) => mockSessionStorage[key] || null,
        setItem: (key: string, value: string) => {
          mockSessionStorage[key] = value;
        },
        removeItem: (key: string) => {
          delete mockSessionStorage[key];
        },
      },
      history: { replaceState },
    };

    initializeIntegration();
    expect(get(activeIntegration)?.id).toBe('projectionlab.com');
  });

  it('should clear sessionStorage when clearing integration', () => {
    mockWindow('#integration=opensocialsecurity.com');
    initializeIntegration();
    expect(mockSessionStorage.activeIntegrationId).toBe(
      'opensocialsecurity.com'
    );

    clearIntegration();
    expect(mockSessionStorage.activeIntegrationId).toBeUndefined();
  });
});

describe('Combined URL Parameters', () => {
  let mockSessionStorage: { [key: string]: string };

  beforeEach(() => {
    mockSessionStorage = {};
    (globalThis as any).window = {
      location: { hash: '' },
      sessionStorage: {
        getItem: (key: string) => mockSessionStorage[key] || null,
        setItem: (key: string, value: string) => {
          mockSessionStorage[key] = value;
        },
        removeItem: (key: string) => {
          delete mockSessionStorage[key];
        },
      },
    };
    clearIntegration();
  });

  it('should parse integration with recipient PIA/DOB parameters', () => {
    const mockWindow = (hash: string) => {
      (globalThis as any).window = {
        location: { hash },
        sessionStorage: {
          getItem: (key: string) => mockSessionStorage[key] || null,
          setItem: (key: string, value: string) => {
            mockSessionStorage[key] = value;
          },
          removeItem: (key: string) => {
            delete mockSessionStorage[key];
          },
        },
      };
    };

    mockWindow('#integration=opensocialsecurity.com&pia1=3000&dob1=1965-09-21');
    const config = parseIntegrationFromHash();
    expect(config?.id).toBe('opensocialsecurity.com');
  });

  it('should parse integration with recipient and spouse parameters', () => {
    const mockWindow = (hash: string) => {
      (globalThis as any).window = {
        location: { hash },
        sessionStorage: {
          getItem: (key: string) => mockSessionStorage[key] || null,
          setItem: (key: string, value: string) => {
            mockSessionStorage[key] = value;
          },
          removeItem: (key: string) => {
            delete mockSessionStorage[key];
          },
        },
      };
    };

    mockWindow(
      '#integration=linopt.com&pia1=3000&dob1=1965-09-21&pia2=2500&dob2=1962-03-10'
    );
    const config = parseIntegrationFromHash();
    expect(config?.id).toBe('linopt.com');
  });

  it('should parse integration regardless of parameter order', () => {
    const mockWindow = (hash: string) => {
      (globalThis as any).window = {
        location: { hash },
        sessionStorage: {
          getItem: (key: string) => mockSessionStorage[key] || null,
          setItem: (key: string, value: string) => {
            mockSessionStorage[key] = value;
          },
          removeItem: (key: string) => {
            delete mockSessionStorage[key];
          },
        },
      };
    };

    mockWindow(
      '#pia1=3000&dob1=1965-09-21&integration=firecalc.com&name1=Alex'
    );
    const config = parseIntegrationFromHash();
    expect(config?.id).toBe('firecalc.com');
  });
});

describe('Dynamic Component Loading', () => {
  it('should have component loader functions', () => {
    expect(loadIntroBanner).toBeDefined();
    expect(loadReportEnd).toBeDefined();
  });

  // The loaders return null instead of throwing, so a component directory
  // that doesn't match its registry key would silently drop the banner.
  it.each(Object.keys(INTEGRATIONS))(
    'loads the IntroBanner for %s',
    async (id) => {
      expect(await loadIntroBanner(id)).not.toBeNull();
    }
  );

  // An empty reportEndLabel means the integration has no report end section.
  it.each(Object.values(INTEGRATIONS).map((c) => [c.id, c.reportEndLabel]))(
    'loads a ReportEnd for %s only when it has a report end label',
    async (id, label) => {
      const component = await loadReportEnd(id);
      expect(component !== null).toBe(label !== '');
    }
  );
});
