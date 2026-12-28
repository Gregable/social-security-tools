import type { StorybookConfig } from "@storybook/sveltekit";

const config: StorybookConfig = {
  stories: ["../src/**/*.mdx", "../src/**/*.stories.@(js|jsx|ts|tsx|svelte)"],
  // Serve the SvelteKit `static/` dir so components that fetch static assets
  // (e.g. RecommendedFilingCard loading /data/processed/*.json life tables)
  // work in Storybook and render in visual review pictures.
  staticDirs: ["../static"],
  addons: ["@storybook/addon-links", "@storybook/addon-docs"],
  framework: {
    name: "@storybook/sveltekit",
    options: {},
  },
};
export default config;
