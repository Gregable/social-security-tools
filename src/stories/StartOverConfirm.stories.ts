import type { Meta, StoryObj } from '@storybook/sveltekit';

import StartOverConfirm from '../lib/components/StartOverConfirm.svelte';

const meta = {
  title: 'Report/StartOverConfirm',
  component: StartOverConfirm,
  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
  },
  args: {
    open: true,
    onconfirm: () => {},
    oncancel: () => {},
  },
} satisfies Meta<typeof StartOverConfirm>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Open: Story = {};
