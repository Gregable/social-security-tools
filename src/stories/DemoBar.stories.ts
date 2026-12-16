import type { Meta, StoryObj } from '@storybook/sveltekit';

import DemoBar from '../lib/components/DemoBar.svelte';

const meta = {
  title: 'Report/DemoBar',
  component: DemoBar,
  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
  },
  args: {
    onstartover: () => {},
  },
} satisfies Meta<typeof DemoBar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Narrow screens get the shorter label so the bar stays on one line. */
export const Phone: Story = {
  globals: {
    viewport: {
      value: 'phone',
      isRotated: false,
    },
  },
};
