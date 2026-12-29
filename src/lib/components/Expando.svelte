<script lang="ts">
import { onMount } from 'svelte';

/**
 * Visual style variant for the expando.
 * - 'default': Box style with gray background (backwards compatible)
 * - 'inline': Link-like style, lightweight for helper content
 * - 'section': Full-width section divider style
 */
export let variant: 'default' | 'inline' | 'section' = 'default';

/**
 * If true, the expando will be expanded when the page loads.
 *
 * Modifications to this variable will not be reflected in the
 * expando's state after it has been rendered.
 */
export let initiallyExpanded: boolean = false;

/**
 * The text to display on the expando's tab when it is collapsed.
 */
export let collapsedText = 'Expand';

/**
 * The text to display on the expando's tab when it is expanded.
 */
export let expandedText = 'Collapse';

/**
 * Called after each user toggle (click or Enter/Space) with the new expanded
 * state. Not called for the initial state set by initiallyExpanded.
 */
export let ontoggle: ((expanded: boolean) => void) | undefined = undefined;


// Print events can change the height of the expando's contents, while toggled
// We need to trigger a remeasure of the height so that the expando doesn't
// chop off the contents.
let printMediaQuery: MediaQueryList;

// Determine if the expando is expanded or collapsed initially from outside
// state, but once rendered, the expando should manage it's own state.
let expanded = false;

onMount(() => {
  expanded = initiallyExpanded;
  printMediaQuery = window.matchMedia('print');
  printMediaQuery.addEventListener('change', onPrintMediaChange);

  if (initiallyExpanded) {
    contentsEl.style.maxHeight = `${contentsEl.scrollHeight}px`;
  }

  return () => {
    removeMediaQueryListener();
  };
});

function onPrintMediaChange() {
  if (expanded) {
    contentsEl.style.maxHeight = `${contentsEl.scrollHeight}px`;
  }
}

function removeMediaQueryListener() {
  if (printMediaQuery) {
    printMediaQuery.removeEventListener('change', onPrintMediaChange);
  }
}

let contentsEl: HTMLDivElement;
function toggle() {
  expanded = !expanded;
  if (expanded) {
    contentsEl.style.maxHeight = `${contentsEl.scrollHeight}px`;
  } else {
    contentsEl.style.maxHeight = null;
  }
  ontoggle?.(expanded);
}

function handleKeydown(event: KeyboardEvent) {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    toggle();
  }
}
</script>

<section
  class="expando variant-{variant}"
  class:expanded
>
  <div
    class="label noprint"
    on:click={toggle}
    on:keydown={handleKeydown}
    role="button"
    tabindex="0"
    aria-expanded={expanded}
  >
    {expanded ? expandedText : collapsedText}
  </div>

  <div class="expandContents" bind:this={contentsEl}>
    <slot></slot>
  </div>
</section>

<style>
  section {
    position: relative;
    margin: 10px 0 20px 0;
  }

  /* ========================================
   * DEFAULT VARIANT (modernized)
   * ======================================== */
  .variant-default .label {
    font-size: 15px;
    display: block;
    position: relative;
    height: auto;
    padding: 10px 14px;
    padding-right: 36px;
    font-weight: 600;
    background: linear-gradient(to bottom, var(--color-panel), var(--color-blue-panel));
    border: 1px solid var(--color-line-strong);
    border-radius: 6px;
    color: var(--color-text-soft);
    cursor: pointer;
    transition: all 0.2s ease;
    max-width: max-content;
  }
  .variant-default .label:hover {
    background: linear-gradient(to bottom, var(--color-page), var(--color-panel));
    border-color: light-dark(#b8bdc2, #424242);
  }
  .variant-default .label::selection {
    background: none;
  }
  .variant-default .label::before {
    content: '';
    position: absolute;
    right: 12px;
    top: 50%;
    margin-top: -5px;
    border: 5px solid transparent;
    border-left-color: light-dark(#6c757d, #6c6c6c);
    border-left-width: 6px;
  }
  .variant-default.expanded .label {
    background: linear-gradient(to bottom, var(--color-blue-panel), var(--color-panel-strong));
    border-color: light-dark(#a8c7f5, #718eb9);
    border-bottom-color: transparent;
    color: var(--color-steel-text);
    border-bottom-left-radius: 0;
    border-bottom-right-radius: 0;
  }
  .variant-default.expanded .label::before {
    border: 5px solid transparent;
    border-top-color: light-dark(#1a4d8c, #5a8ed2);
    border-top-width: 6px;
    margin-top: -3px;
    right: 14px;
  }
  .variant-default .expandContents {
    overflow: hidden;
    margin: 0;
    padding: 0;
    background: var(--color-panel);
    border-radius: 0 0 6px 6px;
    box-shadow: inset 0 0 0 1px transparent;
    transition: max-height 0.25s ease-in-out, box-shadow 0.15s ease;
    max-height: 0;
  }
  .variant-default.expanded .expandContents {
    box-shadow:
      inset 1px 0 0 light-dark(#a8c7f5, #6582ac),
      inset -1px 0 0 light-dark(#a8c7f5, #6582ac),
      inset 0 -1px 0 light-dark(#a8c7f5, #6582ac),
      inset 0 1px 0 light-dark(#a8c7f5, #6582ac);
  }

  /* ========================================
   * INLINE VARIANT (link-like, lightweight)
   * ======================================== */
  .variant-inline {
    margin: 4px 0;
    display: inline-block;
  }
  .variant-inline .label {
    display: inline;
    background: transparent;
    border: none;
    padding: 0;
    padding-left: 1em;
    font-weight: normal;
    font-size: inherit;
    color: var(--color-teal-text-bright);
    text-decoration: underline;
    cursor: pointer;
    position: relative;
  }
  .variant-inline .label:hover {
    background: transparent;
    color: var(--color-teal-text);
  }
  .variant-inline .label::selection {
    background: none;
  }
  .variant-inline .label::before {
    content: '\25B6';
    font-size: 0.6em;
    position: absolute;
    left: 0;
    top: 50%;
    transform: translateY(-50%);
    border: none;
    color: var(--color-teal-text-bright);
    transition: transform 0.2s ease;
  }
  .variant-inline.expanded .label {
    background: transparent;
    border: none;
    color: var(--color-teal-text);
  }
  .variant-inline.expanded .label::before {
    transform: translateY(-50%) rotate(90deg);
    border: none;
    color: var(--color-teal-text);
  }
  .variant-inline .expandContents {
    overflow: hidden;
    margin-left: 1em;
    margin-top: 0.5em;
    border-left: none;
    border-image: none;
    padding: 0;
    transition: all 0.2s ease-in;
    max-height: 0;
  }

  /* ========================================
   * SECTION VARIANT (full-width divider)
   * ======================================== */
  .variant-section {
    margin: 1.5em 0;
  }
  .variant-section .label {
    display: block;
    position: relative;
    width: 100%;
    padding: 12px 40px 12px 16px;
    font-size: 15px;
    font-weight: 600;
    background: linear-gradient(to bottom, var(--color-panel), var(--color-panel-strong));
    border: 1px solid var(--color-line-strong);
    border-radius: 4px;
    color: var(--color-text-soft);
    cursor: pointer;
    transition: all 0.2s ease;
    text-align: left;
  }
  .variant-section .label:hover {
    background: linear-gradient(to bottom, var(--color-page), var(--color-panel));
    border-color: light-dark(#adb5bd, #424242);
  }
  .variant-section .label::selection {
    background: none;
  }
  .variant-section .label::before {
    content: '';
    position: absolute;
    right: 16px;
    top: 50%;
    margin-top: -5px;
    border: 5px solid transparent;
    border-left-color: light-dark(#6c757d, #6c6c6c);
    border-left-width: 6px;
  }
  .variant-section.expanded .label {
    background: linear-gradient(to bottom, var(--color-blue-panel), light-dark(#d6e6ff, #252f40));
    border-color: light-dark(#a6c8ff, #6d8dc1);
    border-bottom-color: transparent;
    color: var(--color-steel-text);
    border-bottom-left-radius: 0;
    border-bottom-right-radius: 0;
  }
  .variant-section.expanded .label::before {
    border: 5px solid transparent;
    border-top-color: light-dark(#2c5282, #668fc3);
    border-top-width: 6px;
    margin-top: -3px;
    right: 18px;
  }
  .variant-section .expandContents {
    overflow: hidden;
    border-radius: 0 0 4px 4px;
    background: var(--color-panel);
    margin: 0;
    box-shadow: inset 0 0 0 1px transparent;
    transition: max-height 0.25s ease-in-out, box-shadow 0.15s ease;
    max-height: 0;
  }
  .variant-section.expanded .expandContents {
    box-shadow:
      inset 1px 0 0 light-dark(#a6c8ff, #6281b4),
      inset -1px 0 0 light-dark(#a6c8ff, #6281b4),
      inset 0 -1px 0 light-dark(#a6c8ff, #6281b4),
      inset 0 1px 0 light-dark(#a6c8ff, #6281b4);
  }
</style>
