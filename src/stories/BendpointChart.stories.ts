import type { Meta } from '@storybook/sveltekit';
import { Birthdate } from '#lib/birthday.ts';
import demo0 from '#lib/pastes/averagepaste.txt?raw';
import { Recipient } from '#lib/recipient.ts';
import { parsePaste } from '#lib/ssa-parse.ts';
import BendpointChart from '../lib/components/BendpointChart.svelte';

const recipient = new Recipient();
recipient.earningsRecords = parsePaste(demo0);
recipient.birthdate = Birthdate.FromYMD(1950, 6, 1);

const meta: Meta<typeof BendpointChart> = {
  component: BendpointChart,
  title: 'Report/PIA/BendpointChart',
  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
  },
};
export default meta;

const Template = ({ ...args }) => ({
  Component: BendpointChart,
  props: args,
});

export const Default = Template.bind({});
Default.args = {
  recipient: recipient,
};
