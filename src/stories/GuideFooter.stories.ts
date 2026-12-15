import type { Meta, StoryObj } from '@storybook/sveltekit';
import GuideFooter from '../routes/guides/guide-footer.svelte';

const meta: Meta<typeof GuideFooter> = {
  component: GuideFooter,
  title: 'Components/GuideFooter',
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'A call-to-action footer component that appears at the end of guide pages to encourage users to try the calculator.',
      },
    },
  },
};
export default meta;

type Story = StoryObj<typeof GuideFooter>;

export const Default: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'The default guide footer with improved aesthetics and better call-to-action design.',
      },
    },
  },
};

export const Mobile: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'How the guide footer appears on mobile devices with responsive design.',
      },
    },
  },

  globals: {
    viewport: {
      value: 'phone',
      isRotated: false,
    },
  },
};

export const Tablet: Story = {
  parameters: {
    docs: {
      description: {
        story: 'How the guide footer appears on tablet devices.',
      },
    },
  },

  globals: {
    viewport: {
      value: 'tablet',
      isRotated: false,
    },
  },
};
