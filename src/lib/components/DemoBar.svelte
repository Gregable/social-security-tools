<!--
  @component
  @name DemoBar
  @description
    A bar stuck to the top of the report while it shows the sample couple
    from "Try the Demo". It says the figures are sample data and offers the
    way back to entering real data.

    The bar is fixed at 50px, the height the earnings sliders and section
    scroll margins allow for an integration's strip, whose place it takes.
    They sit 50px lower whenever `reportTopBar` is true, so the text must
    never wrap: on narrow screens a shorter label is shown.

  @example
    <DemoBar onstartover={returnToDataEntry} />
-->

<script lang="ts">
let { onstartover }: { onstartover: () => void } = $props();
</script>

<div class="demoBar" role="region" aria-label="Sample data">
  <span class="label long">Sample data for Alex and Chris</span>
  <span class="label short">Sample data</span>
  <button type="button" onclick={onstartover}>Enter your own data</button>
</div>

<style>
  .demoBar {
    position: sticky;
    top: 0;
    /* Above the sticky earnings sliders (5), level with an integration's
       strip (6). */
    z-index: 6;
    box-sizing: border-box;
    height: 50px;
    max-width: 1080px;
    margin: 0 auto 1em;
    padding: 0 1em;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 1em;
    background: var(--color-panel);
    border-bottom: 2px solid var(--color-teal-line);
    color: light-dark(#1f4e5c, #96c7d7);
    white-space: nowrap;
  }

  .label {
    font-size: 0.95em;
    font-weight: 600;
  }

  .short {
    display: none;
  }

  button {
    background-color: light-dark(#2f6f82, #0c7189);
    color: var(--color-on-solid);
    border: none;
    border-radius: 4px;
    padding: 0.5em 1em;
    font-size: 0.9em;
    font-weight: 600;
    cursor: pointer;
    white-space: nowrap;
  }

  button:hover {
    background-color: light-dark(#25596a, #005d76);
  }

  button:focus-visible {
    outline: 2px solid light-dark(#1f4e5c, #6594a4);
    outline-offset: 2px;
  }

  @media screen and (max-width: 480px) {
    .demoBar {
      gap: 0.75em;
      padding: 0 0.5em;
    }
    .long {
      display: none;
    }
    .short {
      display: inline;
    }
  }

  @media print {
    .demoBar {
      display: none;
    }
  }
</style>
