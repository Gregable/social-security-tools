// Must run before any story module loads, so module-level reads of the date
// (e.g. CURRENT_YEAR in constants.ts) also see the fixed date.
import "./fixed-clock";
// The site's colors and global styles, which src/routes/+layout.svelte loads.
import "../src/app.css";
import { TREASURY_RATE_URL } from "#lib/strategy/data/index.ts";
import type { Preview } from "@storybook/sveltekit";

// Answers the request for the Treasury rate, which functions/ answers on the
// site, so that every story shows the same rate.
const originalFetch = globalThis.fetch;
globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  if (input === TREASURY_RATE_URL) {
    return Response.json({ date: "2025-01-15", ratePercent: 2.5 });
  }

  // Pass through all other requests
  return originalFetch(input, init);
};

const preview: Preview = {
  parameters: {
    actions: { argTypesRegex: "^on[A-Z].*" },
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/,
      },
    },
    viewport: {
      options: {
        small: {
          name: "Small (< 675px)",
          styles: { width: "640px", height: "900px" },
        },
        medium: {
          name: "Medium (675-1024px)",
          styles: { width: "900px", height: "900px" },
        },
        large: {
          name: "Large (> 1024px)",
          styles: { width: "1280px", height: "900px" },
        },
        // Device widths, for stories of a phone or tablet layout. `small`
        // (640px) is wider than the phone layouts, which apply at 600px and
        // below or at 480px and below. `tablet` is 768px because the tablet
        // rules are `max-width: 768px`; any wider and they stop applying.
        phone: {
          name: "Phone (390px)",
          styles: { width: "390px", height: "844px" },
        },
        tablet: {
          name: "Tablet (768px)",
          styles: { width: "768px", height: "1024px" },
        },
      },
    },
  },
};

export default preview;
