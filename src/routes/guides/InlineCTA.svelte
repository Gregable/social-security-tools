<script lang="ts">
import posthog from 'posthog-js';
import { onMount } from 'svelte';
import { toStore } from 'svelte/store';
import { browser } from '$app/env';
import { page } from '$app/state';
import SponsorAd from '#lib/components/SponsorAd.svelte';
import { trackOutboundClick, trackOutboundImpression } from '#lib/analytics/outbound.ts';
import { DEFAULT_SPONSOR_COPY, SPONSOR, type SponsorCopy } from '#lib/sponsor.ts';
import { chatUrlWithRef, newSponsorRef } from '#lib/sponsor-ref.ts';
import {
  type GuideCTAType,
  type GuideSponsorPlacement,
  guideOffersChat,
} from './guide-cta-config';
import { guideSlugFromPath } from './guide-slug';

export let type: GuideCTAType;
/**
 * The sponsor pitch, written in the guide it appears in so it can pick up
 * where the surrounding prose left off. Every guide using the sponsor
 * variant supplies its own; guide-sponsor-copy-sync.test.ts enforces that.
 */
export let sponsorCopy: SponsorCopy = DEFAULT_SPONSOR_COPY;
/**
 * Which sponsor card this is, for analytics. Only a guide's second card
 * sets it. The calculator variant ignores it.
 */
export let placement: GuideSponsorPlacement = 'guide-inline';

let ctaElement: HTMLElement;
/**
 * This card's chat ref. Made on mount, not at render: the guides are
 * prerendered, and a code made then would be shared by every reader.
 */
let chatRef = '';

// `$:` statements re-run when a variable or store they use changes, not
// when a property of `page` does, so they read `page` through a store.
const pathname = toStore(() => page.url.pathname);

$: guideSlug = guideSlugFromPath($pathname);
$: offersChat = guideOffersChat($pathname);
$: chatHref = SPONSOR.chatUrl ? chatUrlWithRef(SPONSOR.chatUrl, chatRef) : '';

function handleChatClick() {
  trackOutboundClick(SPONSOR.destination, `${placement}-chat`, {
    guide_slug: guideSlug,
    ...(chatRef && { ref: chatRef }),
  });
}

function handleClick() {
  if (!browser) return;
  if (type === 'sponsor') {
    trackOutboundClick(SPONSOR.destination, placement, { guide_slug: guideSlug });
  } else {
    posthog.capture('Guide Inline CTA: Clicked', { type, guide_slug: guideSlug });
  }
}

onMount(() => {
  chatRef = newSponsorRef();
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          if (browser) {
            if (type === 'sponsor') {
              trackOutboundImpression(SPONSOR.destination, placement, { guide_slug: guideSlug });
            } else {
              posthog.capture('Guide Inline CTA: Visible', { type, guide_slug: guideSlug });
            }
          }
          observer.unobserve(entry.target);
        }
      }
    },
    { threshold: 0.2 }
  );

  if (ctaElement) observer.observe(ctaElement);
  return () => {
    if (ctaElement) observer.unobserve(ctaElement);
  };
});
</script>

{#if type === 'calculator'}
  <a
    href="/calculator"
    class="inline-cta calculator"
    bind:this={ctaElement}
    on:click={handleClick}
  >
    <div class="calc-card">
      <div class="calc-left-top">
        <h2 class="calc-title">SSA.tools</h2>
        <h4 class="calc-badge">Free Calculator</h4>
      </div>
      <div class="calc-left-bottom">
        <picture>
          <source
            media="screen and (prefers-color-scheme: dark)"
            srcset="/laptop-piggybank-dark.webp"
          />
          <img
            src="/laptop-piggybank.jpg"
            width="800"
            height="534"
            class="calc-image"
            alt="Laptop with piggybank representing Social Security retirement planning"
          />
        </picture>
      </div>
      <div class="calc-right">
        <div class="calc-text">
          <h3 class="calc-mobile-title">
            SSA.tools <span class="calc-mobile-badge">Free Calculator</span>
          </h3>
          <p>
            See how this applies to your benefits. Use the free <span
              class="calc-inline-link">SSA.tools calculator</span
            > with your actual earnings record for personalized results.
          </p>
          <ul>
            <li>
              <strong>Copy &amp; paste:</strong> Import your earnings record directly
              from SSA.gov in seconds.
            </li>
            <li>
              <strong>What-if scenarios:</strong> Explore how different filing ages
              and future earnings affect your benefit.
            </li>
            <li>
              <strong>100% private:</strong> Your data never leaves your browser
              &mdash; nothing is stored or transmitted.
            </li>
          </ul>
          <div class="calc-cta-section">
            <div class="calc-cta-button">Calculate My Benefits &rarr;</div>
          </div>
        </div>
      </div>
    </div>
  </a>
{:else if offersChat}
  <!-- Not an anchor: the card carries its own Schedule and Chat links. -->
  <div class="inline-cta sponsor" bind:this={ctaElement}>
    <SponsorAd
      copy={sponsorCopy}
      links={{ onSchedule: handleClick, onChat: handleChatClick, chatHref }}
    />
  </div>
{:else}
  <a
    href={SPONSOR.url}
    class="inline-cta sponsor"
    target="_blank"
    rel="noopener"
    bind:this={ctaElement}
    on:click={handleClick}
  >
    <SponsorAd copy={sponsorCopy} />
  </a>
{/if}

<style>
  /* Shared base */
  .inline-cta {
    display: block;
    text-decoration: none;
    color: inherit;
    border-radius: 8px;
    margin: 2.5em auto;
    transition:
      transform 0.2s ease,
      box-shadow 0.2s ease;
  }

  .inline-cta:hover {
    transform: translateY(-2px);
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  }

  /* Calculator variant */
  .inline-cta.calculator {
    max-width: 700px;
    /* Reset inherited guide-page styles */
    font-size: 16px;
    line-height: normal;
  }

  .calc-card {
    background: linear-gradient(135deg, light-dark(#f0faf0, #1e2820) 0%, var(--color-green-panel) 100%);
    border: 2px solid var(--color-green-line);
    border-radius: 8px;
    padding-left: 20px;
    cursor: pointer;
    position: relative;
    display: grid;
    grid-template-columns: 30% 70%;
    grid-template-rows: auto auto;
    gap: 10px;
    padding-top: 10px;
    padding-right: 4px;
    padding-bottom: 4px;
    transition:
      border-color 0.3s ease,
      background 0.3s ease,
      box-shadow 0.3s ease;
  }

  .calc-card::before {
    content: '🔗';
    position: absolute;
    top: 10px;
    right: 15px;
    font-size: 1.2em;
    opacity: 0.7;
    transition: all 0.3s ease;
  }

  .inline-cta.calculator:hover .calc-card::before {
    opacity: 1;
    transform: scale(1.1) rotate(15deg);
  }

  .inline-cta.calculator:hover .calc-card {
    border-color: light-dark(#449d44, #52a151);
    background: linear-gradient(135deg, var(--color-green-panel) 0%, light-dark(#d4ebd4, #223427) 100%);
    box-shadow: 0 6px 20px light-dark(rgba(92, 184, 92, 0.15), rgb(74 148 74 / 0.24));
  }

  .calc-card p,
  .calc-card ul,
  .calc-card li {
    font-size: inherit;
    line-height: normal;
  }

  .calc-left-top {
    grid-column: 1 / 2;
    grid-row: 1 / 2;
  }

  .calc-left-bottom {
    display: flex;
    justify-content: center;
    align-items: center;
    grid-column: 1 / 2;
    grid-row: 2 / 3;
  }

  .calc-right {
    display: flex;
    align-items: center;
    grid-column: 2 / 3;
    grid-row: 1 / 3;
  }

  .calc-title {
    color: var(--color-green-text-bright);
    text-decoration: underline;
    text-decoration-color: light-dark(rgba(68, 157, 68, 0.5), rgb(144 209 141 / 0.5));
    text-underline-offset: 3px;
    margin: 0.5em 0;
    font-size: 1.5em;
    font-weight: bold;
    transition: all 0.3s ease;
  }

  .inline-cta.calculator:hover .calc-title {
    color: light-dark(#3a8a3a, #90d18d);
    text-decoration-color: light-dark(rgba(58, 138, 58, 0.8), rgb(144 209 141 / 0.8));
    transform: translateX(2px);
  }

  .calc-badge {
    background: var(--color-green-solid);
    color: var(--color-on-solid);
    padding: 4px 8px;
    border-radius: 4px;
    font-size: 0.9em;
    display: inline-block;
    margin: 0.5em 0;
  }

  .calc-image {
    max-width: 100%;
    height: auto;
    border-radius: 4px;
    transition:
      transform 0.3s ease,
      filter 0.3s ease;
  }

  .inline-cta.calculator:hover .calc-image {
    transform: scale(1.02);
    filter: brightness(1.05) saturate(1.1);
  }

  .calc-text {
    margin: 0 0.5em;
    font-size: 1.2em;
  }

  .calc-text p {
    color: var(--color-text);
  }

  .calc-text li {
    margin-bottom: 14px;
  }

  .calc-inline-link {
    color: var(--color-green-text-bright);
    text-decoration: underline;
    text-decoration-color: light-dark(rgba(68, 157, 68, 0.5), rgb(144 209 141 / 0.5));
    text-underline-offset: 2px;
    font-weight: 500;
    transition: all 0.3s ease;
  }

  .inline-cta.calculator:hover .calc-inline-link {
    color: light-dark(#3a8a3a, #90d18d);
    text-decoration-color: light-dark(rgba(58, 138, 58, 0.8), rgb(144 209 141 / 0.8));
  }

  .calc-cta-section {
    margin-top: 20px;
    text-align: center;
  }

  .calc-cta-button {
    background: linear-gradient(135deg, var(--color-green-solid) 0%, var(--color-green-solid-strong) 100%);
    color: var(--color-on-solid);
    padding: 12px 24px;
    border-radius: 6px;
    font-weight: bold;
    font-size: 1.1em;
    display: inline-block;
    margin-bottom: 8px;
    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
    transition: all 0.3s ease;
    position: relative;
    overflow: hidden;
  }

  .calc-cta-button::before {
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

  .inline-cta.calculator:hover .calc-cta-button {
    transform: translateY(-2px) scale(1.02);
    box-shadow: 0 6px 16px rgba(0, 0, 0, 0.2);
    background: linear-gradient(135deg, var(--color-green-solid-strong) 0%, light-dark(#3a8a3a, #308131) 100%);
  }

  .inline-cta.calculator:hover .calc-cta-button::before {
    left: 100%;
  }

  .calc-mobile-title {
    display: none;
    color: var(--color-green-text-bright);
    font-size: 1.4em;
    font-weight: bold;
    text-decoration: underline;
    text-decoration-color: light-dark(rgba(68, 157, 68, 0.5), rgb(144 209 141 / 0.5));
    text-underline-offset: 2px;
  }

  .calc-mobile-badge {
    background: var(--color-green-solid);
    color: var(--color-on-solid);
    padding: 2px 6px;
    border-radius: 3px;
    font-size: 0.7em;
    font-weight: normal;
    margin-left: 8px;
  }

  /* Sponsor variant - just a wrapper, SponsorAd handles visuals */
  .inline-cta.sponsor {
    max-width: 700px;
  }

  @media (max-width: 600px) {
    .calc-left-bottom,
    .calc-left-top,
    .calc-text li {
      display: none;
    }
    .calc-text {
      margin: 0;
    }
    .calc-card {
      grid-template-columns: 1fr;
      gap: 0;
    }
    .calc-right {
      grid-row: auto;
    }
    .calc-mobile-title {
      display: block;
      margin: 0 0 10px 0;
    }
    .calc-card::before {
      display: none;
    }
    .calc-cta-section {
      margin-top: 15px;
    }
    .calc-cta-button {
      padding: 10px 20px;
      font-size: 1em;
    }

    .inline-cta.calculator {
      margin: 2em 0;
    }

    .inline-cta.sponsor {
      margin: 2em 0;
    }
  }
</style>
