import type { Meta } from '@storybook/sveltekit';
import { action } from 'storybook/actions';

import PastePrompt from '../lib/components/PastePrompt.svelte';

const meta: Meta<typeof PastePrompt> = {
  component: PastePrompt,
  title: 'Input/PasteFlow/PastePrompt',

  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
  },
};
export default meta;

const Template = ({ ...args }) => ({
  Component: PastePrompt,
  props: args,
  on: {
    paste: action('paste'),
  },
});

export const Default = Template.bind({});
Default.args = {};

export const SpouseMode = Template.bind({});
SpouseMode.args = {
  isSpouse: true,
};

// Copy instructions are chosen by the primary pointer in CSS, and visual
// review's browser has a mouse, so force each variant to picture both.
export const TouchInstructions = Template.bind({});
TouchInstructions.args = {
  copyInstructions: 'touch',
};

export const KeyboardInstructions = Template.bind({});
KeyboardInstructions.args = {
  copyInstructions: 'keyboard',
};
