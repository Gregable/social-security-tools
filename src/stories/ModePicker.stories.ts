import type { Meta, StoryObj } from '@storybook/sveltekit';
import { action } from 'storybook/actions';
import ModePicker from '../routes/strategy/components/ModePicker.svelte';

const meta: Meta<typeof ModePicker> = {
  title: 'Strategy/ModePicker',
  component: ModePicker,
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'The first step of the strategy page: who the plan is for. The three choices sit in a row and stack at phone widths.',
      },
    },
    visual: { widths: [1280, 390] },
    chromatic: {
      modes: {
        desktop: { viewport: 1280 },
        phone: { viewport: 390 },
      },
    },
  },
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: { onselect: action('onselect') },
};
