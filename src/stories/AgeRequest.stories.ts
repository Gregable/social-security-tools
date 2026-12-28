import type { Meta } from '@storybook/sveltekit';
import { action } from 'storybook/actions';

import AgeRequest from '../lib/components/AgeRequest.svelte';

const meta: Meta<typeof AgeRequest> = {
  component: AgeRequest,
  title: 'Input/PasteFlow/AgeRequest',
  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
  },
};
export default meta;

const Template = ({ ...args }) => ({
  Component: AgeRequest,
  props: args,
  on: {
    reset: action('submit'),
  },
});

export const Default = Template.bind({});
Default.args = {};

export const Broken = {
  play: () => {
    throw new Error('broken on purpose');
  },
};
