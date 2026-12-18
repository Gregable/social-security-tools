import type { Meta } from '@storybook/sveltekit';
import { Birthdate } from '#lib/birthday.ts';
import demo0 from '#lib/pastes/averagepaste.txt?raw';
import { Recipient } from '#lib/recipient.ts';
import { parsePaste } from '#lib/ssa-parse.ts';
import PiaReport from '../lib/components/PiaReport.svelte';

const recipient = new Recipient();
recipient.name = 'Alex';
recipient.markFirst();
recipient.earningsRecords = parsePaste(demo0);
recipient.birthdate = Birthdate.FromYMD(1950, 6, 1);

const meta: Meta<typeof PiaReport> = {
  component: PiaReport,
  title: 'Report/PIA/PiaReport',
  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
  },
};
export default meta;

const Template = ({ ...args }) => ({
  Component: PiaReport,
  props: args,
});

export const Default = Template.bind({});
Default.args = {
  recipient: recipient,
};
