import type { Meta } from '@storybook/sveltekit';
import { action } from 'storybook/actions';

import PasteApology from '../lib/components/PasteApology.svelte';

const meta: Meta<typeof PasteApology> = {
  component: PasteApology,
  title: 'Input/PasteFlow/PasteApology',
  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
  },
};
export default meta;

const Template = ({ ...args }) => ({
  Component: PasteApology,
  props: args,
  on: {
    reset: action('reset'),
  },
});

export const Default = Template.bind({});
Default.args = {};
