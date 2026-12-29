<script lang="ts">
import posthog from 'posthog-js';
import { onMount } from 'svelte';
import { toStore } from 'svelte/store';
import { browser } from '$app/env';
import { page } from '$app/state';
import { trackOutboundClick, trackOutboundImpression } from '#lib/analytics/outbound.ts';
import { SPONSOR } from '#lib/sponsor.ts';
import { chatUrlWithRef, newSponsorRef } from '#lib/sponsor-ref.ts';
import { guideOffersChat } from './guide-cta-config';
import { guideSlugFromPath } from './guide-slug';

// `$:` statements re-run when a variable or store they use changes, not
// when a property of `page` does, so they read `page` through a store.
const pathname = toStore(() => page.url.pathname);

$: guideSlug = guideSlugFromPath($pathname);
$: offersChat = guideOffersChat($pathname);

let footerElement: HTMLElement;
/** Made on mount, not at render: see the same field in InlineCTA. */
let chatRef = '';

$: chatHref = SPONSOR.chatUrl ? chatUrlWithRef(SPONSOR.chatUrl, chatRef) : '';

function handleCtaClick() {
  if (browser) {
    posthog.capture('Guide: CTA Clicked', {
      guide_slug: guideSlug,
      cta_type: 'calculate_my_benefits',
    });
  }
}

function handleSponsorClick() {
  trackOutboundClick(SPONSOR.destination, 'guide-footer', { guide_slug: guideSlug });
}

function handleChatClick() {
  trackOutboundClick(SPONSOR.destination, 'guide-footer-chat', {
    guide_slug: guideSlug,
    ...(chatRef && { ref: chatRef }),
  });
}

onMount(() => {
  chatRef = newSponsorRef();
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          if (browser) {
            posthog.capture('Guide Footer: Visible', {
              guide_slug: guideSlug,
            });
          }
          observer.unobserve(entry.target);
        }
      }
    },
    { threshold: 0.2 }
  );

  if (footerElement) {
    observer.observe(footerElement);
  }

  return () => {
    if (footerElement) {
      observer.unobserve(footerElement);
    }
  };
});

let sponsorElement: HTMLElement;
let sponsorTracked = false;

onMount(() => {
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting && !sponsorTracked) {
          sponsorTracked = true;
          if (browser) {
            trackOutboundImpression(SPONSOR.destination, 'guide-footer', { guide_slug: guideSlug });
          }
          observer.unobserve(entry.target);
        }
      }
    },
    { threshold: 0.2 }
  );

  if (sponsorElement) {
    observer.observe(sponsorElement);
  }

  return () => {
    if (sponsorElement) {
      observer.unobserve(sponsorElement);
    }
  };
});
</script>

<!-- Wrapper observed for the "Guide Footer: Visible" impression event -->
<div class="guide-footer-marker" bind:this={footerElement}>
  <div class="footer">
    <div class="footer-content">
      <div class="footer-icon">📊</div>
      <h2>Ready to Calculate Your Benefits?</h2>
      <p>
        Get personalized insights into your Social Security retirement benefits
        with our free calculator.
      </p>
      <div class="features">
        <div class="feature">
          <span class="feature-icon">✓</span>
          <span>Copy & paste your earnings record</span>
        </div>
        <div class="feature">
          <span class="feature-icon">✓</span>
          <span>Explore "What If?" scenarios</span>
        </div>
        <div class="feature">
          <span class="feature-icon">✓</span>
          <span>100% free and private</span>
        </div>
      </div>
      <div class="cta-container">
        <a href="/calculator" class="cta-button" role="button" on:click={handleCtaClick}>
          <span class="cta-text">Calculate My Benefits</span>
        </a>
        <div class="trust-indicators">
          <span class="trust-item">🔒 Secure</span>
          <span class="trust-item">⚡ Fast</span>
          <span class="trust-item">💰 Free</span>
        </div>
      </div>
    </div>
  </div>

  {#if offersChat}
    <!-- Not an anchor: the block carries its own Schedule and Chat links.
         Schedule's ::after covers the block so a click anywhere still
         schedules; Chat sits above that overlay. -->
    <div class="sponsor-recommendation two-links" bind:this={sponsorElement}>
      <div class="sponsor-content">
        <div class="sponsor-badge">Sponsor</div>
        <div class="sponsor-text">
          Deciding when to claim is a big decision.
          <strong>{SPONSOR.name}</strong> offers a free call or a live chat
          with a Social Security specialist.
        </div>
        <div class="sponsor-ctas">
          <a
            href={SPONSOR.url}
            class="sponsor-cta stretched"
            target="_blank"
            rel="noopener"
            on:click={handleSponsorClick}>Schedule a Free Call &rarr;</a
          >
          <a
            href={chatHref}
            class="sponsor-cta above"
            target="_blank"
            rel="noopener nofollow"
            on:click={handleChatClick}>Start a Live Chat &rarr;</a
          >
        </div>
        <div class="sponsor-note">No cost for the first conversation</div>
      </div>
    </div>
  {:else}
    <a
      href={SPONSOR.url}
      class="sponsor-recommendation"
      target="_blank"
      rel="noopener"
      bind:this={sponsorElement}
      on:click={handleSponsorClick}
    >
      <div class="sponsor-content">
        <div class="sponsor-badge">Sponsor</div>
        <div class="sponsor-text">
          Deciding when to claim is a big decision.
          <strong>{SPONSOR.name}</strong> offers a free call with
          a Social Security specialist.
        </div>
        <span class="sponsor-cta">Schedule a Free Call &rarr;</span>
        <div class="sponsor-note">No cost for the first conversation</div>
      </div>
    </a>
  {/if}
</div>

<style>
  .guide-footer-marker {
    display: contents;
  }

  .footer {
    background: linear-gradient(135deg, var(--color-panel) 0%, var(--color-blue-panel) 100%);
    border: 1px solid var(--color-line);
    border-radius: 12px;
    margin: 4em auto 2em auto;
    padding: 0;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.05);
    max-width: 600px;
  }

  .footer-content {
    padding: 2.5em 2em;
    text-align: center;
  }

  .footer-icon {
    font-size: 2.5em;
    margin-bottom: 0.5em;
    opacity: 0.8;
  }

  .footer h2 {
    color: var(--color-heading);
    font-size: 1.8em;
    font-weight: 600;
    margin: 0 0 0.5em 0;
    line-height: 1.2;
  }

  .footer p {
    color: var(--color-text-muted);
    font-size: 1.1em;
    line-height: 1.4;
    margin: 0 0 1.5em 0;
    max-width: 400px;
    margin-left: auto;
    margin-right: auto;
  }

  .features {
    display: flex;
    flex-direction: column;
    gap: 0.5em;
    margin: 1.5em 0;
    text-align: left;
    max-width: 300px;
    margin-left: auto;
    margin-right: auto;
  }

  .feature {
    display: flex;
    align-items: center;
    gap: 0.5em;
    font-size: 0.95em;
    color: var(--color-text-soft);
  }

  .feature-icon {
    color: light-dark(#1c7a20, #90d18e);
    font-weight: bold;
    font-size: 1.1em;
  }

  .cta-container {
    margin-top: 2em;
  }

  .cta-button {
    background: linear-gradient(135deg, var(--color-green-solid) 0%, light-dark(#1f7524, #19841f) 100%);
    color: var(--color-on-solid);
    padding: 16px 32px;
    border-radius: 50px;
    font-size: 1.1em;
    font-weight: 600;
    text-decoration: none;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    box-shadow:
      0 4px 12px light-dark(rgba(92, 184, 92, 0.3), rgb(74 148 74 / 0.48)),
      0 2px 4px rgba(0, 0, 0, 0.1);
    transition: all 0.3s ease;
    border: none;
    cursor: pointer;
    position: relative;
    overflow: hidden;
  }

  .cta-button::before {
    content: '';
    position: absolute;
    top: 0;
    left: -100%;
    width: 100%;
    height: 100%;
    background: linear-gradient(
      90deg,
      transparent,
      rgba(255, 255, 255, 0.2),
      transparent
    );
    transition: left 0.5s;
  }

  .cta-button:hover {
    transform: translateY(-2px);
    box-shadow:
      0 6px 20px light-dark(rgba(92, 184, 92, 0.4), rgb(74 148 74 / 0.64)),
      0 4px 8px rgba(0, 0, 0, 0.15);
    background: linear-gradient(135deg, light-dark(#1f7524, #19841f) 0%, var(--color-green-solid-strong) 100%);
  }

  .cta-button:hover::before {
    left: 100%;
  }

  .cta-button:active {
    transform: translateY(0);
  }

  .cta-text {
    color: var(--color-on-solid);
  }

  .trust-indicators {
    display: flex;
    justify-content: center;
    gap: 1.5em;
    margin-top: 1.5em;
    opacity: 0.8;
  }

  .trust-item {
    font-size: 0.85em;
    /* Readable through the opacity of the row. */
    color: light-dark(#474d5b, #ababab);
    font-weight: 500;
  }

  /* Sponsor Recommendation */
  .sponsor-recommendation {
    display: block;
    text-decoration: none;
    color: inherit;
    background: linear-gradient(135deg, var(--color-blue-panel) 0%, var(--color-blue-panel) 100%);
    border: 1px solid var(--color-line);
    border-radius: 10px;
    margin: 0 auto 2em auto;
    max-width: 600px;
    transition:
      border-color 0.2s ease,
      box-shadow 0.2s ease;
  }

  .sponsor-recommendation.two-links {
    position: relative;
  }

  .sponsor-ctas {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 0.4em 2em;
  }

  .sponsor-cta.stretched::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: 10px;
  }

  .sponsor-cta.above {
    position: relative;
    z-index: 1;
  }

  .sponsor-cta {
    text-decoration: none;
  }

  /* Overrides the block-hover underline at
     .sponsor-recommendation:hover .sponsor-cta below, so only the link
     under the pointer is underlined. Hovering the block anywhere but Chat
     hovers the stretched Schedule link. */
  .sponsor-recommendation.two-links:hover .sponsor-cta:not(:hover) {
    text-decoration: none;
  }

  .sponsor-cta:focus-visible {
    outline: 2px solid var(--color-navy-line);
    outline-offset: 2px;
  }

  .sponsor-recommendation:hover {
    border-color: var(--color-link-line);
    box-shadow: 0 2px 8px light-dark(rgba(51, 122, 183, 0.15), rgb(63 133 195 / 0.24));
  }

  .sponsor-content {
    padding: 1.5em 2em;
    text-align: center;
  }

  .sponsor-badge {
    display: inline-block;
    font-size: 0.7em;
    color: var(--color-text-faint);
    border: 1px solid var(--color-line-strong);
    border-radius: 3px;
    padding: 1px 6px;
    margin-bottom: 0.8em;
    text-transform: uppercase;
    letter-spacing: 0.3px;
  }

  .sponsor-text {
    font-size: 1em;
    color: var(--color-text-soft);
    line-height: 1.5;
    margin-bottom: 0.8em;
  }

  .sponsor-cta {
    font-weight: 600;
    color: var(--color-link);
    font-size: 1em;
  }

  .sponsor-recommendation:hover .sponsor-cta {
    text-decoration: underline;
  }

  .sponsor-note {
    font-size: 0.85em;
    color: var(--color-text-muted);
    margin-top: 0.4em;
  }

  /* Mobile Styles */
  @media (max-width: 768px) {
    .footer {
      margin: 3em 1em 2em 1em;
      border-radius: 8px;
    }

    .footer-content {
      padding: 2em 1.5em;
    }

    .footer h2 {
      font-size: 1.5em;
    }

    .footer p {
      font-size: 1em;
    }

    .features {
      max-width: none;
      margin: 1.2em 0;
    }

    .cta-button {
      padding: 14px 28px;
      font-size: 1em;
      width: 100%;
      max-width: 280px;
    }

    .trust-indicators {
      display: none; /* Hide on mobile to avoid stacking */
    }

    .sponsor-recommendation {
      margin: 0 1em 2em 1em;
    }

    .sponsor-content {
      padding: 1.2em 1.5em;
    }
  }

  @media (max-width: 480px) {
    .footer-content {
      padding: 1.5em 1em;
    }

    .footer h2 {
      font-size: 1.3em;
    }

    .footer-icon {
      font-size: 2em;
    }

    .features {
      text-align: center;
    }

    .feature {
      justify-content: center;
    }
  }
</style>
