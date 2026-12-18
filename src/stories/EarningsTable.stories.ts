import type { Meta } from '@storybook/sveltekit';
import { Birthdate } from '#lib/birthday.ts';

import { recipient } from '#lib/context.ts';
import { EarningRecord } from '#lib/earning-record.ts';
import { Money } from '#lib/money.ts';
import demo0 from '#lib/pastes/averagepaste.txt?raw';
import { Recipient } from '#lib/recipient.ts';
import { parsePaste } from '#lib/ssa-parse.ts';
import EarningsTable from '../lib/components/EarningsTable.svelte';

const r = new Recipient();
const incompleteRecord = new EarningRecord({
  year: 2015,
  taxedEarnings: Money.from(0),
  taxedMedicareEarnings: Money.from(0),
});
incompleteRecord.incomplete = true;
r.earningsRecords = [...parsePaste(demo0), incompleteRecord];
r.birthdate = Birthdate.FromYMD(1950, 6, 1);
recipient.set(r);

const meta: Meta<typeof EarningsTable> = {
  component: EarningsTable,
  title: 'Report/Earnings/EarningsTable',
  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
  },
};
export default meta;

const Template = ({ ...args }) => ({
  Component: EarningsTable,
  props: args,
});

export const Default = Template.bind({});
Default.args = {
  earningsRecords: r.earningsRecords,
};
