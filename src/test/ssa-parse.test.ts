import { describe, expect, it } from 'vitest';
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
    // Boundary test: splitRunOnYearLine only activates at 3+ year tokens.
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
