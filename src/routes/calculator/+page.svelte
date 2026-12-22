<script module lang="ts">
import type { MonthDate } from '#lib/month-time.ts';
import type { Recipient } from '#lib/recipient.ts';

/**
 * A report the user has moved away from, kept so that Back or Forward onto
 * one of its history entries can show it again.
 */
interface LeftReport {
  /** The report's history token; its history entries carry it. */
  token: string;
  recipient: Recipient;
  spouse: Recipient | null;
  recipientFilingDate: MonthDate | null;
  spouseFilingDate: MonthDate | null;
  isDemo: boolean;
}

// Module scope, so that it also survives a visit to another page of the
// site (a guide linked from the report, say) and the Back that returns. It
// lives only in memory: it is never stored, and a reload forgets it.
let leftReport: LeftReport | null = null;
</script>

<script lang="ts">
import posthog from 'posthog-js';
import type { ComponentType, SvelteComponent } from 'svelte';
import { onDestroy, onMount, tick } from 'svelte';
import { toStore } from 'svelte/store';
import { browser } from '$app/env';
import { afterNavigate, goto } from '$app/navigation';
import { page } from '$app/state';
import {
  entryScreenHash,
  START_OVER_EVENT,
  type StartOverTrigger,
  startOverProperties,
} from '#lib/analytics/start-over.ts';
import CombinedChart from '#lib/components/CombinedChart.svelte';
import CombinedHeading from '#lib/components/CombinedHeading.svelte';
import CopyForAiButton from '#lib/components/CopyForAiButton.svelte';
import DemoBar from '#lib/components/DemoBar.svelte';
import EarningsReport from '#lib/components/EarningsReport.svelte';
import EligibilityReport from '#lib/components/EligibilityReport.svelte';
import FilingDateReport from '#lib/components/FilingDateReport.svelte';
import Header from '#lib/components/Header.svelte';
import IndexedEarningsReport from '#lib/components/IndexedEarningsReport.svelte';
import MoreResources from '#lib/components/MoreResources.svelte';
import NormalRetirementAgeReport from '#lib/components/NormalRetirementAgeReport.svelte';
import PasteFlow from '#lib/components/PasteFlow.svelte';
import PiaReport from '#lib/components/PiaReport.svelte';
import RecipientName from '#lib/components/RecipientName.svelte';
import Sidebar from '#lib/components/Sidebar.svelte';
import SidebarSection from '#lib/components/SidebarSection.svelte';
import Sponsor from '#lib/components/Sponsor.svelte';
import SpousalReport from '#lib/components/SpousalReport.svelte';
import StartOverConfirm from '#lib/components/StartOverConfirm.svelte';
import StrategyPromo from '#lib/components/StrategyPromo.svelte';
import SurvivorReport from '#lib/components/SurvivorReport.svelte';
import {
  isDemo,
  recipient,
  recipientFilingDate,
  spouse,
  spouseFilingDate,
} from '#lib/context.ts';
import {
  loadIntroBanner,
  loadReportEnd,
} from '#lib/integrations/component-loaders.ts';
import {
  activeIntegration,
  initializeIntegration,
} from '#lib/integrations/context.ts';
import {
  beginReport,
  currentReportToken,
  endReport,
  reportHistoryState,
  reportTokenOf,
  resumeReport,
} from '#lib/report-history.ts';
import {
  WebApplicationSchema,
  renderActionSchema,
  renderWebsiteSocialMeta,
} from '#lib/schema-org.ts';
import { isShallowGoto } from '#lib/shallow-navigation.ts';

const pageTitle = 'Social Security Calculator - SSA.tools';
const pageDescription =
  'Free social security calculator. Copy and paste your earnings record from ssa.gov to instantly calculate your retirement benefits, PIA, and optimal filing date.';
const pageUrl = 'https://ssa.tools/calculator';
const pageImageAlt = 'Social Security benefits calculator tool';

const webAppSchema = new WebApplicationSchema();
webAppSchema.url = pageUrl;
webAppSchema.name = pageTitle;
webAppSchema.description = pageDescription;

const calculatorActionJsonLd = renderActionSchema({
  name: 'Calculate Social Security retirement benefits',
  description:
    'Pre-populate the SSA.tools calculator from URL hash parameters. Accepts either a Primary Insurance Amount (pia1/pia2) or a year-by-year earnings history (earnings1/earnings2) for one or two recipients.',
  urlTemplate:
    'https://ssa.tools/calculator#pia1={pia1}&dob1={dob1}&name1={name1?}&pia2={pia2?}&dob2={dob2?}&name2={name2?}&earnings1={earnings1?}&earnings2={earnings2?}',
  targetUrl: pageUrl,
  parameters: [
    {
      name: 'pia1',
      description:
        'Primary Insurance Amount in whole US dollars for recipient 1. Required unless earnings1 is supplied.',
      required: false,
      valuePattern: '^\\d+$',
    },
    {
      name: 'earnings1',
      description:
        'Year-by-year earnings history for recipient 1 as comma-separated year:amount pairs, e.g. 2020:50000,2021:55000. Years 1951-2100; amounts are non-negative integer USD.',
      required: false,
    },
    {
      name: 'dob1',
      description: 'Date of birth for recipient 1 in YYYY-MM-DD format.',
      required: true,
      valuePattern: '^\\d{4}-\\d{2}-\\d{2}$',
    },
    {
      name: 'name1',
      description: 'Display name for recipient 1.',
      required: false,
    },
    {
      name: 'pia2',
      description:
        "Spouse's Primary Insurance Amount in whole US dollars (couple mode).",
      required: false,
      valuePattern: '^\\d+$',
    },
    {
      name: 'earnings2',
      description:
        "Spouse's earnings history in the same year:amount,... format as earnings1.",
      required: false,
    },
    {
      name: 'dob2',
      description: "Spouse's date of birth in YYYY-MM-DD format.",
      required: false,
      valuePattern: '^\\d{4}-\\d{2}-\\d{2}$',
    },
    {
      name: 'name2',
      description: "Spouse's display name.",
      required: false,
    },
  ],
});

export let isPasteFlow: boolean = true;

let IntroBannerComponent: ComponentType<SvelteComponent> | null = null;
let ReportEndComponent: ComponentType<SvelteComponent> | null = null;
let showIntroBanner: boolean = true;
let integrationFavicon: string = '';
let integrationComponentsLoaded: boolean = false;

// Initialize integration early to ensure it's set before PasteFlow runs
// This is critical because PasteFlow's onMount may change the hash
onMount(() => {
  initializeIntegration();
});

function pasteDone() {
  isPasteFlow = false;

  // Show the intro banner again now that the report is displayed
  showIntroBanner = true;

  // Don't change the URL hash - preserve integration parameters
  // Previously we pushed #results here, but that would remove integration
  // parameters from the URL before they could be properly initialized

  // Re-initialize integration to ensure it's preserved after any hash changes
  // This handles cases where the hash might have been modified
  initializeIntegration();

  // A new report replaces whatever Forward led to, as a new page would.
  leftReport = null;

  if (routerReady) {
    pushReportEntry();
  } else {
    reportEntryPending = true;
  }
}

// SvelteKit's goto cannot be called until its router has started, and a
// report loaded from the URL is ready before that, while the page is still
// mounting. The router runs afterNavigate callbacks as the last step before
// it is started, so one microtask later it is. The page's own shallow gotos
// run afterNavigate too; by then the router has long started.
let routerReady = false;
let reportEntryPending = false;
afterNavigate((navigation) => {
  if (isShallowGoto(navigation)) return;
  queueMicrotask(() => {
    routerReady = true;
    if (reportEntryPending) pushReportEntry();
  });
});

/**
 * Gives the report its own history entry, at the same URL, so that the
 * browser's Back button returns to data entry instead of leaving the page.
 * See syncWithHistory.
 *
 * The entry is made with SvelteKit's shallow goto, not the browser's
 * pushState. The router skips over an entry it did not create when Back
 * returns from another page, which would leave that page on screen under
 * this URL.
 */
async function pushReportEntry() {
  reportEntryPending = false;
  if (isPasteFlow) return;
  const token = beginReport();
  try {
    // The full current URL, hash included. The hash may hold the person
    // parameters the report was loaded from, which a reload or a copied
    // link needs; an empty URL here would drop it.
    await goto(window.location.href, {
      shallow: true,
      state: reportHistoryState(),
    });
  } catch (error) {
    // Browsers limit how often history can change. The report itself is
    // unaffected.
    console.error('Could not add a history entry for the report:', error);
    // SvelteKit adds the entry after an await, so by now another report may
    // be current; leave that one alone.
    if (currentReportToken() === token) endReport();
  }
}

// True while the user is being asked whether to discard their report.
let confirmingStartOver = false;

// True once the user has left a report for data entry. From then on data
// entry ignores person parameters in the URL, which describe that report.
let startedOver = false;

/**
 * The Calculator pill in the header was clicked while a report is showing.
 * Nothing brings a report back after this, so a report of the user's own
 * data asks first; the demo's sample data is not worth a question.
 */
function handleCalculatorPill() {
  if ($isDemo) {
    startOver('nav');
  } else {
    confirmingStartOver = true;
  }
}

async function startOver(trigger: StartOverTrigger) {
  browser &&
    posthog.capture(START_OVER_EVENT, startOverProperties($isDemo, trigger));
  confirmingStartOver = false;

  // Back is undone by Forward, like any other page. The bar and the pill are
  // a request to start afresh, so they keep nothing.
  leftReport = trigger === 'back' ? reportOnScreen() : null;
  endReport();
  startedOver = true;

  // Tidy the URL before data entry mounts: data entry reads names and
  // birthdates from the hash, and its events record the URL. Everything goes
  // from the hash except the integration: person parameters (pia1, dob1, ...)
  // describe the report just left, and a reload would load it again. The
  // entry's state is emptied too, so it no longer counts as part of a report.
  const hash = entryScreenHash($activeIntegration?.id ?? null);
  try {
    await goto(
      `${window.location.pathname}${window.location.search}${hash}`,
      { shallow: true, replace: true, state: {} }
    );
  } catch (error) {
    // Data entry still shows below, so a failure here cannot leave the
    // report on screen.
    console.error('Could not update the URL after starting over:', error);
  }

  // Mounting PasteFlow clears the recipients and the demo flag.
  isPasteFlow = true;
  window.scrollTo(0, 0);
}

/** The report now showing, or null if it has no history entry to return to. */
function reportOnScreen(): LeftReport | null {
  const token = currentReportToken();
  if (isPasteFlow || token === null || !$recipient) return null;
  return {
    token,
    recipient: $recipient,
    spouse: $spouse,
    recipientFilingDate: $recipientFilingDate,
    spouseFilingDate: $spouseFilingDate,
    isDemo: $isDemo,
  };
}

// Following a link from the report to another page of the site leaves the
// report's history entries behind. Keep the report, so that Back onto one of
// them shows it again instead of an empty data entry screen.
onDestroy(() => {
  const report = reportOnScreen();
  if (report) leftReport = report;
  endReport();
});

/** Shows again a report the user had moved away from. */
async function restoreReport(report: LeftReport) {
  leftReport = null;
  recipient.set(report.recipient);
  spouse.set(report.spouse);
  isDemo.set(report.isDemo);
  resumeReport(report.token);
  showIntroBanner = true;
  isPasteFlow = false;
  window.scrollTo(0, 0);
  // The report's charts set the filing dates to full retirement age as they
  // mount, so the ones the user chose go back afterwards.
  await tick();
  recipientFilingDate.set(report.recipientFilingDate);
  spouseFilingDate.set(report.spouseFilingDate);
}

/**
 * Keeps the view in step with the history entry the browser is on. SvelteKit
 * puts the entry's state in `page.state` whenever Back or Forward moves
 * between entries of this page, and entries pushed by a report carry its
 * token.
 */
function syncWithHistory(state: App.PageState) {
  const token = reportTokenOf(state);
  if (isPasteFlow) {
    // Onto an entry of the report the user moved away from: Forward after
    // Back, or Back from another page of the site.
    if (leftReport && token === leftReport.token) restoreReport(leftReport);
    return;
  }
  const current = currentReportToken();
  // No entry was pushed for this report, or the browser is still on one of
  // its entries (its own, or a sidebar section link's).
  if (current === null || token === current) return;
  // Back went past the report.
  startOver('back');
}
// `$:` statements re-run when a variable or store they use changes, not
// when a property of `page` does, so they read `page` through a store.
const pageState = toStore(() => page.state);
$: syncWithHistory($pageState);

function pasteStarted() {
  // Hide the intro banner once user has entered data
  showIntroBanner = false;
}

// Reactively load integration components when activeIntegration changes
// This ensures components are loaded regardless of timing with PasteFlow
$: if ($activeIntegration) {
  loadIntegrationComponents($activeIntegration);
} else {
  // Clear components when no integration is active
  IntroBannerComponent = null;
  ReportEndComponent = null;
  integrationFavicon = '';
  integrationComponentsLoaded = false;
}

async function loadIntegrationComponents(
  integration: typeof $activeIntegration
) {
  if (!integration) return;

  // Reset loaded state while loading
  integrationComponentsLoaded = false;

  try {
    // Load all components in parallel for better performance
    const [introBanner, reportEnd, favicon] = await Promise.all([
      loadIntroBanner(integration.id),
      loadReportEnd(integration.id),
      integration.getFavicon(),
    ]);

    // Race condition guard: if multiple loads are in flight (e.g., integration
    // changed while loading), only apply results if this load's integration is
    // still the active one. Stale loads are safely discarded.
    if ($activeIntegration?.id === integration.id) {
      IntroBannerComponent = introBanner;
      ReportEndComponent = reportEnd;
      integrationFavicon = favicon;
      integrationComponentsLoaded = true;
    }
  } catch (error) {
    console.error(
      `Failed to load integration components for ${integration.id}:`,
      error
    );
    integrationComponentsLoaded = false;
  }
}
</script>

<svelte:head>
  <title>{pageTitle}</title>
  <meta name="description" content={pageDescription} />
  <link rel="canonical" href={pageUrl} />

  <!-- Open Graph / Social Meta Tags -->
  {@html renderWebsiteSocialMeta({
    url: pageUrl,
    title: pageTitle,
    description: pageDescription,
    imageAlt: pageImageAlt,
  })}

  <!-- Structured Data -->
  {@html webAppSchema.render()}
  {@html calculatorActionJsonLd}
</svelte:head>

<Header
  active="Calculator"
  onActiveClick={isPasteFlow ? undefined : handleCalculatorPill}
/>

{#if showIntroBanner && IntroBannerComponent && $activeIntegration && integrationComponentsLoaded && isPasteFlow}
  <svelte:component this={IntroBannerComponent} isReportView={false} />
{/if}

<main>
  {#if isPasteFlow}
    <PasteFlow
      ondone={pasteDone}
      onStarted={pasteStarted}
      hydrateFromUrl={!startedOver}
    />
  {:else}
    <Sidebar {integrationComponentsLoaded}>
      <!--
        A demo report gets the demo bar in place of the integration's banner
        and sticky strip, since both bars stick to the same spot. The
        integration's report end section is still shown below, so visitors
        can see what it offers and partners can test with the sample couple.
      -->
      {#if $isDemo}
        <DemoBar onstartover={() => startOver('bar')} />
      {:else if showIntroBanner && IntroBannerComponent && $activeIntegration && integrationComponentsLoaded}
        <svelte:component this={IntroBannerComponent} isReportView={true} />
      {/if}
      <!--
        This div ends up as the parent element for the position:sticky sliders
        inside the EarningsReport component. It closes at the end of this user's
        part of the report and another one is opened for the spouse's part.
      -->
      <div class="pageBreakAfter stickyContainer">
        {#if $spouse}
          <SidebarSection
            label={$recipient.shortName(15)}
            heading={true}
          >
            <h1 class="recipientName">
              <RecipientName r={$recipient} noColor />
            </h1>
          </SidebarSection>
        {/if}
        {#if !$recipient.isPiaOnly}
          <SidebarSection label="Earnings Report">
            <EarningsReport recipient={$recipient} />
          </SidebarSection>
          <SidebarSection label="Benefits Eligibility" underSticky>
            <EligibilityReport recipient={$recipient} />
          </SidebarSection>
          <SidebarSection label="Indexed Earnings" underSticky>
            <IndexedEarningsReport recipient={$recipient} />
          </SidebarSection>
          <SidebarSection label="Primary Insurance Amount" underSticky>
            <PiaReport recipient={$recipient} />
          </SidebarSection>
          {#if !$activeIntegration}
            <SidebarSection label="Sponsor - Advisors" sponsor underSticky>
              <Sponsor recipient={$recipient} />
            </SidebarSection>
          {/if}
          <SidebarSection label="Normal Retirement Age" underSticky>
            <NormalRetirementAgeReport recipient={$recipient} />
          </SidebarSection>
          <SidebarSection label="Filing Strategy" underSticky>
            <FilingDateReport recipient={$recipient} />
            {#if !$activeIntegration && !$spouse}
              <StrategyPromo recipient={$recipient} spouse={null} />
            {/if}
          </SidebarSection>
        {:else}
          <SidebarSection label="Primary Insurance Amount" underSticky>
            <PiaReport recipient={$recipient} />
          </SidebarSection>
          {#if !$activeIntegration}
            <SidebarSection label="Sponsor - Advisors" sponsor underSticky>
              <Sponsor recipient={$recipient} />
            </SidebarSection>
          {/if}
          <SidebarSection label="Normal Retirement Age">
            <NormalRetirementAgeReport recipient={$recipient} />
          </SidebarSection>
          <SidebarSection label="Filing Strategy">
            <FilingDateReport recipient={$recipient} />
            {#if !$activeIntegration && !$spouse}
              <StrategyPromo recipient={$recipient} spouse={null} />
            {/if}
          </SidebarSection>
        {/if}
      </div>
      {#if $spouse}
        <!--
          See the description of the purpose of this div above.
        -->
        <div class="pageBreakAfter stickyContainer">
          <SidebarSection label={$spouse.shortName(15)} heading={true}>
            <h1 class="recipientName">
              <RecipientName r={$spouse} noColor />
            </h1>
          </SidebarSection>
          {#if !$spouse.isPiaOnly}
            <SidebarSection label="Earnings Report">
              <EarningsReport recipient={$spouse} />
            </SidebarSection>
            <SidebarSection label="Benefits Eligibility" underSticky>
              <EligibilityReport recipient={$spouse} />
            </SidebarSection>
            <SidebarSection label="Indexed Earnings" underSticky>
              <IndexedEarningsReport recipient={$spouse} />
            </SidebarSection>
            <SidebarSection label="Primary Insurance Amount" underSticky>
              <PiaReport recipient={$spouse} />
            </SidebarSection>
            <SidebarSection label="Normal Retirement Age" underSticky>
              <NormalRetirementAgeReport recipient={$spouse} />
            </SidebarSection>
            <SidebarSection label="Filing Date" underSticky>
              <FilingDateReport recipient={$spouse} />
            </SidebarSection>
          {:else}
            <SidebarSection label="Primary Insurance Amount" underSticky>
              <PiaReport recipient={$spouse} />
            </SidebarSection>
            <SidebarSection label="Normal Retirement Age">
              <NormalRetirementAgeReport recipient={$spouse} />
            </SidebarSection>
            <SidebarSection label="Filing Date">
              <FilingDateReport recipient={$spouse} />
            </SidebarSection>
          {/if}
        </div>
        <SidebarSection label="Combined" heading={true}>
          <CombinedHeading />
        </SidebarSection>
        <SidebarSection label="Spousal Benefits">
          <SpousalReport
            recipient={$recipient}
            spouse={$spouse}
          />
        </SidebarSection>
        <SidebarSection label="Filing Strategy">
          <CombinedChart
            recipient={$recipient}
            spouse={$spouse}
          />
          {#if !$activeIntegration}
            <StrategyPromo recipient={$recipient} spouse={$spouse} />
          {/if}
        </SidebarSection>
        <SidebarSection label="Survivor Benefit">
          <SurvivorReport
            recipient={$recipient}
            spouse={$spouse}
          />
        </SidebarSection>
      {/if}
      {#if $activeIntegration && ReportEndComponent && integrationComponentsLoaded}
        <SidebarSection
          label={$activeIntegration.reportEndLabel}
          integration={true}
          integrationFaviconPath={integrationFavicon}
        >
          <svelte:component
            this={ReportEndComponent}
            recipient={$recipient}
            spouse={$spouse}
          />
        </SidebarSection>
      {/if}
      <SidebarSection label="Copy for AI" heading={true}>
        <div class="copyForAiSection">
          <h2>Copy for AI assistant</h2>
          <p>
            Turn this entire report into a self-contained markdown summary you
            can paste into ChatGPT, Claude, or another AI assistant — then ask
            follow-up questions about your own Social Security benefits.
          </p>
          <CopyForAiButton recipient={$recipient} spouse={$spouse} />
        </div>
      </SidebarSection>
      <SidebarSection label="More Reading" heading={true}>
        <MoreResources />
      </SidebarSection>
    </Sidebar>
  {/if}
</main>

<StartOverConfirm
  open={confirmingStartOver}
  onconfirm={() => startOver('nav')}
  oncancel={() => (confirmingStartOver = false)}
/>

<div class="printFooter">https://ssa.tools/</div>

<style>
  main {
    max-width: 1080px;
    margin: 0 auto;
  }
  .recipientName {
    text-decoration: underline;
  }
  .copyForAiSection {
    margin: 0 0.5em;
  }
  .copyForAiSection p {
    max-width: 640px;
    line-height: 1.5;
  }
  @media screen {
    .printFooter {
      display: none;
    }
  }
  @media print {
    .printFooter {
      position: fixed;
      padding: 0.5em;
      bottom: 0;
      right: 0px;
    }
  }
</style>
