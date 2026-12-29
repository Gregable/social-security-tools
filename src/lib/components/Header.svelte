<script lang="ts">
export let active = 'none';

/**
 * Called when the pill for the page already showing is clicked, in place of
 * following its link, which leads back to that same page. Unset, the pill
 * is an ordinary link.
 */
export let onActiveClick: (() => void) | undefined = undefined;

function handlePillClick(event: MouseEvent, name: string) {
  if (!onActiveClick || name !== active) return;
  // Leave clicks that open a new tab or window to the browser.
  if (
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  ) {
    return;
  }
  event.preventDefault();
  onActiveClick();
}

const flowNav = [
  { name: 'Calculator', link: 'calculator' },
  { name: 'Strategy', link: 'strategy' },
];

const mainNav = [
  { name: 'Guides', link: 'guides' },
  { name: 'About', link: 'about' },
  { name: 'Contact', link: 'contact' },
];
</script>

<div class="header">
  <h3><a href="/">SSA<span class="wordmark-tools">.tools</span></a></h3>

  <nav class="navpills noprint">
    <div class="flow-group">
      {#each flowNav as option, i}
        {#if i > 0}
          <svg
            class="flow-arrow"
            viewBox="0 0 16 16"
            width="10"
            height="10"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M5 3l6 5-6 5" />
          </svg>
        {/if}
        <div class="pill" class:active={option.name === active}>
          <a
            href="/{option.link}"
            on:click={(event) => handlePillClick(event, option.name)}
            >{option.name}</a
          >
        </div>
      {/each}
    </div>

    <div class="main-group">
      {#each mainNav as option}
        <div class="pill" class:active={option.name === active}>
          <a
            href="/{option.link}"
            on:click={(event) => handlePillClick(event, option.name)}
            >{option.name}</a
          >
        </div>
      {/each}
    </div>
  </nav>

  <div class="onlyprint printurl">https://ssa.tools/</div>
</div>

<style>
  .header {
    display: grid;
    grid-template-columns: 1fr auto;
    align-items: center;
    width: 100%;
    /* 7.5vw each side = the homepage's centered 85% content column
       (.jumbotron-grid / .grid-container in routes/+page.svelte and .choice
       in HomeChoice.svelte) and the strategy intro's (.inner in
       routes/strategy/components/StrategyIntro.svelte). Update together. */
    padding: 0 7.5vw;
    border-bottom: 1px solid var(--color-line-strong);
    margin-bottom: 1.5em;
    font-family: 'Lato', -apple-system, BlinkMacSystemFont, sans-serif;
  }

  h3 {
    margin: 0;
    color: light-dark(#333333, #f2f2f2);
    font-weight: 700;
    font-size: 28px;
    white-space: nowrap;
  }
  h3 a {
    color: light-dark(#333333, #f2f2f2);
    text-decoration: none;
  }
  .wordmark-tools {
    color: var(--color-navy-text);
  }

  .printurl {
    margin: 0 1em;
    line-height: 40px;
    color: var(--color-text);
    font-weight: 900;
    font-size: 20px;
    display: none;
  }
  @media print {
    .printurl {
      display: block;
    }
  }

  .navpills {
    display: flex;
    align-items: center;
    gap: 4px;
    margin: 0.5em 0;
    font-size: 16px;
  }

  .flow-group {
    display: flex;
    align-items: center;
    gap: 2px;
  }

  .main-group {
    display: flex;
    align-items: center;
    gap: 4px;
    margin-left: 10px;
    padding-left: 10px;
    border-left: 1px solid var(--color-line);
  }

  .flow-arrow {
    color: light-dark(#bbb, #959595);
    flex-shrink: 0;
    margin: 0 1px;
  }

  .pill {
    display: flex;
  }
  .pill a {
    text-align: center;
    border-radius: 4px;
    padding: 10px 14px;
    text-decoration: none;
    vertical-align: middle;
    color: inherit;
  }
  .pill a:hover {
    background-color: var(--color-panel-strong);
  }
  .pill.active a {
    color: var(--color-on-solid);
    background-color: var(--color-link-solid);
    box-shadow: 0 2px 5px rgba(0, 0, 0, 0.2);
  }

  /* Below this width the column-aligned padding leaves no room for the
     wordmark beside the full nav. */
  @media screen and (max-width: 740px) {
    .header {
      padding: 0 16px;
    }
  }

  @media screen and (max-width: 675px) {
    .header {
      grid-template-columns: 1fr;
      justify-items: center;
      /* Stacked and centered: no side padding needed. */
      padding: 0;
      margin-bottom: 10px;
    }
    .navpills {
      font-size: 14px;
    }
    h3 {
      font-size: 22px;
      line-height: 30px;
    }
    .pill a {
      padding: 5px 5px;
    }
  }
</style>
