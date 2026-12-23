import { EarningRecord } from './earning-record';
import { Money } from './money';

/**
 * Given a string which we know to be a number containing possibly a leading
 * dollar sign and internal commas, convert to an actual Money.
 */
export function dollarStringToMoney(dollarString: string): Money {
  // Similar idea here, for the year 1965, the SSA site will display
  // 'Medicare Began in 1966' if the data is unavailable. Record this as
  // a 0 sentinel.
  if (dollarString === 'MedicareBeganIn1966') return Money.from(0);
  if (dollarString === '') return Money.from(0);
  const numberString = dollarString.replace(/[$,]/g, '');
  if (!/^\d+(\.\d+)?$/.test(numberString)) {
    console.warn(`Unexpected earnings value: "${dollarString}"`);
    return Money.from(0);
  }
  const value = parseInt(numberString, 10);
  return Money.from(value);
}

type StatementToken =
  | { kind: 'newline' | 'dollarSign' | 'notYetRecorded' | 'word' }
  | { kind: 'yearRange'; firstYear: number; lastYear: number }
  | { kind: 'number'; text: string };

/**
 * Splits a paste into the tokens that readStatementRow() works on. Anything
 * that starts like an amount is a number, readable or not, so that its row is
 * kept and shows as $0, as in the other formats.
 */
function tokenizeStatement(text: string): StatementToken[] {
  const token =
    /(?<newline>\n)|(?<firstYear>\d{4}) ?\p{Pd} ?(?<lastYear>\d{4})(?!\S)|(?<number>\$?\d\S*)|(?<word>\S+)/gu;
  return Array.from(text.matchAll(token), ({ groups }): StatementToken => {
    if (groups.newline) return { kind: 'newline' };
    if (groups.number) return { kind: 'number', text: groups.number };
    if (groups.word === '$') return { kind: 'dollarSign' };
    if (groups.word === 'NotYetRecorded') return { kind: 'notYetRecorded' };
    if (isYearString(groups.firstYear) && isYearString(groups.lastYear)) {
      const firstYear = parseInt(groups.firstYear, 10);
      const lastYear = parseInt(groups.lastYear, 10);
      if (firstYear <= lastYear) {
        return { kind: 'yearRange', firstYear, lastYear };
      }
    }
    return { kind: 'word' };
  });
}

interface StatementRow {
  firstYear: number;
  lastYear: number;
  /** Total over all of the row's years, as is the Medicare amount. */
  taxedEarnings: Money;
  taxedMedicareEarnings: Money;
  incomplete: boolean;
  /** Whether its amount has a dollar sign or thousands separators. */
  hasMoneyFormat: boolean;
  /** Index of the first token after the row. */
  end: number;
}

/**
 * Returns the index of a row's next cell. Some PDF viewers copy one cell per
 * line, and may leave the dollar sign on a line of its own. A bare year on a
 * later line is not a cell but the start of the next row: SSA would write that
 * amount with a comma. There is then no next cell, and `start` is returned.
 */
function nextStatementCell(tokens: StatementToken[], start: number): number {
  let i = start;
  while (tokens[i]?.kind === 'newline' || tokens[i]?.kind === 'dollarSign') i++;
  const token = tokens[i];
  const isNextRow =
    i > start && token?.kind === 'number' && isYearString(token.text);
  return isNextRow ? start : i;
}

/**
 * Reads the statement row starting at a token, or returns null if there is
 * none:
 *
 *   row   = years cells
 *   years = "1971-1980" | "2001"
 *   cells = "Not yet recorded" | amount [amount]
 *
 * SSA prints "Not yet recorded" once for both columns. The second amount is
 * missing if the user's selection stopped before it.
 */
function readStatementRow(
  tokens: StatementToken[],
  start: number
): StatementRow | null {
  const years = tokens[start];
  let firstYear: number;
  let lastYear: number;
  if (years.kind === 'yearRange') {
    ({ firstYear, lastYear } = years);
  } else if (years.kind === 'number' && isYearString(years.text)) {
    firstYear = lastYear = parseInt(years.text, 10);
  } else {
    return null;
  }

  const taxedIndex = nextStatementCell(tokens, start + 1);
  const taxed = tokens[taxedIndex];
  if (taxed?.kind === 'notYetRecorded') {
    return {
      firstYear,
      lastYear,
      taxedEarnings: Money.zero(),
      taxedMedicareEarnings: Money.zero(),
      incomplete: true,
      hasMoneyFormat: false,
      end: taxedIndex + 1,
    };
  }
  if (taxed?.kind !== 'number') return null;

  const medicareIndex = nextStatementCell(tokens, taxedIndex + 1);
  const medicare = tokens[medicareIndex];
  const hasMedicare = medicare?.kind === 'number';
  return {
    firstYear,
    lastYear,
    taxedEarnings: dollarStringToMoney(taxed.text),
    taxedMedicareEarnings: hasMedicare
      ? dollarStringToMoney(medicare.text)
      : Money.zero(),
    incomplete: false,
    hasMoneyFormat: /^\$|^\d{1,3}(,\d{3})+(\.\d+)?$/.test(taxed.text),
    end: hasMedicare ? medicareIndex + 1 : taxedIndex + 1,
  };
}

/**
 * Returns one record per year of a statement row. A multi-year row only gives
 * totals, so they are spread evenly over its years.
 */
function statementRowToRecords(row: StatementRow): EarningRecord[] {
  const numYears = row.lastYear - row.firstYear + 1;
  return Array.from({ length: numYears }, (_, i) => {
    const record = new EarningRecord({
      year: row.firstYear + i,
      taxedEarnings: row.taxedEarnings.div(numYears),
      taxedMedicareEarnings: row.taxedMedicareEarnings.div(numYears),
    });
    record.incomplete = row.incomplete;
    return record;
  });
}

/**
 * Parses the table format used in PDF Social Security statements, recognized
 * by its multi-year rows. Returns no records if there is no such row. A year
 * range followed by a plain number does not count as one, because other text
 * has those too: a phone number, a street address.
 * See: https://github.com/Gregable/social-security-tools/issues/214
 */
function parseSsaPdfTable(text: string): Array<EarningRecord> {
  const tokens = tokenizeStatement(text);
  const rows: StatementRow[] = [];
  let i = 0;
  while (i < tokens.length) {
    const row = readStatementRow(tokens, i);
    if (row !== null) {
      rows.push(row);
      i = row.end;
    } else {
      // Not a row, so skip to the next line, or to a multi-year row that has
      // other text before it on this line.
      do i++;
      while (
        i < tokens.length &&
        tokens[i - 1].kind !== 'newline' &&
        tokens[i].kind !== 'yearRange'
      );
    }
  }
  const isStatement = rows.some(
    (row) => row.lastYear > row.firstYear && row.hasMoneyFormat
  );
  return isStatement ? rows.flatMap(statementRowToRecords) : [];
}

/**
 * Parses the table format used by the SSA.gov website.
 */
function parseSsaGovTable(lines: string[]): Array<EarningRecord> {
  const earningsRecords: Array<EarningRecord> = [];
  for (let i = 0; i < lines.length; ++i) {
    const line: string = lines[i];
    const columns: Array<string> = line.split(' ');
    // Safe to access columns[0] and columns[1]: parsePaste() pre-filters lines
    // to ensure they start with a valid year and have at least 2 columns.
    if (columns[1] === 'NotYetRecorded') {
      const record = new EarningRecord({
        year: parseInt(columns[0], 10),
        taxedEarnings: Money.from(0),
        taxedMedicareEarnings: Money.from(0),
      });
      record.incomplete = true;
      earningsRecords.push(record);
    } else {
      const record = new EarningRecord({
        year: parseInt(columns[0], 10),
        taxedEarnings: dollarStringToMoney(columns[1]),
        taxedMedicareEarnings:
          columns.length > 2 ? dollarStringToMoney(columns[2]) : Money.from(0),
      });
      earningsRecords.push(record);
    }
  }
  return earningsRecords;
}

/**
 * Parses a user formatted table of earnings records.
 */
function parseFormattedTable(lines: string[]): Array<EarningRecord> {
  const earningsRecords: Array<EarningRecord> = [];
  for (let i = 0; i < lines.length; ++i) {
    const line: string = lines[i];
    const columns: Array<string> = line.split(' ');
    // Safe to access columns[0] and columns[1]: parsePaste() pre-filters lines
    // to ensure they start with a valid year and have at least 2 columns.
    const record = new EarningRecord({
      year: parseInt(columns[0], 10),
      taxedEarnings: dollarStringToMoney(columns[1]),
      taxedMedicareEarnings: Money.from(0),
    });
    earningsRecords.push(record);
  }
  return earningsRecords;
}

/**
 * Parses a copy / paste from this site's table.
 */
function parseThisSiteTable(lines: string[]): Array<EarningRecord> {
  const earningsRecords: Array<EarningRecord> = [];
  for (let i = 0; i < lines.length; ++i) {
    const line: string = lines[i];
    const columns: Array<string> = line.split(' ');
    // This format requires at least 3 columns (year, age, earnings).
    // Skip malformed lines that don't match the expected format.
    if (columns.length < 3) continue;
    if (columns[1] === 'NotYetRecorded') {
      const record = new EarningRecord({
        year: parseInt(columns[0], 10),
        taxedEarnings: Money.from(0),
        taxedMedicareEarnings: Money.from(0),
      });
      record.incomplete = true;
      earningsRecords.push(record);
    } else {
      const record = new EarningRecord({
        year: parseInt(columns[0], 10),
        taxedEarnings: dollarStringToMoney(columns[2]),
        taxedMedicareEarnings: Money.from(0),
      });
      earningsRecords.push(record);
    }
  }
  return earningsRecords;
}

/**
 * Determine if a string might be a year value.
 */
function isYearString(maybeYearStr: string): boolean {
  // If not an int, it's not a year.
  const maybeYear: number = parseInt(maybeYearStr, 10);
  if (Number.isNaN(maybeYear)) return false;
  // parseInt will ignore trailing garbage, so "1A" will be parsed as "1".
  // We don't want this as it could lead us to extract lines that aren't
  // valid.
  if (maybeYear.toString().length !== maybeYearStr.length) return false;

  // According to http://goo.gl/2HEj1H, the oldest person alive may have been
  // born as long back as 1887. This is debated, but it works for our simple
  // validation purposes here.
  if (maybeYear < 1887) return false;

  const CURRENT_YEAR = new Date().getFullYear();
  // If the pasted data is from ssa.gov, it won't have records greater than
  // last year, because the data comes from tax returns, which isn't processed
  // until the following year. However, some users would like to manufacture
  // data to paste into the tool, so we accept any year up to 70y in the
  // future. See https://github.com/Gregable/social-security-tools/issues/130
  if (maybeYear > CURRENT_YEAR + 70) return false;

  return true;
}

/**
 * Splits a line made up only of rows of `width` tokens for consecutive years,
 * after any header words. Returns no rows for any other line.
 */
function splitConsecutiveYears(tokens: string[], width: number): string[][] {
  const start = tokens.findIndex(isYearString);
  if (start === -1) return [];
  const table = tokens.slice(start);
  const rows: string[][] = [];
  for (let i = 0; i < table.length; i += width) {
    rows.push(table.slice(i, i + width));
  }
  const years = rows.map((row) => Number(row[0]));
  const step = years[1] - years[0];
  const isTable =
    table.length % width === 0 &&
    Math.abs(step) === 1 &&
    years.every((year, i) => year === years[0] + i * step);
  return isTable ? rows : [];
}

/**
 * Splits a line at every year that is followed by something other than a
 * year. Tokens before the first such year are dropped.
 */
function splitAtYears(tokens: string[]): string[][] {
  const starts = tokens.flatMap((token, i) => {
    const next = tokens[i + 1];
    const startsRow =
      isYearString(token) && next !== undefined && !isYearString(next);
    return startsRow ? [i] : [];
  });
  return starts.map((start, i) => tokens.slice(start, starts[i + 1]));
}

/**
 * Some browsers (notably Firefox) copy the SSA earnings table without row
 * breaks, producing a single long line like:
 *   "Work YearTaxed ... Earnings2025 $176,100 $200,259 2024 $125,370 ..."
 * If the input line holds three or more years, in two or more rows, split it
 * into one line per row. Tokens before the first row are dropped (header
 * garbage). Lines that don't match this pattern are returned unchanged.
 *
 * In plain numbers an amount can look like a year ("1985 2000 2000"). SSA lists
 * every year, so a line that reads as equal rows for consecutive years is taken
 * that way first. Failing that, a year only starts a row if the next token is
 * not a year too.
 */
function splitRunOnYearLine(line: string): string[] {
  // Unglue a header word from a year, e.g. "Earnings2025" -> ["Earnings",
  // "2025"]. The anchored shape keeps this from firing on normal tokens.
  const gluedYear = /^([A-Za-z]+)(\d{4})$/;
  const tokens: string[] = [];
  for (const raw of line.trim().split(' ')) {
    const match = gluedYear.exec(raw);
    if (match && isYearString(match[2])) {
      tokens.push(match[1], match[2]);
    } else {
      tokens.push(raw);
    }
  }

  if (tokens.filter(isYearString).length < 3) return [line];
  const rows = [
    splitConsecutiveYears(tokens, 3),
    splitConsecutiveYears(tokens, 2),
    splitAtYears(tokens),
  ].find((candidate) => candidate.length >= 2);
  return rows ? rows.map((row) => row.join(' ')) : [line];
}

/**
 * Sorts records by year, and drops exact repeats, which mean that the paste
 * held the same table twice.
 *
 * SSA's tables display years in reverse chronological order which makes
 * sense for display, but is not what code usually expects. Sorting also lets
 * us handle errors in user formatted years or whatnot.
 */
function sortAndDropRepeats(records: EarningRecord[]): EarningRecord[] {
  const byContent = new Map(
    records.map((record) => [
      [
        record.year,
        record.taxedEarnings.cents(),
        record.taxedMedicareEarnings.cents(),
        record.incomplete,
      ].join(),
      record,
    ])
  );
  return [...byContent.values()].sort((a, b) => a.year - b.year);
}

export function parsePaste(paste: string): Array<EarningRecord> {
  // We first collapse whitespace on each line as
  // different browsers insert different whitespace for column
  // separation.

  // Normalize and collapse whitespace, non-breaking spaces included.
  let replacedStr: string = paste.replace(/[^\S\r\n]+/g, ' ');
  // Normalize and collapse newlines.
  replacedStr = replacedStr.replace(/[\r\n]+/g, '\n');
  // Some columns will include the string "Not yet recorded" which breaks
  // columns on spaces in the string. We replace these with "NotYetRecorded".
  replacedStr = replacedStr.replace(/not yet recorded+/gi, 'NotYetRecorded');
  // Similarly, for records in 1965, the Medicare column will include the
  // string "Medicare Began in 1966". We replace this with:
  // "MedicareBeganIn1966".
  replacedStr = replacedStr.replace(
    /medicare began in 1966+/gi,
    'MedicareBeganIn1966'
  );
  // The first row of an SSA PDF statement has a space after its dollar signs.
  replacedStr = replacedStr.replace(/\$ (?=\d)/g, '$');

  const statementRecords = parseSsaPdfTable(replacedStr);
  if (statementRecords.length > 0) return sortAndDropRepeats(statementRecords);

  // Split based on newlines. Firefox sometimes copies the entire SSA earnings
  // table onto a single line; splitRunOnYearLine() detects this and expands
  // such a line into one row per year. For all other formats it is a no-op.
  const lines: string[] = replacedStr
    .split('\n')
    .flatMap((line) => splitRunOnYearLine(line));

  // All valid lines will start with a year indicator.
  const earningsLines: string[] = [];
  for (let i = 0; i < lines.length; ++i) {
    const line: string = lines[i].trim();
    const columns: string[] = line.split(' ');
    if (!isYearString(columns[0])) continue;

    // There must be at least a year and an earnings value.
    if (columns.length < 2) {
      // Some browsers use a newline for column delimiter. See if the next
      // two lines look like dollar values, else, skip this line.
      if (i + 2 >= lines.length)
        // Must have 2 more lines.
        continue;
      // Construct a synthetic line with year, dollar dollar.
      let constructedLine: string = columns[0];
      let legitThreeLineValue: boolean = true;
      for (let j = 1; j < 3; ++j) {
        const colValue: string = lines[i + j].trim();
        if (colValue === 'NotYetRecorded' || colValue[0] === '$') {
          constructedLine += ` ${colValue}`;
        } else {
          legitThreeLineValue = false;
        }
      }
      // If we found three lines, add it to the list of earnings lines
      // and advance 2 extra lines.
      if (legitThreeLineValue) {
        earningsLines.push(constructedLine);
        i += 2;
      }
    } else {
      earningsLines.push(line);
    }
  }
  if (earningsLines.length === 0) return [];

  // There are several different formats we are interested in:
  // 1) The table at ssa.gov's website.
  // 2) The table that we produce from our example data.
  // 3) Simple row format with year + earnings.
  // TODO: Add support for parsing the AnyPIA tool file format.
  //
  // We make a determination which format it is based on the first line.
  const firstLine: string = earningsLines[0];
  const firstLineColumns: string[] = firstLine.split(' ');

  let out: Array<EarningRecord> = [];
  // The SSA website format looks like:
  //   1974 $500 $500
  if (firstLineColumns.length === 3) {
    out = parseSsaGovTable(earningsLines);
  }
  // User formatted input looks like:
  //   1974 $500
  else if (firstLineColumns.length === 2) {
    out = parseFormattedTable(earningsLines);
  }
  // The table that this tool produces has lines that look like:
  //   1974 24 $500 x 5.19 = $2,595 Top 35 Value
  else if (
    firstLineColumns.length >= 7 &&
    firstLineColumns[3] === 'x' &&
    firstLineColumns[5] === '='
  ) {
    out = parseThisSiteTable(earningsLines);
  }
  // Nothing to lose at this point, let's try guessing that the first two
  // columns are year and earnings, and the rest are garbage.
  else if (firstLineColumns.length > 3) {
    out = parseFormattedTable(earningsLines);
  }

  return sortAndDropRepeats(out);
}
