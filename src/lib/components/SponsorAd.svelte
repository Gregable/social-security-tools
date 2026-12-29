<script context="module" lang="ts">
/**
 * Click handlers for a card that carries its own links. Pass these only
 * when the card is not wrapped in an anchor and SPONSOR.chatUrl is set:
 * the card then renders real Schedule and Chat buttons instead of a
 * decorative one. Not for use with `animated`: its transforms on the
 * card's inner regions would shrink the Schedule overlay to those regions.
 */
export interface SponsorAdLinks {
  readonly onSchedule: () => void;
  readonly onChat: () => void;
  /** SPONSOR.chatUrl with this card's ref attached (see sponsor-ref.ts). */
  readonly chatHref: string;
}
</script>

<script lang="ts">
import SponsorLogo from '#lib/images/social-security-advisors.png';
import { DEFAULT_SPONSOR_COPY, SPONSOR, type SponsorCopy } from '#lib/sponsor.ts';

export let animated = false;
export let isVisible = true;
export let copy: SponsorCopy = DEFAULT_SPONSOR_COPY;
export let links: SponsorAdLinks | null = null;
</script>

<div
  class="pageBreakAvoid sponsor"
  class:animated
  class:animate-in={isVisible}
>
  <div class="spon-container">
    <div class="left-top-region">
      <h2 class="project-title">{SPONSOR.name}</h2>
      <h4 class="sponsor-badge">Sponsor</h4>
    </div>
    <div class="left-bottom-region">
      <img
        src={SponsorLogo}
        width="313"
        height="163"
        class="sponsor-image image-fit"
        alt=""
      />
    </div>
    <div class="right-region">
      <div class="text">
        <h3 class="mobile-title">
          {SPONSOR.name} <span class="mobile-sponsor-badge">Sponsor</span>
        </h3>
        <!-- The line breaks between these three are the only thing putting
             spaces around the sponsor name: the copy fragments are stored
             trimmed. Do not collapse this onto one line. -->
        <p>
          {copy.intro}
          <span class="inline-link">{SPONSOR.name}</span>
          {copy.outro}
        </p>
        <ul>
          {#each copy.bullets as bullet}
            <li>{bullet}</li>
          {/each}
        </ul>
        {#if links && SPONSOR.chatUrl}
          <!-- The Schedule link's ::after stretches over the whole card, so
               a click anywhere still schedules, as on the wrapped card. The
               Chat link sits above that overlay as a link of its own. -->
          <div class="cta-section">
            <div class="cta-pair">
              <a
                class="cta-link stretched"
                href={SPONSOR.url}
                target="_blank"
                rel="noopener"
                on:click={links.onSchedule}
              >
                <span class="cta-button">Schedule a Free Call →</span>
              </a>
              <a
                class="cta-link above"
                href={links.chatHref}
                target="_blank"
                rel="noopener nofollow"
                on:click={links.onChat}
              >
                <span class="cta-button">Start a Live Chat →</span>
              </a>
            </div>
          </div>
        {:else}
          <div class="cta-section">
            <div class="cta-button">Schedule a Free Call →</div>
          </div>
        {/if}
      </div>
    </div>
  </div>
</div>

<style>
  /* Reset elements that guide-page global styles would otherwise inflate */
  .sponsor p,
  .sponsor ul,
  .sponsor li {
    font-size: inherit;
    line-height: normal;
  }

  .text {
    margin: 0 0.5em;
    font-size: 1.2em;
  }

  h2,
  h4 {
    margin: 0.5em 0;
  }

  .spon-container {
    display: grid;
    grid-template-columns: 30% 70%;
    grid-template-rows: auto auto;
    gap: 10px;
    padding: 10px 4px 4px 0;
  }
  .left-top-region {
    grid-column-start: 1;
    grid-column-end: 2;
    grid-row-start: 1;
    grid-row-end: 2;
  }
  .left-bottom-region {
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
    grid-column-start: 1;
    grid-column-end: 2;
    grid-row-start: 2;
    grid-row-end: 3;
  }
  .right-region {
    display: flex;
    align-items: center;
    grid-column-start: 2;
    grid-column-end: 3;
    grid-row-start: 1;
    grid-row-end: 3;
  }
  @media (max-width: 600px) {
    .left-bottom-region,
    .left-top-region,
    li {
      display: none;
    }
    .text {
      margin: 0;
    }
    .spon-container {
      grid-template-columns: 1fr;
      gap: 0;
    }
    .right-region {
      grid-row: auto;
    }

    /* Show mobile title only on small screens */
    .mobile-title {
      display: block;
      margin: 0 0 10px 0;
    }

    /* Optimize CTA for mobile */
    .cta-section {
      margin-top: 15px;
    }

    .cta-button {
      padding: 10px 20px;
      font-size: 1em;
    }
  }
  li {
    margin-bottom: 14px;
  }

  /* Base sponsor styles (always visible when not animated) */
  .sponsor {
    background: linear-gradient(135deg, var(--color-panel) 0%, var(--color-blue-panel) 100%);
    padding-left: 20px;
    cursor: pointer;
    border: 2px solid var(--color-link-line);
    border-radius: 8px;
    position: relative;
    /* Reset inherited styles so the ad looks identical in all contexts */
    font-size: 16px;
    line-height: normal;
  }

  /* Only apply entrance animation when animated prop is set */
  .sponsor.animated {
    opacity: 0;
    transform: translateY(30px) scale(0.95);
    transition: all 0.8s cubic-bezier(0.25, 0.46, 0.45, 0.94);
  }

  .sponsor.animated.animate-in {
    opacity: 1;
    transform: translateY(0) scale(1);
    transition:
      all 0.8s cubic-bezier(0.25, 0.46, 0.45, 0.94),
      border-color 0.3s ease,
      background 0.3s ease,
      box-shadow 0.3s ease;
  }

  /* Staggered animation for child elements (only when animated) */
  .sponsor.animated .left-top-region,
  .sponsor.animated .left-bottom-region,
  .sponsor.animated .right-region {
    opacity: 0;
    transform: translateX(-20px);
    transition: all 0.6s ease;
    transition-delay: 0.2s;
  }

  .sponsor.animated.animate-in .left-top-region,
  .sponsor.animated.animate-in .left-bottom-region,
  .sponsor.animated.animate-in .right-region {
    opacity: 1;
    transform: translateX(0);
  }

  .sponsor.animated.animate-in .left-bottom-region {
    transition-delay: 0.3s;
  }

  .sponsor.animated.animate-in .right-region {
    transition-delay: 0.4s;
  }

  /* CTA button entrance animation (only when animated) */
  .sponsor.animated .cta-section {
    opacity: 0;
    transform: translateY(20px);
    transition: all 0.5s ease;
    transition-delay: 0.6s;
  }

  .sponsor.animated.animate-in .cta-section {
    opacity: 1;
    transform: translateY(0);
  }

  .sponsor:hover {
    border-color: light-dark(#23527c, #6191bf);
    background: linear-gradient(135deg, var(--color-blue-panel) 0%, light-dark(#d4ebff, #20313f) 100%);
    box-shadow: 0 6px 20px light-dark(rgba(51, 122, 183, 0.15), rgb(63 133 195 / 0.24));
  }

  .project-title {
    color: var(--color-link);
    text-decoration: underline;
    text-decoration-color: light-dark(rgba(51, 122, 183, 0.5), rgb(127 196 255 / 0.5));
    text-underline-offset: 3px;
    margin: 0.5em 0;
    transition: all 0.3s ease;
  }

  .sponsor:hover .project-title {
    color: var(--color-steel-text);
    text-decoration-color: light-dark(rgba(35, 82, 124, 0.8), rgb(145 195 243 / 0.8));
    transform: translateX(2px);
  }

  .sponsor-badge {
    background: var(--color-link-solid);
    color: var(--color-on-solid);
    padding: 4px 8px;
    border-radius: 4px;
    font-size: 0.9em;
    display: inline-block;
    margin: 0.5em 0;
  }

  .inline-link {
    color: var(--color-link);
    text-decoration: underline;
    text-decoration-color: light-dark(rgba(51, 122, 183, 0.5), rgb(127 196 255 / 0.5));
    text-underline-offset: 2px;
    font-weight: 500;
    transition: all 0.3s ease;
  }

  .sponsor:hover .inline-link {
    color: var(--color-steel-text);
    text-decoration-color: light-dark(rgba(35, 82, 124, 0.8), rgb(145 195 243 / 0.8));
    transform: translateX(1px);
  }

  .cta-section {
    margin-top: 20px;
    text-align: center;
  }

  .cta-button {
    background: linear-gradient(135deg, var(--color-link-solid) 0%, var(--color-steel-solid) 100%);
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
    transform: translateY(-2px) scale(1.02);
    box-shadow: 0 6px 16px rgba(0, 0, 0, 0.2);
    background: linear-gradient(135deg, var(--color-steel-solid) 0%, light-dark(#1a3d5c, #245681) 100%);
  }

  .cta-button:hover::before {
    left: 100%;
  }

  /* Stacked, and as wide as the wider label, so neither button reads as
     the lesser option. */
  .cta-pair {
    display: inline-grid;
    gap: 10px;
    margin-bottom: 8px;
  }

  .cta-link {
    display: block;
    color: inherit;
    text-decoration: none;
    border-radius: 6px;
  }

  .cta-link .cta-button {
    display: block;
    margin-bottom: 0;
  }

  .cta-link.stretched::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: 8px;
  }

  .cta-link.above {
    position: relative;
    z-index: 1;
  }

  /* Hovering the card hovers the stretched Schedule link, so key the
     button effect off the link rather than the button itself. */
  .cta-link:hover .cta-button {
    transform: translateY(-2px) scale(1.02);
    box-shadow: 0 6px 16px rgba(0, 0, 0, 0.2);
    background: linear-gradient(135deg, var(--color-steel-solid) 0%, light-dark(#1a3d5c, #245681) 100%);
  }

  .cta-link:hover .cta-button::before {
    left: 100%;
  }

  .cta-link:focus-visible {
    outline: 2px solid var(--color-navy-line);
    outline-offset: 3px;
  }

  .mobile-title {
    display: none; /* Hidden by default, shown only on mobile */
    color: var(--color-link);
    font-size: 1.4em;
    font-weight: bold;
    text-decoration: underline;
    text-decoration-color: light-dark(rgba(51, 122, 183, 0.5), rgb(127 196 255 / 0.5));
    text-underline-offset: 2px;
  }

  .mobile-sponsor-badge {
    background: var(--color-link-solid);
    color: var(--color-on-solid);
    padding: 2px 6px;
    border-radius: 3px;
    font-size: 0.7em;
    font-weight: normal;
    margin-left: 8px;
  }

  img.image-fit {
    max-width: 100%;
    height: auto;
    /* Override guide-page image chrome so the logo sits flat on the card */
    border: none;
    border-radius: 0;
    /* The logo has dark letters, so a dark page needs a light plate for it. */
    background: light-dark(transparent, #e9ecef);
    box-shadow: 0 0 0 10px light-dark(transparent, #e9ecef);
    transition:
      transform 0.3s ease,
      filter 0.3s ease;
  }

  .sponsor:hover img.image-fit {
    transform: scale(1.02);
    filter: brightness(1.05) saturate(1.1);
  }
</style>
