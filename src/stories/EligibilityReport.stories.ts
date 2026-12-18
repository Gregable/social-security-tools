import type { Meta } from '@storybook/sveltekit';
import { Birthdate } from '#lib/birthday.ts';
import { EarningRecord } from '#lib/earning-record.ts';
import { Money } from '#lib/money.ts';
import demo0 from '#lib/pastes/averagepaste.txt?raw';
import demo1 from '#lib/pastes/millionpaste.txt?raw';
import { Recipient } from '#lib/recipient.ts';
import { parsePaste } from '#lib/ssa-parse.ts';
import EligibilityReport from '../lib/components/EligibilityReport.svelte';

// Sufficient earnigns for eligibility
const recipient0 = new Recipient();
recipient0.earningsRecords = parsePaste(demo0);
recipient0.birthdate = Birthdate.FromYMD(1950, 6, 1);
recipient0.name = 'Alex';
recipient0.markFirst();

// Insuficient earnings for eligibility
const recipient1 = new Recipient();
recipient1.earningsRecords = parsePaste(demo1);
recipient1.birthdate = Birthdate.FromYMD(1950, 6, 1);
const futureEarnings1 = [
  new EarningRecord({
    year: 2022,
    taxedEarnings: Money.from(100000),
    taxedMedicareEarnings: Money.from(0),
  }),
  new EarningRecord({
    year: 2023,
    taxedEarnings: Money.from(100000),
    taxedMedicareEarnings: Money.from(0),
  }),
];
recipient1.futureEarningsRecords = futureEarnings1;
recipient1.name = 'Alex';
recipient1.markFirst();

// Sufficient earnings for eligibility with future earnings
const recipient2 = new Recipient();
recipient2.earningsRecords = parsePaste(demo1);
recipient2.birthdate = Birthdate.FromYMD(1950, 6, 1);
const futureEarnings2 = [
  new EarningRecord({
    year: 2019,
    taxedEarnings: Money.from(100000),
    taxedMedicareEarnings: Money.from(0),
  }),
  new EarningRecord({
    year: 2020,
    taxedEarnings: Money.from(100000),
    taxedMedicareEarnings: Money.from(0),
  }),
  new EarningRecord({
    year: 2021,
    taxedEarnings: Money.from(100000),
    taxedMedicareEarnings: Money.from(0),
  }),
  new EarningRecord({
    year: 2024,
    taxedEarnings: Money.from(100000),
    taxedMedicareEarnings: Money.from(0),
  }),
  new EarningRecord({
    year: 2023,
    taxedEarnings: Money.from(100000),
    taxedMedicareEarnings: Money.from(0),
  }),
];
recipient2.futureEarningsRecords = futureEarnings2;
recipient2.name = 'Alex';
recipient2.markFirst();

const meta: Meta<typeof EligibilityReport> = {
  component: EligibilityReport,
  title: 'Report/Eligibility/EligibilityReport',
  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
  },
};
export default meta;

const Template = ({ ...args }) => ({
  Component: EligibilityReport,
  props: args,
});

// Default is someone with sufficient earned credits.
export const Default = Template.bind({});
Default.args = {
  recipient: recipient0,
};

// Someone with sufficient credits only in the future.
export const SufficientFutureCredits = Template.bind({});
SufficientFutureCredits.args = {
  recipient: recipient2,
};

// Someone with insufficient credits, even with future earnings.
export const InsufficientCredits = Template.bind({});
InsufficientCredits.args = {
  recipient: recipient1,
};
