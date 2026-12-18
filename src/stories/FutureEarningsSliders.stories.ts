import type { Meta } from '@storybook/sveltekit';
import { Birthdate } from '#lib/birthday.ts';
import * as constants from '#lib/constants.ts';
import { EarningRecord } from '#lib/earning-record.ts';
import { Money } from '#lib/money.ts';
import { Recipient } from '#lib/recipient.ts';
import FutureEarningsSliders from '../lib/components/FutureEarningsSliders.svelte';

const meta: Meta<typeof FutureEarningsSliders> = {
  component: FutureEarningsSliders,
  title: 'Report/Earnings/FutureEarningsSliders',
  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
  },
};
export default meta;

const recipient = new Recipient();
recipient.name = 'Alex';
recipient.markFirst();
recipient.birthdate = Birthdate.FromYMD(constants.CURRENT_YEAR - 47, 3, 4);
const earnings = [
  new EarningRecord({
    year: constants.CURRENT_YEAR - 1,
    taxedEarnings: Money.from(50100.23),
    taxedMedicareEarnings: Money.from(0),
  }),
];
recipient.earningsRecords = earnings;

const Template = ({ ...args }) => ({
  Component: FutureEarningsSliders,
  props: args,
});

export const Default = Template.bind({});
Default.args = {
  recipient: recipient,
};
