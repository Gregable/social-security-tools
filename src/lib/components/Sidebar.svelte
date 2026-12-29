<script lang="ts">
import { onDestroy, onMount, tick } from 'svelte';
import { get, toStore } from 'svelte/store';
import { goto } from '$app/navigation';
import { page } from '$app/state';
import { isStuck } from '#lib/context.ts';
import { activeIntegration } from '#lib/integrations/context.ts';
import { reportHistoryState } from '#lib/report-history.ts';
import { reportTopBar } from '#lib/report-top-bar.ts';

// Optional prop to trigger rescan when integration components are loaded
export let integrationComponentsLoaded: boolean = false;

function scrollTo(section: SidebarSection) {
  return async () => {
    const element = document.getElementById(section.id);
    if (element) {
      // SvelteKit's shallow goto, not the browser's pushState: an entry the
      // router did not create is skipped over when Back returns from
      // another page.
      // The entry is marked as part of the report so that Back onto it is
      // not taken for leaving the report.
      try {
        await goto(`#${section.label.replaceAll(' ', '')}`, {
          shallow: true,
          state: reportHistoryState({ reportSection: section.id }),
        });
      } catch (error) {
        // Browsers limit how often history can change. The link still
        // scrolls to its section.
        console.error('Could not add a history entry for the section:', error);
      }
      element.scrollIntoView({ behavior: 'smooth' });
    }
  };
}

/**
 * Back or Forward landed on a section link's history entry: scroll to
 * that section.
 */
function scrollToHistorySection(sectionId: string | undefined) {
  if (!sectionId) return;
  document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
}
// `$:` statements re-run when a variable or store they use changes, not
// when a property of `page` does, so they read `page` through a store.
const pageState = toStore(() => page.state);
$: scrollToHistorySection($pageState.reportSection);

let mainColumn: HTMLDivElement;

let visibleSections: Array<number> = [];

let lastIsStuck: boolean = false;

function observeCallback(entries: Array<IntersectionObserverEntry>) {
  // Check if stuck state has changed and recreate observer if needed
  const currentIsStuck = $isStuck;
  if (currentIsStuck !== lastIsStuck) {
    lastIsStuck = currentIsStuck;
    createObserver();
    return;
  }

  entries.forEach((entry) => {
    const sectionIndex: number = parseInt(
      entry.target.getAttribute('id').split('-')[1],
      10
    );

    if (entry.isIntersecting) {
      // Push to front or back, as appropriate, if not already present.
      if (visibleSections.length === 0) {
        visibleSections.push(sectionIndex);
      } else if (visibleSections[0] > sectionIndex) {
        visibleSections.unshift(sectionIndex);
      } else if (visibleSections[visibleSections.length - 1] < sectionIndex) {
        visibleSections.push(sectionIndex);
      }
    } else {
      visibleSections = visibleSections.filter((x) => x !== sectionIndex);
    }
  });

  if (lastActiveSection) {
    lastActiveSection.active = false;
  }
  if (visibleSections.length > 0) {
    lastActiveSection = sidebarSections[visibleSections[0]];
    lastActiveSection.active = true;
  }
  // eslint-disable-next-line no-self-assign
  sidebarSections = sidebarSections;
}

let observer: IntersectionObserver | null = null;
let unsubscribeStuck: (() => void) | null = null;

function createObserver() {
  if (!mainColumn) return;
  if (observer) observer.disconnect();

  const stuckNow = get(isStuck);
  const topBarNow = get(reportTopBar);

  // Calculate root margin to account for sticky elements
  const topMargin = topBarNow
    ? stuckNow
      ? -160 // top bar (50px) + sliders (110px)
      : -60 // top bar only
    : stuckNow
      ? -110 // sliders only
      : 0; // nothing sticky

  observer = new IntersectionObserver(observeCallback, {
    root: document,
    rootMargin: `${topMargin}px 0px 0px 0px`,
    // Every 5%:
    threshold: [...Array(20).keys()].map((i) => i / 20),
  });
  const children = mainColumn.querySelectorAll('[data-sidebarsection]');
  for (let i = 0; i < children.length; i++) {
    observer.observe(children[i]);
  }
}

class SidebarSection {
  label: string | null = '';
  id: string = '';
  heading: boolean = false;
  active: boolean = false;
  sponsor: boolean = false;
  integration: boolean = false;
  integrationFaviconPath: string = '';
}
let lastActiveSection: SidebarSection;

let hasHeading: boolean = false;
let sidebarSections: Array<SidebarSection> = [];

function scanSections() {
  // Read the SidebarSection components from the slot and use them to
  // populate the sidebar.
  sidebarSections = [];
  hasHeading = false;

  const children = mainColumn.querySelectorAll('[data-sidebarsection]');
  for (let i = 0; i < children.length; i++) {
    const child = children[i];
    const isHeading = child.getAttribute('data-heading') === 'true';
    const isIntegration = child.getAttribute('data-integration') === 'true';
    const label = child.getAttribute('data-label');

    // Reassign ID to ensure sequential ordering
    // This is critical because observeCallback relies on ID order matching array index
    const newId = `sidebarsection-${i}`;
    child.id = newId;

    // If we have no headings, then nothing should be indented. If we have
    // at least one heading, non-heading items should be indented.
    if (isHeading) hasHeading = true;
    sidebarSections.push({
      label: label,
      id: newId,
      heading: isHeading,
      // active highlights a section if it's visible at the top of
      // the viewport. Initially all false.
      active: false,
      sponsor: child.getAttribute('data-sponsor') === 'true',
      integration: isIntegration,
      integrationFaviconPath:
        child.getAttribute('data-integration-favicon') || '',
    });
  }
  // eslint-disable-next-line no-self-assign
  sidebarSections = sidebarSections;
  createObserver();
}

onMount(() => {
  scanSections();

  // React to stuck state changes immediately
  unsubscribeStuck = isStuck.subscribe((value) => {
    if (observer && mainColumn) {
      lastIsStuck = value;
      createObserver();
    } else {
      lastIsStuck = value;
    }
  });
});

onDestroy(() => {
  if (unsubscribeStuck) unsubscribeStuck();
  if (observer) observer.disconnect();
});

// Rescan sections when activeIntegration changes OR when integration components are loaded
// This ensures integration sections appear in the sidebar after they're dynamically added
$: if (($activeIntegration || integrationComponentsLoaded) && mainColumn) {
  // Use tick() to wait for DOM updates before rescanning
  tick().then(() => {
    // The report can close (start over) before the tick resolves.
    if (mainColumn) scanSections();
  });
}

// Recreate observer when the top bar appears or goes, to update rootMargin
$: if (mainColumn && observer) {
  $reportTopBar; // Track this dependency
  createObserver();
}
</script>

<div class="twoColumns">
  <div class="sideBar">
    <ul>
      {#each sidebarSections as section}
        <li
          on:click={scrollTo(section)}
          on:keydown={scrollTo(section)}
          class:active={section.active}
          class:sponsor={section.sponsor}
          class:integration={section.integration}
          role="presentation"
        >
          <div class="navlabel" class:indent={hasHeading && !section.heading}>
            {#if section.integration && section.integrationFaviconPath}
              <img
                src={section.integrationFaviconPath}
                alt=""
                class="integration-icon"
              />
            {/if}
            {section.label}
          </div>

          <span class="chevron">&rsaquo;</span>
        </li>
      {/each}
    </ul>
  </div>
  <div class="mainColumn" bind:this={mainColumn}>
    <slot></slot>
  </div>
</div>

<style>
  @media print {
    .twoColumns {
      display: block;
    }
    .sideBar {
      display: none;
    }
    .mainColumn {
      margin: 0 auto;
      padding: 0 5px;
    }
  }
  /** Wide Tablet or Desktop **/
  @media screen and (min-width: 1025px) {
    .twoColumns {
      display: grid;
      grid-template-columns: 230px 1fr;
      grid-column-gap: 10px;
    }
    .mainColumn {
      max-width: 750px;
    }
  }
  /** Tall Tablet **/
  @media screen and (max-width: 1024px) {
    /** Hide the sidebar, display only main column*/
    .sideBar {
      display: none;
    }
    .twoColumns {
      display: block;
    }
    .mainColumn {
      margin: 0 auto;
      padding: 0 5px;
    }
  }
  /**
   * This prevents the sidebar from being selected as the "scroll anchoring"
   * element. This is a feature that prevents the page from jumping around
   * when new content is loaded. However, the sidebar doesn't scroll, so it
   * shouldn't be used as the anchor.
   */
  .sideBar {
    overflow-anchor: none;
  }

  ul {
    top: 10px;
    position: sticky;
    margin: 20px 15px 0 0;
    border-radius: 6px;
    max-width: 220px;
    list-style: none;
    padding: 0;
  }
  li {
    line-height: 20px;
    margin-top: 0;
    position: relative;
    display: block;
    color: light-dark(#0088cc, #76c7ff);
    text-decoration: none;
    text-shadow: 0 1px 0 light-dark(rgba(255, 255, 255, 0.5), rgb(0 0 0 / 0.75));
    border: 1px solid var(--color-line);
    padding: 8px 14px;
    margin: 0 0 -1px;
    display: block;
    font-size: 14px;
    cursor: pointer;
  }
  li.active,
  li.active.sponsor {
    background-color: light-dark(#0088cc, #0074b7);
    color: var(--color-on-solid);
    border-color: light-dark(#0088cc, #2295d9);
  }
  li.sponsor {
    background-color: var(--color-blue-panel);
  }
  .integration-icon {
    /* Some icons are dark and see-through. */
    background: light-dark(transparent, #e9ecef);
    border-radius: 2px;
    width: 14px;
    height: 14px;
    vertical-align: middle;
    margin-right: 0.35em;
    display: inline-block;
  }
  li:first-child {
    border-radius: 6px 6px 0 0;
  }
  li:last-child {
    border-radius: 0 0 6px 6px;
  }
  .navlabel {
    display: inline-block;
    max-width: 175px;
    padding-right: 20px;
    white-space: nowrap;
  }
  .navlabel.indent {
    padding-left: 10px;
  }
  .chevron {
    position: absolute;
    top: 10px;
    right: 4px;
    font-size: 24px;
  }
</style>
