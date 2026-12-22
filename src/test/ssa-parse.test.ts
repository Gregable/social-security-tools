import { describe, expect, it } from 'vitest';
import type { EarningRecord } from '#lib/earning-record.ts';
import { dollarStringToMoney, parsePaste } from '#lib/ssa-parse.ts';

describe('dollarStringToMoney', () => {
  it('Parses Number', () => {
    expect(dollarStringToMoney('123').value()).toBe(123);
  });
  it('Parses Dollars', () => {
    expect(dollarStringToMoney('$123').value()).toBe(123);
  });
  it('Parses Dollars with thousands', () => {
    expect(dollarStringToMoney('$1,234').value()).toBe(1234);
  });
});

// All of the parsePaste tests below have the same data, just in different
// formats. We use one f'n to test the expected output of all of them.
function parsePasteExpect(parsed) {
  expect(parsed.length).toBe(3);
  expect(parsed[0].year).toBe(2016);
  expect(parsed[0].taxedEarnings.value()).toBe(80000);
  expect(parsed[0].incomplete).toBe(false);
  expect(parsed[1].year).toBe(2017);
  expect(parsed[1].taxedEarnings.value()).toBe(90000);
  expect(parsed[1].incomplete).toBe(false);
  expect(parsed[2].year).toBe(2018);
  expect(parsed[2].taxedEarnings.value()).toBe(100000);
  expect(parsed[2].incomplete).toBe(false);
}

describe('parsePaste', () => {
  it('Parses Simple Space Delimited Data', () => {
    const pasteData = '2018 $100,000\n2017 $90,000\n2016 $80,000';
    parsePasteExpect(parsePaste(pasteData));
  });

  it('Parses unknown 3-column format', () => {
    // If the fist two columns are year and earnings, we might be able to
    // parse it ignoring the other columns.
    const pasteData =
      '2018 $100,000 garbage\n2017 $90,000 garbage\n2016 $80,000 garbage';
    parsePasteExpect(parsePaste(pasteData));
  });

  it('Parses unknown 4-column format', () => {
    // If the fist two columns are year and earnings, we might be able to
    // parse it ignoring the other columns.
    const pasteData =
      '2018 $100,000 garbage garbage\n' +
      '2017 $90,000 garbage garbage\n' +
      '2016 $80,000 garbage garbage';
    parsePasteExpect(parsePaste(pasteData));
  });

  it('Parses data from ssa.gov pdf statement', () => {
    const pasteData =
      'Work Year\n' +
      'Earnings Taxed for Social Security\n' +
      'Earnings Taxed for Medicare (began 1966)\n' +
      '1966-1980 $15,000 $15,000\n' +
      '1981-1990 $100,000 $100,000\n' +
      '1991-2000 $200,000 $200,000\n' +
      '2001-2005 $300,000 $300,000\n' +
      '2006 $40,000 $40,000';
    const parsed = parsePaste(pasteData);
    expect(parsed.length).toBe(41);
    let j = 0;
    for (let i = 1966; i <= 1980; i++) {
      expect(parsed[j].year).toBe(i);
      expect(parsed[j].taxedEarnings.value()).toBe(1000);
      j++;
    }
    for (let i = 1981; i <= 1990; i++) {
      expect(parsed[j].year).toBe(i);
      expect(parsed[j].taxedEarnings.value()).toBe(10000);
      j++;
    }
    for (let i = 1991; i <= 2000; i++) {
      expect(parsed[j].year).toBe(i);
      expect(parsed[j].taxedEarnings.value()).toBe(20000);
      j++;
    }
    for (let i = 2001; i <= 2005; i++) {
      expect(parsed[j].year).toBe(i);
      expect(parsed[j].taxedEarnings.value()).toBe(60000);
      j++;
    }
    expect(parsed[j].year).toBe(2006);
    expect(parsed[j].taxedEarnings.value()).toBe(40000);
  });

  it('Parses ssa.tools own formatted table', () => {
    const pasteData =
      'Year\tAge\tTaxed Earnings\t\tMultiplier\tIndexed Earnings\t\t\n' +
      '2016\t21\t$80,000\tx\t1.01\t=\t$80,900\tTop 35 Value\n' +
      '2017\t22\t$90,000\tx\t1.00\t=\t$90,000\t\n' +
      '2018\t23\t$100,000\tx\t1.00\t=\t$100,000\t\n';
    parsePasteExpect(parsePaste(pasteData));
  });

  it('Parses ssa.gov format (Chrome, Linux, Full Page)', () => {
    const pasteData =
      'KSkip to Content\n' +
      'my Social Security\n' +
      'Uncle Sam Sign Out\n' +
      'My Home  Message Center  Security Settings\n' +
      'Earnings Record\n' +
      'Overview\n' +
      'Estimated Benefits\n' +
      'Earnings Record\n' +
      'Replacement Documents\n' +
      'Social Security Statement\n' +
      'Your benefits are based on your earnings. If our records are wrong' +
      "you may not receive all the benefits to which you're entitled.\n" +
      '\n' +
      'Review your earnings record carefully...\n' +
      'Limits on taxable earnings for Social Security...\n' +
      'Contact us about errors...\n' +
      'Work Year\n' +
      'Taxed Social Security Earnings\n' +
      'Taxed Medicare Earnings\n' +
      '2018\t$100,000\t$100,000\n' +
      '2017\t$90,000\t$90,000\n' +
      '2016\t$80,000\t$80,000\n' +
      'Estimated Total Taxes Paid\n' +
      'For Social Security\n' +
      'Paid by you:\n' +
      '$10,000\n' +
      'Paid by your employers:\n' +
      '$10,000\n' +
      'For Medicare\n' +
      'Paid by you:\n' +
      '$10,000\n' +
      'Paid by your employers:\n' +
      '$10,000\n' +
      'Print / Save Your Full Statement\n' +
      'Get a copy of your Statement information in a convenient, ' +
      'print-friendly format.\n\n' +
      'Disclaimer\n' +
      'Download Your Statement Data\n' +
      'Save your Statement information as an XML file.\n\n' +
      'How to use this file.\n' +
      'Privacy PolicyAccessibility Help\n\n';
    parsePasteExpect(parsePaste(pasteData));
  });

  it('Parses ssa.gov format (Chrome, Linux, Full Table)', () => {
    const pasteData =
      'Work Year\n' +
      'Taxed Social Security Earnings\n' +
      'Taxed Medicare Earnings\n' +
      '2018\t$100,000\t$100,000\n' +
      '2017\t$90,000\t$90,000\n' +
      '2016\t$80,000\t$80,000\n';
    parsePasteExpect(parsePaste(pasteData));
  });

  it('Parses ssa.gov format (Chrome, Linux, Table Rows)', () => {
    const pasteData =
      '2018\t$100,000\t$100,000\n' +
      '2017\t$90,000\t$90,000\n' +
      '2016\t$80,000\t$80,000\n';
    parsePasteExpect(parsePaste(pasteData));
  });

  it('Parses ssa.gov format (Firefox, Linux, Full Page)', () => {
    const pasteData =
      '\n' +
      'K\n' +
      'Skip to Content\n' +
      'my Social Security\n\n' +
      '    Gregory A. Grothaus Sign Out \n\n' +
      '    My Home Message Center Security Settings \n\n' +
      'Earnings Record\n' +
      'Overview\n' +
      'Estimated Benefits\n' +
      'Earnings Record\n' +
      'Replacement Documents\n' +
      'Social Security Statement\n\n' +
      'Your benefits are based on your earnings. If our records are wrong ' +
      "you may not receive all the benefits to which you're entitled.\n" +
      'Review your earnings record carefully...\n' +
      'Limits on taxable earnings for Social Security...\n' +
      'Contact us about errors...\n' +
      'Work Year\n\t\n' +
      'Taxed Social Security Earnings\n\t\n' +
      'Taxed Medicare Earnings\n' +
      '2018 \t$100,000 \t$100,000\n' +
      '2017 \t$90,000 \t$90,000\n' +
      '2016 \t$80,000 \t$80,000\n' +
      'Estimated Total Taxes Paid\n' +
      'For Social Security\n' +
      'Paid by you:\n' +
      '$100,082\n' +
      'Paid by your employers:\n' +
      '$104,593\n' +
      'For Medicare\n' +
      'Paid by you:\n' +
      '$104,437\n' +
      'Paid by your employers:\n' +
      '$104,437\n' +
      'Print / Save Your Full Statement\n\n' +
      'Get a copy of your Statement information in a convenient, ' +
      'print-friendly format.\n' +
      'Disclaimer\n' +
      'Download Your Statement Data\n\n' +
      'Save your Statement information as an XML file.\n' +
      'How to use this file.\n\n' +
      '    Privacy PolicyAccessibility Help\n\n\n';
    parsePasteExpect(parsePaste(pasteData));
  });

  it('Parses ssa.gov format (Firefox, Linux, Full Table)', () => {
    const pasteData =
      'Work Year\n\t\n' +
      'Taxed Social Security Earnings\n\t\n' +
      'Taxed Medicare Earnings\n' +
      '2018 \t$100,000 \t$100,000\n' +
      '2017 \t$90,000 \t$90,000\n' +
      '2016 \t$80,000 \t$80,000\n';
    parsePasteExpect(parsePaste(pasteData));
  });

  it('Parses ssa.gov format (Firefox, Linux, Table Rows)', () => {
    const pasteData =
      '2018 \t$100,000 \t$100,000\n' +
      '2017 \t$90,000 \t$90,000\n' +
      '2016 \t$80,000 \t$80,000\n';
    parsePasteExpect(parsePaste(pasteData));
  });

  it('Parses ssa.gov format with trailing whitespace', () => {
    // User report here indicates that trailing whitespace breaks parsing:
    // http://www.early-retirement.org/forums/f28/fire-effect-on-ss-benefits-96343-3.html#post2196019
    const pasteData =
      'Work Year \n' +
      'Taxed Social Security Earnings \n' +
      'Taxed Medicare Earnings \n' +
      '2018\t$100,000\t$100,000 \n' +
      '2017\t$90,000\t$90,000 \n' +
      '2016\t$80,000\t$80,000 \n';
    parsePasteExpect(parsePaste(pasteData));
  });

  it('Parses ssa.gov format (Edge, Windows, Full Page)', () => {
    const pasteData =
      'K\n' +
      'Skip to Content\n' +
      'my Social Security\n' +
      'Uncle Sam Sign Out \n' +
      'My Home Message Center Security Settings \n' +
      'Earnings Record\n' +
      'Overview\n' +
      'Estimated Benefits\n' +
      'Earnings Record\n' +
      'Replacement Documents\n' +
      '\n' +
      'Social Security Statement\n' +
      'Your benefits are based on your earnings. If our records are wrong ' +
      "you may not receive all the benefits to which you're entitled. \n" +
      'Review your earnings record carefully... \n' +
      'Limits on taxable earnings for Social Security... \n' +
      'Contact us about errors... \n' +
      'Work Year \n' +
      'Taxed Social Security Earnings \n' +
      'Taxed Medicare Earnings \n' +
      '2018 \n' +
      '$100,000 \n' +
      '$100,000 \n' +
      '2017 \n' +
      '$90,000 \n' +
      '$90,000 \n' +
      '2016 \n' +
      '$80,000 \n' +
      '$80,000 \n' +
      'Estimated Total Taxes Paid\n' +
      'For Social Security \n' +
      'Paid by you: \n' +
      '$000,000 \n' +
      'Paid by your employers: \n' +
      '$000,000 \n' +
      'For Medicare \n' +
      'Paid by you: \n' +
      '$000,000 \n' +
      'Paid by your employers: \n' +
      '$000,000 \n' +
      'Print / Save Your Full Statement \n' +
      'Get a copy of your Statement information in a convenient, ' +
      'print-friendly format. \n' +
      'Disclaimer \n' +
      'Download Your Statement Data \n' +
      'Save your Statement information as an XML file. \n' +
      'How to use this file. \n' +
      'Privacy PolicyAccessibility Help';
    parsePasteExpect(parsePaste(pasteData));
  });

  it('Parses ssa.gov format (Edge, Windows, Full Table)', () => {
    const pasteData =
      'Work Year \n' +
      'Taxed Social Security Earnings \n' +
      'Taxed Medicare Earnings \n' +
      '2018 \n' +
      '$100,000 \n' +
      '$100,000 \n' +
      '2017 \n' +
      '$90,000 \n' +
      '$90,000 \n' +
      '2016 \n' +
      '$80,000 \n' +
      '$80,000';
    parsePasteExpect(parsePaste(pasteData));
  });

  it('Parses ssa.gov format (Edge, Windows, Table Rows)', () => {
    const pasteData =
      '2018 \n' +
      '$100,000 \n' +
      '$100,000 \n' +
      '2017 \n' +
      '$90,000 \n' +
      '$90,000 \n' +
      '2016 \n' +
      '$80,000 \n' +
      '$80,000';
    parsePasteExpect(parsePaste(pasteData));
  });

  it('Parses ssa.gov format with not yet recorded year', () => {
    const pasteData =
      'Work Year\n' +
      'Taxed Social Security Earnings\n' +
      'Taxed Medicare Earnings\n' +
      '2018\tNot Yet Recorded\tNot Yet Recorded\n' +
      '2017\t$90,000\t$90,000\n' +
      '2016\t$80,000\t$80,000\n';
    const parsed = parsePaste(pasteData);
    expect(parsed.length).toBe(3);
    expect(parsed[0].year).toBe(2016);
    expect(parsed[0].taxedEarnings.value()).toBe(80000);
    expect(parsed[0].incomplete).toBe(false);
    expect(parsed[1].year).toBe(2017);
    expect(parsed[1].taxedEarnings.value()).toBe(90000);
    expect(parsed[1].incomplete).toBe(false);
    expect(parsed[2].year).toBe(2018);
    expect(parsed[2].taxedEarnings.value()).toBe(0);
    expect(parsed[2].taxedMedicareEarnings.value()).toBe(0);
    expect(parsed[2].incomplete).toBe(true);
  });

  it('Parses ssa.gov format (Firefox 2026, single-line run-on)', () => {
    // Some Firefox versions copy the entire earnings table onto a single
    // line, with the header word glued to the first year ("Earnings2018").
    const pasteData =
      'Work YearTaxed Social Security EarningsTaxed Medicare Earnings' +
      '2018 $100,000 $100,000 2017 $90,000 $90,000 2016 $80,000 $80,000\n' +
      'Not sure if you need to request a correction? Take a closer look\n';
    parsePasteExpect(parsePaste(pasteData));
  });

  it('Leaves a 2-year run-on line below the split threshold', () => {
    // Boundary test: splitRunOnYearLine leaves lines under 3 years alone.
    // A two-year line must pass through unchanged. Here the data is on
    // separate lines (the normal case); the extra "2015 $70,000" tail on
    // line one would be ignored as trailing garbage if not split.
    const pasteData =
      '2018 $100,000 2015 $70,000\n' + '2017 $90,000\n' + '2016 $80,000\n';
    const parsed = parsePaste(pasteData);
    // Should parse 3 records (2016, 2017, 2018) — the trailing "2015 $70,000"
    // on the first line is dropped by parseFormattedTable (only first 2 cols
    // are used), and the 2-year threshold prevents run-on splitting.
    parsePasteExpect(parsed);
  });

  it('Parses Firefox run-on line with NotYetRecorded current year', () => {
    const pasteData =
      'Work YearTaxed Social Security EarningsTaxed Medicare Earnings' +
      '2018 Not Yet Recorded Not Yet Recorded ' +
      '2017 $90,000 $90,000 2016 $80,000 $80,000\n';
    const parsed = parsePaste(pasteData);
    expect(parsed.length).toBe(3);
    expect(parsed[0].year).toBe(2016);
    expect(parsed[0].taxedEarnings.value()).toBe(80000);
    expect(parsed[1].year).toBe(2017);
    expect(parsed[1].taxedEarnings.value()).toBe(90000);
    expect(parsed[2].year).toBe(2018);
    expect(parsed[2].taxedEarnings.value()).toBe(0);
    expect(parsed[2].incomplete).toBe(true);
  });

  it('Parses ssa.gov format before medicare', () => {
    const pasteData =
      '1966\t$2,966\t$2,966\n' +
      '1965\t$2,965\tMedicare Began in 1966\n' +
      '1964\t$2,964\n' +
      '1963\t$2,963';
    const parsed = parsePaste(pasteData);
    expect(parsed.length).toBe(4);
    expect(parsed[0].year).toBe(1963);
    expect(parsed[0].taxedEarnings.value()).toBe(2963);
    expect(parsed[1].year).toBe(1964);
    expect(parsed[1].taxedEarnings.value()).toBe(2964);
    expect(parsed[2].year).toBe(1965);
    expect(parsed[2].taxedEarnings.value()).toBe(2965);
    expect(parsed[3].year).toBe(1966);
    expect(parsed[3].taxedEarnings.value()).toBe(2966);
  });
});

describe('parsePaste, SSA PDF statement', () => {
  // The table in SSA's sample statement, as Firefox copies it:
  // https://www.ssa.gov/myaccount/assets/materials/statement-redesign-online.pdf
  const SAMPLE_ROWS = [
    '1971-1980 $ 2,142 $ 2,142',
    '1981-1990 87,102 87,102',
    '1991-2000 246,069 246,069',
    '2001 34,147 34,147',
    '2002 34,846 34,846',
    '2003 36,021 36,021',
    '2004 38,032 38,032',
    '2005 39,711 39,711',
    '2006 41,829 41,829',
    '2007 43,971 43,971',
    '2008 45,170 45,170',
    '2009 44,603 44,603',
    '2010 45,666 45,847',
    '2011 47,093 47,093',
    '2012 48,560 48,560',
    '2013 49,095 49,095',
    '2014 50,605 50,605',
    '2015 51,996 51,996',
    '2016 52,108 52,108',
    '2017 53,251 53,251',
    '2018 53,966 53,966',
    '2019 54,559 54,559',
    '2020 54,489 54,489',
    '2021 Not yet recorded',
  ];
  const BEFORE_TABLE = [
    'country. If you participate in a retirement plan or',
    'did not pay Social Security tax, it could lower your',
    'benefits. Learn more at ssa.gov/gpo-wep.',
    'Work Year',
    'Earnings',
    'Taxed for',
    'Social Security',
    'Earnings Taxed',
    'for Medicare',
    '(began 1966)',
  ];
  const AFTER_TABLE = [
    'Taxes Paid',
    'Total estimated Social Security and Medicare taxes',
    'paid over your working career based on',
    'your Earnings Record:',
    'Social Security taxes',
    'You paid: $75,568',
    'Employer(s): $77,498',
  ];
  const statement = (rows: string[], lineEnd = '\n') =>
    [...BEFORE_TABLE, ...rows, ...AFTER_TABLE].join(lineEnd);

  const summary = (records: EarningRecord[]) =>
    records.map((r) => [
      r.year,
      r.taxedEarnings.value(),
      r.taxedMedicareEarnings.value(),
      r.incomplete,
    ]);
  const years = (first: number, last: number, amount: number) =>
    Array.from({ length: last - first + 1 }, (_, i) => [
      first + i,
      amount,
      amount,
      false,
    ]);

  // Multi-year rows are spread evenly: $2,142 over ten years is $214.20 each.
  const SAMPLE_RECORDS = [
    ...years(1971, 1980, 214.2),
    ...years(1981, 1990, 8710.2),
    ...years(1991, 2000, 24606.9),
    [2001, 34147, 34147, false],
    [2002, 34846, 34846, false],
    [2003, 36021, 36021, false],
    [2004, 38032, 38032, false],
    [2005, 39711, 39711, false],
    [2006, 41829, 41829, false],
    [2007, 43971, 43971, false],
    [2008, 45170, 45170, false],
    [2009, 44603, 44603, false],
    [2010, 45666, 45847, false],
    [2011, 47093, 47093, false],
    [2012, 48560, 48560, false],
    [2013, 49095, 49095, false],
    [2014, 50605, 50605, false],
    [2015, 51996, 51996, false],
    [2016, 52108, 52108, false],
    [2017, 53251, 53251, false],
    [2018, 53966, 53966, false],
    [2019, 54559, 54559, false],
    [2020, 54489, 54489, false],
    [2021, 0, 0, true],
  ];

  it('reads every row as Firefox copies it', () => {
    expect(summary(parsePaste(statement(SAMPLE_ROWS)))).toEqual(SAMPLE_RECORDS);
  });

  it('reads every row as Chrome copies it, with trailing spaces', () => {
    const rows = SAMPLE_ROWS.map((row) => `${row} `);
    expect(summary(parsePaste(statement(rows, '\r\n')))).toEqual(
      SAMPLE_RECORDS
    );
  });

  it('reads one cell per line, with the dollar sign apart from the amount', () => {
    // As MuPDF viewers such as SumatraPDF give it.
    const [, ...rest] = SAMPLE_ROWS.slice(0, -1);
    const rows = [
      '1971-1980',
      '$ ',
      '2,142 $ ',
      '2,142 ',
      ...rest.flatMap((row) => row.split(' ')),
      '2021',
      'Not yet recorded',
    ];
    expect(summary(parsePaste(statement(rows)))).toEqual(SAMPLE_RECORDS);
  });

  it('reads one cell per line, with blank lines between cells', () => {
    const rows = ['1971-1980', '$2,142', ' ', '$2,142', '', '1981', '5,000'];
    expect(summary(parsePaste(statement(rows)))).toEqual([
      ...years(1971, 1980, 214.2),
      [1981, 5000, 0, false],
    ]);
  });

  it('reads the table with the text beside it, as pdftotext -layout does', () => {
    const paste = [
      '              Earnings        Earnings Taxed      Your Social Security Benefits',
      '  Work Year Social Security    (began 1966)         only source of retirement income.',
      '  1971-1980 $          2,142 $          2,142       other savings, investments, or retirement',
      '  1981-1990           87,102           87,102       accounts to make sure you have enough money',
      '                                                    when you retire.',
      '    1991             24,606            24,606       You need at least 10 years of work (40 credits) to',
      '                                                    qualify for retirement benefits.',
      '    1992            Not yet recorded                ex-spouse\u2019s record.',
    ].join('\n');
    expect(summary(parsePaste(paste))).toEqual([
      ...years(1971, 1980, 214.2),
      ...years(1981, 1990, 8710.2),
      [1991, 24606, 24606, false],
      [1992, 0, 0, true],
    ]);
  });

  describe('older layout, with a dollar sign on every amount', () => {
    // https://github.com/Gregable/social-security-tools/issues/214
    const ROWS = [
      '1966-1980 $15,000 $15,000',
      '1981-1990 $100,000 $100,000',
      '2006 $40,000 $40,000',
      '2007 $2,007 $2,007',
    ];
    const RECORDS = [
      ...years(1966, 1980, 1000),
      ...years(1981, 1990, 10000),
      [2006, 40000, 40000, false],
      [2007, 2007, 2007, false],
    ];

    it.each([
      ['one row per line', (row: string) => row],
      ['trailing spaces', (row: string) => `${row} `],
      ['indented', (row: string) => `  ${row}`],
      ['an en dash', (row: string) => row.replace('-', '\u2013')],
      ['a spaced dash', (row: string) => row.replace('-', ' - ')],
      ['one cell per line', (row: string) => row.split(' ').join('\n')],
    ])('reads %s', (_, change) => {
      expect(summary(parsePaste(statement(ROWS.map(change))))).toEqual(RECORDS);
    });
  });

  it('reads a statement with no multi-year rows', () => {
    // Someone who started work after 2005. Only the first row has dollar signs.
    const rows = [
      '2019 $ 21,559 $ 21,559 ',
      '2020 34,489 34,489',
      '2021 Not yet recorded',
    ];
    expect(summary(parsePaste(statement(rows)))).toEqual([
      [2019, 21559, 21559, false],
      [2020, 34489, 34489, false],
      [2021, 0, 0, true],
    ]);
  });

  it('keeps a last row that was only partly selected', () => {
    const rows = [
      '1971-1980 $ 2,142 $ 2,142',
      '1981 5,000 5,000',
      '1982 6,000',
    ];
    expect(summary(parsePaste(rows.join('\n')))).toEqual([
      ...years(1971, 1980, 214.2),
      [1981, 5000, 5000, false],
      [1982, 6000, 0, false],
    ]);
  });

  it('does not take the year of the next row for a missing amount', () => {
    const rows = [
      '1971-1980 $ 2,142 $ 2,142',
      '1981 5,000',
      '1982 6,000 6,000',
    ];
    expect(summary(parsePaste(rows.join('\n')))).toEqual([
      ...years(1971, 1980, 214.2),
      [1981, 5000, 0, false],
      [1982, 6000, 6000, false],
    ]);
  });

  it('shows an amount it cannot read as $0 and keeps reading', () => {
    const rows = [
      '1971-1980 $ 2,142 $ 2,142',
      '1981 5,O00 5,O00',
      '1982 6,000 6,000',
    ];
    expect(summary(parsePaste(rows.join('\n')))).toEqual([
      ...years(1971, 1980, 214.2),
      [1981, 0, 0, false],
      [1982, 6000, 6000, false],
    ]);
  });

  it('counts each year once when the table is there twice', () => {
    const once = statement(SAMPLE_ROWS);
    expect(summary(parsePaste(`${once}\n${once}`))).toEqual(SAMPLE_RECORDS);
  });

  it('reads a row with header text before it', () => {
    const [firstRow, ...rest] = SAMPLE_ROWS;
    const paste = [`(began 1966) ${firstRow}`, ...rest].join('\n');
    expect(summary(parsePaste(paste))).toEqual(SAMPLE_RECORDS);
  });

  it('reads a header and table that are all on one line', () => {
    expect(
      summary(parsePaste([...BEFORE_TABLE, ...SAMPLE_ROWS].join(' ')))
    ).toEqual(SAMPLE_RECORDS);
  });

  it('reads non-breaking spaces', () => {
    const paste = statement(SAMPLE_ROWS).replaceAll(' ', '\u00a0');
    expect(summary(parsePaste(paste))).toEqual(SAMPLE_RECORDS);
  });

  it('returns the years in order', () => {
    const paste = statement([...SAMPLE_ROWS].reverse());
    expect(summary(parsePaste(paste))).toEqual(SAMPLE_RECORDS);
  });

  it.each([
    ['a phone number', '2020-2025\n1-800-772-1213'],
    ['a street address', 'Acme Corp\n2010-2015\n123 Main St'],
    ['a count', '1991-2025\n35 years of earnings'],
    ['years in the wrong order', '1980-1971 $ 2,142 $ 2,142'],
    ['numbers that are not years', '1000-1010 $ 2,142 $ 2,142'],
  ])('does not take a range before %s for a row', (_, text) => {
    expect(parsePaste(text)).toEqual([]);

    const webTable = '2025\t$5,000\t$5,000\n2024\t$4,000\t$4,000';
    expect(summary(parsePaste(`${text}\n${webTable}`))).toEqual([
      [2024, 4000, 4000, false],
      [2025, 5000, 5000, false],
    ]);
  });
});

describe('parsePaste, the same table twice', () => {
  it('counts each year of an ssa.gov table once', () => {
    const table = '2018\t$100,000\t$100,000\n2017\t$90,000\t$90,000\n';
    const parsed = parsePaste(table + table);
    expect(parsed.map((r) => r.year)).toEqual([2017, 2018]);
  });

  it('keeps two different amounts for one year', () => {
    const parsed = parsePaste('2017 $90,000\n2017 $5,000\n2018 $1,000');
    expect(parsed.map((r) => r.taxedEarnings.value())).toEqual([
      90000, 5000, 1000,
    ]);
  });
});

describe('parsePaste, amounts that look like years', () => {
  const amounts = (paste: string) =>
    parsePaste(paste).map((r) => [
      r.year,
      r.taxedEarnings.value(),
      r.taxedMedicareEarnings.value(),
    ]);

  it('keeps a row whose amounts look like years', () => {
    expect(
      amounts('1984 1500 1500\n1985 2000 2000\n1986 2500 2500\n1987 1995 1995')
    ).toEqual([
      [1984, 1500, 1500],
      [1985, 2000, 2000],
      [1986, 2500, 2500],
      [1987, 1995, 1995],
    ]);
  });

  it('keeps such a row when it has more columns', () => {
    expect(amounts('1984 1500 1500 9000\n1985 2000 2000 9000')).toEqual([
      [1984, 1500, 0],
      [1985, 2000, 0],
    ]);
  });

  it('splits a run-on line of year, earnings and Medicare earnings', () => {
    expect(
      amounts('1987 1995 2100 1986 2500 2500 1985 2000 2000 1984 1500 1500')
    ).toEqual([
      [1984, 1500, 1500],
      [1985, 2000, 2000],
      [1986, 2500, 2500],
      [1987, 1995, 2100],
    ]);
  });

  it('splits a run-on line of year and earnings', () => {
    expect(amounts('Year Earnings 1984 1500 1985 2000 1986 2500')).toEqual([
      [1984, 1500, 0],
      [1985, 2000, 0],
      [1986, 2500, 0],
    ]);
  });

  it('splits a run-on line with gaps between its years', () => {
    expect(amounts('1984 1500 1500 1986 1600 1600 1990 2500 2500')).toEqual([
      [1984, 1500, 1500],
      [1986, 1600, 1600],
      [1990, 2500, 2500],
    ]);
  });

  it.each([
    ['before', 'As of 2026 2018 $1,000 $1,000 2017 $900 $900'],
    ['after', '2018 $1,000 $1,000 2017 $900 $900 2016'],
  ])('splits a run-on line of two rows with a stray year %s', (_, paste) => {
    expect(amounts(paste)).toEqual([
      [2017, 900, 900],
      [2018, 1000, 1000],
    ]);
  });

  it('skips a stray year in the header of a run-on line', () => {
    expect(
      amounts('As of 2026 2018 $1,000 $1,000 2017 $900 $900 2016 $800 $800')
    ).toEqual([
      [2016, 800, 800],
      [2017, 900, 900],
      [2018, 1000, 1000],
    ]);
  });
});
