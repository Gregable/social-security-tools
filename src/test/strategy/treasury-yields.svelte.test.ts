import posthog from 'posthog-js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TREASURY_RATE_UNAVAILABLE } from '#lib/analytics/treasury-rate.ts';
import {
  fetchRecommendedDiscountRate,
  TREASURY_RATE_URL,
} from '#lib/strategy/data/index.ts';

vi.mock('posthog-js', () => ({ default: { capture: vi.fn() } }));

const DEFAULT = { rate: 0.025, success: false };

describe('fetchRecommendedDiscountRate', () => {
  const mockFetch = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('fetch', mockFetch);
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    window.sessionStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    mockFetch.mockReset();
    vi.mocked(posthog.capture).mockReset();
  });

  it("returns the site's own answer as a decimal", async () => {
    mockFetch.mockResolvedValue(
      Response.json({ date: '2026-12-29', ratePercent: 3.14 })
    );
    const { rate, success } = await fetchRecommendedDiscountRate();
    expect(success).toBe(true);
    expect(rate).toBeCloseTo(0.0314, 10);
    expect(mockFetch.mock.calls[0][0]).toBe(TREASURY_RATE_URL);
    expect(posthog.capture).not.toHaveBeenCalled();
  });

  it.each([
    ['every source failed', () => Response.json({}, { status: 502 }), 502],
    // What Pages answers once the daily limit on functions is reached.
    [
      'the function did not run',
      () => new Response('<!doctype html>', { status: 404 }),
      404,
    ],
    ['the answer is a page', () => new Response('<!doctype html>'), 200],
    ['the answer has no rate', () => Response.json({}), 200],
  ])('returns the default and reports it when %s', async (_, make, status) => {
    mockFetch.mockResolvedValue(make());
    expect(await fetchRecommendedDiscountRate()).toEqual(DEFAULT);
    expect(posthog.capture).toHaveBeenCalledExactlyOnceWith(
      TREASURY_RATE_UNAVAILABLE,
      { status }
    );
  });

  it('reports an outage once per session', async () => {
    mockFetch.mockRejectedValue(new TypeError('network'));
    await fetchRecommendedDiscountRate();
    expect(await fetchRecommendedDiscountRate()).toEqual(DEFAULT);
    expect(posthog.capture).toHaveBeenCalledExactlyOnceWith(
      TREASURY_RATE_UNAVAILABLE,
      { status: null }
    );
  });

  it('still returns the default when the report fails', async () => {
    mockFetch.mockRejectedValue(new TypeError('network'));
    vi.mocked(posthog.capture).mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(await fetchRecommendedDiscountRate()).toEqual(DEFAULT);
  });
});
