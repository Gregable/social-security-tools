<!--
  @component
  The sponsor on the calculator's data entry screen, offering a free call
  and a live chat.

  `layout="card"` is a card for the row beside the demo card, shown on
  screens wider than 700px. `layout="line"` is a short text line for the
  bottom of the screen, shown on phones, where a card would push the paste
  steps below the first screen. The parent renders both and CSS shows one;
  a display:none element never intersects, so impressions are not double
  counted. The parent also decides who sees the sponsor at all.
-->
<script lang="ts">
import { onMount } from 'svelte';
import { outboundImpression, trackOutboundClick } from '#lib/analytics/outbound.ts';
import { SPONSOR } from '#lib/sponsor.ts';
import { chatUrlWithRef, newSponsorRef } from '#lib/sponsor-ref.ts';

export let layout: 'card' | 'line';

// Scheduling clicks report the placement; chat clicks add `-chat`, as on
// the guides and the homepage.
const PLACEMENTS = {
  card: 'calculator-landing',
  line: 'calculator-landing-mobile-link',
} as const;

$: placement = PLACEMENTS[layout];

const CHAT_URL = SPONSOR.chatUrl;

// Made on mount, not at render: the page is prerendered, and a code made
// then would be shared by every reader.
let chatRef = '';
onMount(() => {
  chatRef = newSponsorRef();
});

$: chatHref = CHAT_URL ? chatUrlWithRef(CHAT_URL, chatRef) : '';

function trackSchedule(): void {
  trackOutboundClick(SPONSOR.destination, placement);
}

function trackChat(): void {
  trackOutboundClick(SPONSOR.destination, `${placement}-chat`, {
    ...(chatRef && { ref: chatRef }),
  });
}
</script>

{#if layout === 'card'}
  <div
    class="card"
    use:outboundImpression={{ destination: SPONSOR.destination, placement }}
  >
    <span class="badge corner">Sponsor</span>
    <h3>Rather talk to a person?</h3>
    <p class="description">
      {SPONSOR.name} offers a free call with a Social Security specialist.
    </p>
    <div class="actions">
      <a
        class="button"
        href={SPONSOR.url}
        target="_blank"
        rel="noopener"
        on:click={trackSchedule}>Schedule a Call</a
      >
      {#if chatHref}
        <a
          class="button secondary"
          href={chatHref}
          target="_blank"
          rel="noopener"
          on:click={trackChat}>Live Chat</a
        >
      {/if}
    </div>
  </div>
{:else}
  <p
    class="line"
    use:outboundImpression={{ destination: SPONSOR.destination, placement }}
  >
    <span class="lead"
      >Rather talk it through with a person? <span class="badge">Sponsor</span
      ></span
    >
    <a href={SPONSOR.url} target="_blank" rel="noopener" on:click={trackSchedule}
      >Schedule a free call</a
    >{#if chatHref}{' '}or
      <a href={chatHref} target="_blank" rel="noopener" on:click={trackChat}
        >start a live chat</a
      >{/if}
    with {SPONSOR.name}.
  </p>
{/if}

<style>
  .badge {
    display: inline-block;
    margin-left: 0.35em;
    padding: 1px 6px;
    border-radius: 3px;
    background: var(--color-link-solid);
    color: var(--color-on-solid);
    font-size: 0.7em;
    font-weight: 700;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    vertical-align: middle;
  }

  /* The card, styled to match the demo card beside it. */
  .card {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    background: var(--color-blue-panel);
    border: 2px solid var(--color-link-line);
    border-radius: 12px;
    padding: 1.5em;
  }

  /* In the corner, so the heading keeps to one line like the demo card's. */
  .badge.corner {
    position: absolute;
    top: 8px;
    right: 8px;
    margin: 0;
    font-size: 11px;
  }

  .card h3 {
    margin: 0 0 0.5em 0;
    color: var(--color-steel-text);
    font-size: 1.25em;
  }

  .description {
    margin: 0 0 1em 0;
    color: var(--color-text);
    line-height: 1.4;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 0.5em;
    margin-top: auto;
  }

  .button {
    border: 2px solid var(--color-link-solid);
    border-radius: 36px;
    padding: 10px 18px;
    background: var(--color-link-solid);
    color: var(--color-on-solid);
    font-size: 16px;
    font-weight: 500;
    text-decoration: none;
  }

  .button.secondary {
    background: transparent;
    border-color: var(--color-link-line);
    color: var(--color-steel-text);
  }

  .button:hover {
    background: var(--color-steel-solid);
    border-color: var(--color-steel-solid);
    color: var(--color-on-solid);
  }

  .button:focus-visible,
  .line a:focus-visible {
    outline: 2px solid var(--color-navy-line);
    outline-offset: 2px;
  }

  @media screen and (min-width: 1025px) {
    .card {
      font-size: 18px;
    }
  }

  /* The line, for phones only. */
  .line {
    display: none;
    margin: 1.5em auto 2em;
    max-width: 90%;
    color: var(--color-text-soft);
    font-size: 16px;
    line-height: 1.6;
    text-align: center;
  }

  .lead {
    display: block;
  }

  .line a {
    color: var(--color-steel-text);
    font-weight: 700;
    text-decoration: underline;
    text-underline-offset: 2px;
  }

  @media screen and (max-width: 700px) {
    .card {
      display: none;
    }

    .line {
      display: block;
    }
  }
</style>
