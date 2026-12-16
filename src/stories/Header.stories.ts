import type { Meta, StoryObj } from '@storybook/sveltekit';

import Header from '../lib/components/Header.svelte';

const meta = {
  title: 'Widgets/Header',
  component: Header,
  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
  },
} satisfies Meta<typeof Header>;

export default meta;
type Story = StoryObj<typeof meta>;

export const About: Story = {
  args: { active: 'About' },
};

export const Contributors: Story = {
  args: { active: 'Contributors' },
};

export const Contact: Story = {
  args: { active: 'Contact' },
};
