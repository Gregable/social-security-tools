import type { Meta, StoryObj } from '@storybook/sveltekit';
import CalculatorLandingSponsor from '#lib/components/CalculatorLandingSponsor.svelte';

const meta: Meta<typeof CalculatorLandingSponsor> = {
  component: CalculatorLandingSponsor,
  title: 'Input/PasteFlow/CalculatorLandingSponsor',
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'The sponsor on the calculator data entry screen. The card sits beside the demo card on screens wider than 700px; the line sits at the bottom of the screen on phones. Each layout renders nothing visible at the other widths.',
      },
    },
  },
};
export default meta;

type Story = StoryObj<typeof CalculatorLandingSponsor>;

export const Card: Story = {
  args: { layout: 'card' },
  parameters: { visual: { widths: [1280] } },
};

export const Line: Story = {
  args: { layout: 'line' },
  parameters: { visual: { widths: [390] } },
  globals: { viewport: { value: 'phone', isRotated: false } },
};
