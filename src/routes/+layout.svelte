<script lang="ts">
import posthog from 'posthog-js';
import { onMount } from 'svelte';
import { afterNavigate, onNavigate } from '$app/navigation';
import { browser } from '$app/env';
import {
  activeIntegration,
  initializeIntegration,
  integrationIdInUrl,
} from '#lib/integrations/context.ts';
import { isShallowGoto } from '#lib/shallow-navigation.ts';
import '../app.css';

onMount(() => {
  // Initialize integration to preserve session state across all pages
  initializeIntegration();
});

// A link within the site can name an integration too, as those on
// /guides/integrations do. This runs before the next page mounts, and so
// before it sends events. `load` in +layout.ts covers the first page.
onNavigate(({ to }) => {
  const integrationId = to ? integrationIdInUrl(to.url) : null;
  if (integrationId) {
    posthog.register({ integration_id: integrationId });
  }
});

// Track page views on navigation. A shallow goto only adds or changes a
// history entry of the page on screen, so it is not a page view.
afterNavigate((navigation) => {
  if (isShallowGoto(navigation)) return;
  const { to } = navigation;
  if (browser && to?.url) {
    const pathname = to.url.pathname;
    let eventName = 'Page View';
    let properties: Record<string, string | boolean | undefined> = {};

    // Determine the page type and event name
    if (pathname === '/') {
      eventName = 'Page View: Home';
    } else if (pathname === '/calculator') {
      eventName = 'Page View: Calculator';
      properties.integration_id = $activeIntegration?.id;
    } else if (pathname === '/guides') {
      eventName = 'Page View: Guides Index';
    } else if (pathname.startsWith('/guides/')) {
      eventName = 'Page View: Guide';
      properties.guide_slug = pathname.replace('/guides/', '');
    } else if (pathname === '/strategy') {
      eventName = 'Page View: Strategy';
      const hash = to.url.hash || '';
      const hashParams = new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash);
      const hasPrefill = hashParams.has('pia1') && hashParams.has('dob1');
      let prefillMode: 'single' | 'couple' | 'none' = 'none';
      if (hasPrefill) {
        prefillMode = hashParams.has('pia2') && hashParams.has('dob2') ? 'couple' : 'single';
      }
      let referrerHost = '';
      let fromCalculatorCta = false;
      try {
        if (document.referrer) {
          const ref = new URL(document.referrer);
          referrerHost = ref.host;
          fromCalculatorCta =
            ref.host === window.location.host && ref.pathname === '/calculator';
        }
      } catch {
        // ignore malformed referrer
      }
      properties.has_prefill = hasPrefill;
      properties.prefill_mode = prefillMode;
      properties.referrer_host = referrerHost;
      properties.from_calculator_cta = fromCalculatorCta;
    } else if (pathname === '/about') {
      eventName = 'Page View: About';
    } else if (pathname === '/contact') {
      eventName = 'Page View: Contact';
    }

    posthog.capture(eventName, properties);
  }
});
</script>

<svelte:head>
  <!-- Lato is the site font (header on every page, plus the homepage and
       strategy page). Loaded once here; swap keeps text visible while it
       downloads. -->
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous" />
  <link
    href="https://fonts.googleapis.com/css2?family=Lato:wght@400;700;900&display=swap"
    rel="stylesheet"
  />
</svelte:head>

<slot></slot>

<!-- Global styles moved to src/app.css -->
