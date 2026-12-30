/**
 * The current 20-year Treasury real (TIPS) yield, as JSON.
 *
 * Browsers cannot read it themselves: neither Treasury nor FRED sends the
 * CORS headers that would allow it. Takes no input and sends nothing about
 * the visitor to either source.
 */

/** Matches `TreasuryRateResponse` in src/lib/strategy/data/treasury-yields.ts. */
interface TreasuryRate {
  /** The day the rate is for, YYYY-MM-DD. */
  date: string;
  /** In percent: 3.14 means 3.14%. */
  ratePercent: number;
}

interface Source {
  name: string;
  url: string;
  dateColumn: string;
  rateColumn: string;
  /** Converts the source's date to YYYY-MM-DD. */
  toIsoDate: (date: string) => string;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const CACHE_SECONDS = 4 * 60 * 60;
const SOURCE_TIMEOUT_MS = 5000;

/** Rates come out every business day; long weekends and FRED's lag add a few. */
const MAX_AGE_DAYS = 10;

/**
 * A rate has to be above the first and at most the second, or the source is
 * treated as broken. 0 is what a placeholder looks like. The yield was below
 * 0% for part of 2020-2022, but the optimizer does not accept a negative rate.
 */
const ABOVE_PERCENT = 0;
const MAX_PERCENT = 10;

function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function treasurySource(month: Date): Source {
  const yyyymm = isoDate(month).slice(0, 7).replace('-', '');
  return {
    name: `Treasury ${yyyymm}`,
    url:
      'https://home.treasury.gov/resource-center/data-chart-center/interest-rates' +
      `/daily-treasury-rates.csv/all/${yyyymm}` +
      `?type=daily_treasury_real_yield_curve&field_tdr_date_value_month=${yyyymm}&_format=csv`,
    dateColumn: 'Date',
    rateColumn: '20 YR',
    toIsoDate: (date) => {
      const [month, day, year] = date.split('/');
      return `${year}-${month}-${day}`;
    },
  };
}

function fredSource(now: Date): Source {
  const start = isoDate(new Date(now.getTime() - 2 * MAX_AGE_DAYS * DAY_MS));
  return {
    name: 'FRED',
    url: `https://fred.stlouisfed.org/graph/fredgraph.csv?id=DFII20&cosd=${start}`,
    dateColumn: 'observation_date',
    rateColumn: 'DFII20',
    toIsoDate: (date) => date,
  };
}

/**
 * In the order they are tried. This month has no Treasury file until its
 * first business day is over. FRED comes before last month's file, because
 * later in the month FRED's rate is the newer of the two.
 */
function sources(now: Date): Source[] {
  const lastMonth = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1)
  );
  return [
    treasurySource(now),
    fredSource(now),
    treasurySource(lastMonth),
  ];
}

/**
 * The newest rate in a source's CSV. Both files hold only dates and numbers,
 * with quotes around some column names and no commas inside a field. Throws on
 * anything else, so that a changed format is never misread.
 */
function newestRate(csv: string, source: Source): TreasuryRate {
  const [header, ...rows] = csv
    .trim()
    .split('\n')
    .map((line) => line.split(',').map((cell) => cell.trim()));
  const columns = header.map((name) => name.replaceAll('"', ''));
  const dateIndex = columns.indexOf(source.dateColumn);
  const rateIndex = columns.indexOf(source.rateColumn);
  if (dateIndex < 0 || rateIndex < 0) throw new Error('missing a column');

  let newest: TreasuryRate | null = null;
  for (const row of rows) {
    if (row.length !== columns.length) throw new Error('malformed row');
    // FRED lists holidays without a rate.
    if (row[rateIndex] === '') continue;
    const date = source.toIsoDate(row[dateIndex]);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('malformed date');
    if (!/^-?\d+(\.\d+)?$/.test(row[rateIndex])) {
      throw new Error('malformed rate');
    }
    if (newest === null || date > newest.date) {
      newest = { date, ratePercent: Number(row[rateIndex]) };
    }
  }
  if (newest === null) throw new Error('no rates');
  return newest;
}

async function fetchRate(source: Source, now: Date): Promise<TreasuryRate> {
  const response = await fetch(source.url, {
    signal: AbortSignal.timeout(SOURCE_TIMEOUT_MS),
    // Lets Cloudflare answer from its cache instead of asking the source, but
    // never with an error the source has since recovered from.
    cf: {
      cacheEverything: true,
      cacheTtlByStatus: { '200-299': CACHE_SECONDS, '300-599': -1 },
    },
  } as RequestInit);
  if (!response.ok) throw new Error(`status ${response.status}`);

  const newest = newestRate(await response.text(), source);
  const ageDays = (now.getTime() - Date.parse(newest.date)) / DAY_MS;
  // Written so that a date that does not exist (NaN) is refused too.
  if (!(ageDays >= -1 && ageDays <= MAX_AGE_DAYS)) {
    throw new Error(`newest rate is for ${newest.date}`);
  }
  if (newest.ratePercent <= ABOVE_PERCENT || newest.ratePercent > MAX_PERCENT) {
    throw new Error(`implausible rate ${newest.ratePercent}`);
  }
  return newest;
}

export const onRequestGet = async (): Promise<Response> => {
  const now = new Date();
  for (const source of sources(now)) {
    try {
      return Response.json(await fetchRate(source, now), {
        headers: { 'Cache-Control': `public, max-age=${CACHE_SECONDS}` },
      });
    } catch (error) {
      console.error(`Treasury rate: ${source.name} failed`, String(error));
    }
  }
  return Response.json(
    { error: 'No source has a current rate' },
    { status: 502, headers: { 'Cache-Control': 'no-store' } }
  );
};
