import type { Meta } from '@storybook/sveltekit';
import { action } from 'storybook/actions';

import SpouseQuestion from '../lib/components/SpouseQuestion.svelte';

const meta: Meta<typeof SpouseQuestion> = {
  component: SpouseQuestion,
  title: 'Input/PasteFlow/SpouseQuestion',
  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
  },
};
export default meta;

const Template = ({ ...args }) => ({
  Component: SpouseQuestion,
  props: args,
  on: {
    response: action('response'),
  },
});

export const Default = Template.bind({});
Default.args = {};
