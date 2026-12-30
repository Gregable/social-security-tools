import posthog from 'posthog-js';
import { claimOncePerSession } from '#lib/analytics/session-once.ts';
import {
  TREASURY_RATE_UNAVAILABLE,
  type TreasuryRateUnavailableProperties,
} from '#lib/analytics/treasury-rate.ts';

/** Answered by functions/api/treasury-rate.ts. */
export const TREASURY_RATE_URL = '/api/treasury-rate';

/** Longer than the function takes to give up on all of its sources. */
const TIMEOUT_MS = 20_000;

const REPORTED_KEY = 'treasuryRateUnavailableReported';

/**
 * Touches `window.sessionStorage` only when used. A browser that blocks storage
 * throws at that point, which `claimOncePerSession` handles.
 */
const sessionStore: Pick<Storage, 'getItem' | 'setItem'> = {
  getItem: (key) => window.sessionStorage.getItem(key),
  setItem: (key, value) => window.sessionStorage.setItem(key, value),
};

/**
 * Result of a 20-year Treasury real-yield lookup.
 */
export interface TreasuryYieldData {
  /** Annual rate as a decimal (0.025 = 2.5%); the 2.5% default on failure. */
  rate: number;
  /** True only when `rate` is the current Treasury rate. */
  success: boolean;
}

/** What the function answers with. */
interface TreasuryRateResponse {
  date: string;
  ratePercent: number;
}

/** Never throws. */
function reportUnavailable(status: number | null): void {
  try {
    if (!claimOncePerSession(sessionStore, REPORTED_KEY)) return;
    const properties: TreasuryRateUnavailableProperties = { status };
    posthog.capture(TREASURY_RATE_UNAVAILABLE, properties);
  } catch (error) {
    console.warn('Could not report the missing Treasury rate:', error);
  }
}

/**
 * Fetches the current 20-year inflation-adjusted Treasury yield. Never
 * throws: on any failure `success` is false and `rate` is the 2.5% default,
 * and callers must then not present it as the Treasury rate.
 */
export async function fetchRecommendedDiscountRate(): Promise<TreasuryYieldData> {
  let status: number | null = null;
  try {
    const response = await fetch(TREASURY_RATE_URL, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    status = response.status;
    if (!response.ok) throw new Error(`status ${status}`);
    const { ratePercent }: TreasuryRateResponse = await response.json();
    if (!Number.isFinite(ratePercent)) throw new Error('no rate in response');
    return { rate: ratePercent / 100, success: true };
  } catch (error) {
    console.warn('Could not load the Treasury rate, using the default:', error);
    reportUnavailable(status);
    return { rate: 0.025, success: false };
  }
}
