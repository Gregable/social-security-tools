import posthog from 'posthog-js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TREASURY_RATE_UNAVAILABLE } from '#lib/analytics/treasury-rate.ts';
import { fetchRecommendedDiscountRate } from '#lib/strategy/data/index.ts';
import { onRequestGet } from '../../../functions/api/treasury-rate.ts';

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
    expect(mockFetch.mock.calls[0][0]).toBe('/api/treasury-rate');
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

  it("understands the function's answer", async () => {
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const [year, month, day] = yesterday.toISOString().slice(0, 10).split('-');
    const csv = `Date,"20 YR"\n${month}/${day}/${year},3.14\n`;
    mockFetch.mockImplementation(async (url: string) =>
      url === '/api/treasury-rate' ? onRequestGet() : new Response(csv)
    );
    const { rate, success } = await fetchRecommendedDiscountRate();
    expect(success).toBe(true);
    expect(rate).toBeCloseTo(0.0314, 10);
  });

  it('gives up on a request that hangs', async () => {
    vi.spyOn(AbortSignal, 'timeout').mockReturnValue(AbortSignal.abort());
    mockFetch.mockImplementation(async (_, init: RequestInit) => {
      init.signal?.throwIfAborted();
      return new Promise(() => {});
    });
    expect(await fetchRecommendedDiscountRate()).toEqual(DEFAULT);
  });

  it('reports the outage when the browser blocks storage', async () => {
    vi.spyOn(window, 'sessionStorage', 'get').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });
    mockFetch.mockRejectedValue(new TypeError('network'));
    expect(await fetchRecommendedDiscountRate()).toEqual(DEFAULT);
    expect(posthog.capture).toHaveBeenCalledTimes(1);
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
