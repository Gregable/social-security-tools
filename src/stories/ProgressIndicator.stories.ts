import type { Meta, StoryObj } from '@storybook/sveltekit';

import ProgressIndicator from '../lib/components/ProgressIndicator.svelte';

const meta = {
  title: 'Input/PasteFlow/ProgressIndicator',
  component: ProgressIndicator,
  tags: ['autodocs'],
  args: { currentStep: 2 },
} satisfies Meta<typeof ProgressIndicator>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** The first person is done, and the second one is on their way. */
export const Spouse: Story = {
  args: {
    showSpouseRow: true,
    recipientName: 'Alex',
    spouseName: 'Chris',
  },
};
