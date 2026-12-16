import type { Meta } from '@storybook/sveltekit';
import { action } from 'storybook/actions';

import DemoData from '../lib/components/DemoData.svelte';

const meta: Meta<typeof DemoData> = {
  component: DemoData,
  title: 'Input/PasteFlow/DemoData',

  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
  },
};
export default meta;

const Template = ({ ..._args }) => ({
  Component: DemoData,
  props: { ondemo: action('demo') },
});

export const Default = Template.bind({});
Default.args = {};
