import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { onRequestGet } from '../../../functions/api/treasury-rate.ts';

/** Shaped like the real files: Treasury newest first, FRED oldest first. */
const TREASURY_CSV = `Date,"5 YR","7 YR","10 YR","20 YR","30 YR"
12/29/2026,2.73,2.80,2.89,3.14,3.29
12/28/2026,2.70,2.77,2.87,3.12,3.27
`;
const FRED_CSV = `observation_date,DFII20
2026-12-24,3.13
2026-12-25,
2026-12-28,3.11
`;

const notFound = () => new Response('<!doctype html>', { status: 404 });

describe('/api/treasury-rate', () => {
  const mockFetch =
    vi.fn<(url: string, init: RequestInit) => Promise<Response>>();

  /** Answers each source with what the function given for it returns. */
  function answer(answers: {
    treasury?: (url: string) => Response;
    fred?: () => Response;
  }): void {
    mockFetch.mockImplementation(async (url) =>
      new URL(url).hostname === 'home.treasury.gov'
        ? (answers.treasury ?? notFound)(url)
        : (answers.fred ?? notFound)()
    );
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: Date.UTC(2026, 11, 30, 12) });
    vi.stubGlobal('fetch', mockFetch);
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    mockFetch.mockReset();
  });

  it("answers with Treasury's newest rate, for browsers to cache", async () => {
    answer({ treasury: () => new Response(TREASURY_CSV) });
    const response = await onRequestGet();
    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('public, max-age=14400');
    expect(await response.json()).toEqual({
      date: '2026-12-29',
      ratePercent: 3.14,
    });
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it('uses last month while this month has no file, across a new year', async () => {
    vi.setSystemTime(Date.UTC(2027, 0, 2, 12));
    answer({
      treasury: (url) =>
        url.includes('/202612?') ? new Response(TREASURY_CSV) : notFound(),
    });
    expect(await (await onRequestGet()).json()).toEqual({
      date: '2026-12-29',
      ratePercent: 3.14,
    });
    expect(mockFetch.mock.calls[0][0]).toContain('/202701?');
  });

  it('skips holidays in the FRED file', async () => {
    answer({
      fred: () => new Response(FRED_CSV.replace('2026-12-28,3.11\n', '')),
    });
    expect(await (await onRequestGet()).json()).toEqual({
      date: '2026-12-24',
      ratePercent: 3.13,
    });
  });

  it.each([
    ['is an error page', () => new Response(TREASURY_CSV, { status: 503 })],
    ['is a page instead of a CSV', () => new Response('<!doctype html>')],
    ['is empty', () => new Response('')],
    [
      'has no rates',
      () => new Response(TREASURY_CSV.split('\n').slice(0, 1).join('\n')),
    ],
    [
      'lost its 20-year column',
      () => new Response(TREASURY_CSV.replace('20 YR', '25 YR')),
    ],
    [
      'has a row of another length',
      () => new Response(`${TREASURY_CSV}12/24/2026,2.70\n`),
    ],
    [
      'has words for a rate',
      () => new Response(TREASURY_CSV.replace('3.14', 'N/A')),
    ],
    [
      'has a blank rate',
      () => new Response(TREASURY_CSV.replace(/3\.1\d/g, ' ')),
    ],
    [
      'has 0 for a rate',
      () => new Response(TREASURY_CSV.replace('3.14', '0.00')),
    ],
    [
      'is for a day to come',
      () => new Response(TREASURY_CSV.replace('12/29/2026', '01/09/2027')),
    ],
    [
      'has another date format',
      () => new Response(TREASURY_CSV.replace('12/29/2026', '29 Dec 2026')),
    ],
    [
      'has an implausible rate',
      () => new Response(TREASURY_CSV.replace('3.14', '314')),
    ],
    [
      'has a negative rate',
      () => new Response(TREASURY_CSV.replace('3.14', '-0.4')),
    ],
    [
      'stopped weeks ago',
      () => new Response(TREASURY_CSV.replaceAll('12/2', '11/2')),
    ],
  ])('falls back to FRED when the Treasury file %s', async (_, treasury) => {
    answer({ treasury, fred: () => new Response(FRED_CSV) });
    expect(await (await onRequestGet()).json()).toEqual({
      date: '2026-12-28',
      ratePercent: 3.11,
    });
  });

  it('falls back to FRED when Treasury cannot be reached', async () => {
    mockFetch.mockImplementation(async (url) => {
      if (url.includes('treasury')) throw new TypeError('network');
      return new Response(FRED_CSV);
    });
    expect((await onRequestGet()).status).toBe(200);
  });

  it('falls back to FRED when Treasury does not answer in time', async () => {
    vi.spyOn(AbortSignal, 'timeout').mockReturnValueOnce(AbortSignal.abort());
    mockFetch.mockImplementation(async (url, init) => {
      if (!url.includes('treasury')) return new Response(FRED_CSV);
      init.signal?.throwIfAborted();
      return new Promise(() => {});
    });
    expect((await onRequestGet()).status).toBe(200);
  });

  it("prefers FRED's newer rate to last month's file", async () => {
    answer({
      treasury: (url) =>
        url.includes('/202611?')
          ? new Response(TREASURY_CSV.replaceAll(/12\/2\d/g, '11/30'))
          : new Response('', { status: 503 }),
      fred: () => new Response(FRED_CSV),
    });
    vi.setSystemTime(Date.UTC(2026, 11, 30, 12));
    expect(await (await onRequestGet()).json()).toMatchObject({
      date: '2026-12-28',
    });
  });

  it.each([
    [9, 200],
    [11, 502],
  ])(
    'answers %i days after the last rate with status %i',
    async (days, status) => {
      vi.setSystemTime(Date.UTC(2026, 11, 29 + days));
      answer({ treasury: () => new Response(TREASURY_CSV) });
      expect((await onRequestGet()).status).toBe(status);
    }
  );

  it('answers with an error nobody caches when every source fails', async () => {
    answer({});
    const response = await onRequestGet();
    expect(response.status).toBe(502);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    const treasury =
      'https://home.treasury.gov/resource-center/data-chart-center/interest-rates/daily-treasury-rates.csv/all';
    const query =
      'type=daily_treasury_real_yield_curve&field_tdr_date_value_month';
    expect(mockFetch.mock.calls.map(([url]) => url)).toEqual([
      `${treasury}/202612?${query}=202612&_format=csv`,
      'https://fred.stlouisfed.org/graph/fredgraph.csv?id=DFII20&cosd=2026-12-10',
      `${treasury}/202611?${query}=202611&_format=csv`,
    ]);
    // Cloudflare may keep a source's answers, but not its errors.
    expect(mockFetch.mock.calls[0][1]).toMatchObject({
      cf: { cacheTtlByStatus: { '200-299': 14400, '300-599': -1 } },
    });
  });
});
