<script lang="ts">
import posthog from 'posthog-js';
import { onMount } from 'svelte';
import { browser } from '$app/env';
import {
  type EntrySource,
  PASTE_FLOW_EVENTS,
  parseSuccessProperties,
} from '#lib/analytics/paste-flow.ts';
import type { Birthdate } from '#lib/birthday.ts';
import { isDemo, recipient, spouse } from '#lib/context.ts';
import type { EarningRecord } from '#lib/earning-record.ts';
import { activeIntegration } from '#lib/integrations/context.ts';
import { Recipient } from '#lib/recipient.ts';
import { UrlParams } from '#lib/url-params.ts';
import {
  parseDob,
  parseRecipient,
  parseRecipientFromEarnings,
} from '#lib/url-hydrate.ts';
import * as constants from '#lib/constants.ts';
import AgeRequest from './AgeRequest.svelte';
import CalculatorLandingSponsor from './CalculatorLandingSponsor.svelte';
import DemoData from './DemoData.svelte';
import PasteApology from './PasteApology.svelte';
import PasteConfirm from './PasteConfirm.svelte';
import PastePrompt from './PastePrompt.svelte';
import ProgressIndicator from './ProgressIndicator.svelte';
import SpouseQuestion from './SpouseQuestion.svelte';
import ZeroEarningsConfirm from './ZeroEarningsConfirm.svelte';

// Callback prop for done event
export let ondone: (() => void) | undefined = undefined;
// Callback prop for when user moves past initial paste prompt
export let onStarted: (() => void) | undefined = undefined;
/**
 * Whether to load a report from the URL's person parameters (pia1, dob1,
 * earnings1, ...) on mount. False when the user has just left a report to
 * start over: the same report must not come straight back.
 */
export let hydrateFromUrl: boolean = true;

// The mode of the paste flow. This is a state machine that controls
// which component is rendered.
const Mode = {
  // Starting in initial mode, we render <PastePrompt> and request
  // either a ssa.gov paste or to load demo data.
  INITIAL: 0,
  // When ssa.gov data is entered, we initially display the earings record
  // in the same css style as ssa.gov, and have a "yes / no" confirmation box.
  // This is <PasteConfirm>.
  PASTE_CONFIRMATION: 1,
  // If the user selects "no" to the paste, we display a "Sorry" view with a
  // button to call reset(). This is <PasteApology>.
  PASTE_APOLOGY: 2,
  // If the prior year has $0 earnings, we ask the user to confirm if it's
  // accurate or not yet recorded. This is <ZeroEarningsConfirm>.
  ZERO_EARNINGS_CONFIRM: 3,
  // If the user selects "yes", we then prompt them to enter their age. This
  // is <AgeRequest>.
  AGE_REQUEST: 4,
  // After entering an age, we prompt the user to enter their spouse's
  // data if they so choose.
  SPOUSE_QUESTION: 5,
} as const;
let mode: number = Mode.INITIAL;

// Compute the current step for the progress indicator (1-4)
// Step 1: Enter Data, Step 2: Verify, Step 3: Birthdate, Step 4: Results
$: currentStep = (() => {
  if (mode === Mode.INITIAL) return 1;
  if (mode === Mode.PASTE_CONFIRMATION || mode === Mode.ZERO_EARNINGS_CONFIRM) return 2;
  if (mode === Mode.AGE_REQUEST) return 3;
  if (mode === Mode.SPOUSE_QUESTION) return 5; // All steps complete (shows all checkmarks)
  return 1; // Default (including PASTE_APOLOGY)
})();

// Show "results ready" message during spouse question
$: showResultsReady = mode === Mode.SPOUSE_QUESTION;

// Whether to show the progress indicator (hide during error states only)
$: showProgress = mode !== Mode.PASTE_APOLOGY;

// Show two-row mode when entering spouse data
$: showSpouseRow = !isRecipient;

// Get the recipient's name for the progress indicator
$: recipientName = $recipient?.name || 'Self';

// The flow supports data entry for two people. The first person is always
// "recipient", set via the recipient store. The second person is "spouse",
// set via the spouse store. If the user chooses to enter data for their spouse,
// at that time isRecipient is set to false and the flow is repeated for
// the spouse.
let isRecipient: boolean = true;
let allowSpouseFlow: boolean = true;

let recipientBirthdateFromHash: Birthdate | null = null;
let spouseBirthdateFromHash: Birthdate | null = null;
let recipientNameFromHash: string | null = null;
let spouseNameFromHash: string | null = null;

$: allowSpouseFlow = ($activeIntegration?.maxHouseholdMembers ?? 2) > 1;

// The sponsor shows on the first person's entry screen, never to
// partner-integration visitors (as in the report). The page is prerendered
// without an integration, so an integration visitor sees it until the
// integration is read on mount.
$: showSponsor = isRecipient && !$activeIntegration;

let spouseName: string = 'Spouse';

// Track the year with ambiguous $0 earnings that needs confirmation
let zeroEarningsYear: number | null = null;

/**
 * Find the first earnings record with $0 for the prior year that isn't already
 * marked as incomplete. Returns the year if found, null otherwise.
 */
function findAmbiguousZeroYear(records: ReadonlyArray<EarningRecord>): number | null {
  const priorYear = constants.CURRENT_YEAR - 1;
  for (const record of records) {
    if (
      record.year === priorYear &&
      record.taxedEarnings.value() === 0 &&
      !record.incomplete
    ) {
      return record.year;
    }
  }
  return null;
}

onMount(() => {
  // Reset everything, especially the stores.
  mode = Mode.INITIAL;
  isRecipient = true;
  spouseName = 'Spouse';
  recipient.set(null);
  spouse.set(null);
  isDemo.set(false);

  // Check for URL parameters using UrlParams class
  const urlParams = new UrlParams();
  recipientBirthdateFromHash = parseDob(urlParams.getRecipientDob());
  spouseBirthdateFromHash = parseDob(urlParams.getSpouseDob());
  recipientNameFromHash = urlParams.getRecipientName();
  spouseNameFromHash = urlParams.getSpouseName();
  if (
    hydrateFromUrl &&
    (urlParams.hasValidRecipientParams() ||
      urlParams.hasValidRecipientEarnings())
  ) {
    handleHashPaste(urlParams);
  } else {
    // Track flow started for non-hash users
    browser && posthog.capture('Paste Flow: Started', { is_spouse_entry: false });
  }
});


function handleHashPaste(urlParams: UrlParams = new UrlParams()) {
  // Check for earnings-based parameters first (more detailed than PIA)
  let recipient1: Recipient | null = null;
  if (urlParams.hasValidRecipientEarnings()) {
    const earnings = urlParams.getRecipientEarnings();
    const dob = urlParams.getRecipientDob();
    const name = urlParams.getRecipientName();
    recipient1 = parseRecipientFromEarnings(earnings, dob, name);
  } else if (urlParams.hasValidRecipientParams()) {
    // Fall back to PIA-based parameters
    const recipientParams = urlParams.getRecipientParams();
    recipient1 = parseRecipient(
      recipientParams.pia,
      recipientParams.dob,
      recipientParams.name
    );
  }

  // Check for spouse parameters
  let recipient2: Recipient | null = null;
  if (urlParams.hasValidSpouseEarnings()) {
    const earnings = urlParams.getSpouseEarnings();
    const dob = urlParams.getSpouseDob();
    const name = urlParams.getSpouseName();
    recipient2 = parseRecipientFromEarnings(earnings, dob, name, 'Spouse');
  } else if (urlParams.hasValidSpouseParams()) {
    const spouseParams = urlParams.getSpouseParams();
    recipient2 = parseRecipient(
      spouseParams.pia,
      spouseParams.dob,
      spouseParams.name,
      'Spouse'
    );
  }

  if (recipient1) {
    if (recipient2) {
      recipient1.markFirst();
      recipient2.markSecond();
      spouse.set(recipient2);
    }
    recipient.set(recipient1);
    // Let the app know we're done.
    browser && posthog.capture('Hash Pasted', {
      has_spouse: recipient2 !== null,
      has_earnings: urlParams.hasValidRecipientEarnings() || urlParams.hasValidSpouseEarnings(),
    });
    ondone?.();
  }
}

/**
 * Handle the user selecting a demo record. There is no confirmation step
 * for demo records, since the user isn't actually entering data.
 */
function handleDemo(detail: {
  recipient: Recipient;
  spouse: Recipient | null;
  demoType?: string;
}) {
  if (detail.spouse !== null) {
    detail.recipient.markFirst();
    detail.spouse.markSecond();
    spouse.set(detail.spouse);
  }
  recipient.set(detail.recipient);
  // The report labels itself as sample data and leaves out the confirmation
  // that protects a user's own data.
  isDemo.set(true);

  // Notify that user has started (demo skips paste flow entirely)
  onStarted?.();

  // Let the app know we're done.
  browser && posthog.capture('Demo Loaded', {
    demo_type: detail.demoType || 'average_earner_couple',
    has_spouse: detail.spouse !== null,
  });
  ondone?.();
}

/**
 * Handle the user pasting their earnings record. We display a confirmation
 * step, and then prompt for age.
 */
function handlePaste(detail: { recipient: Recipient; source: EntrySource }) {
  if (isRecipient) {
    recipient.set(detail.recipient);
  } else {
    $recipient!.markFirst();
    detail.recipient.markSecond();
    detail.recipient.name = spouseName;
    spouse.set(detail.recipient);
  }

  // Track successful parse
  browser &&
    posthog.capture(
      PASTE_FLOW_EVENTS.parseSuccess,
      parseSuccessProperties(detail.recipient, !isRecipient, detail.source)
    );

  // Notify that user has started entering data (no longer showing initial prompt)
  onStarted?.();

  if (detail.recipient.isPiaOnly) {
    // If the user only pasted their PIA, we skip the confirmation step.
    mode = Mode.AGE_REQUEST;
  } else {
    mode = Mode.PASTE_CONFIRMATION;
  }
}

/**
 * Handle the user confirming their earnings record. Check for ambiguous $0
 * earnings, otherwise prompt for age.
 */
function handleConfirm() {
  browser && posthog.capture('Paste Flow: Data Confirmed', {
    is_spouse_entry: !isRecipient,
  });

  const records = isRecipient
    ? $recipient!.earningsRecords
    : $spouse!.earningsRecords;

  zeroEarningsYear = findAmbiguousZeroYear(records);
  if (zeroEarningsYear !== null) {
    browser && posthog.capture('Paste Flow: Zero Earnings Check', {
      is_spouse_entry: !isRecipient,
      year: zeroEarningsYear,
    });
    mode = Mode.ZERO_EARNINGS_CONFIRM;
  } else {
    mode = Mode.AGE_REQUEST;
  }
}

/**
 * Handle the user declining their earnings record. We display a "Sorry"
 * message and a button to reset.
 */
function handleDecline() {
  browser && posthog.capture('Paste Flow: Data Rejected', {
    is_spouse_entry: !isRecipient,
  });
  mode = Mode.PASTE_APOLOGY;
}

/**
 * Handle the user confirming whether their $0 earnings are accurate or not
 * yet recorded. If incomplete, mark the record as such.
 */
function handleZeroEarningsConfirm(incomplete: boolean) {
  if (incomplete && zeroEarningsYear !== null) {
    const records = isRecipient
      ? $recipient!.earningsRecords
      : $spouse!.earningsRecords;

    // Find and mark the record as incomplete
    for (const record of records) {
      if (record.year === zeroEarningsYear) {
        record.incomplete = true;
        break;
      }
    }
  }

  // Reset and proceed to age request
  zeroEarningsYear = null;
  mode = Mode.AGE_REQUEST;
}

/**
 * Handle the user clicking the reset button. We go back to the initial
 * state.
 */
function handleReset() {
  mode = Mode.INITIAL;
}

/**
 * Handle the user submitting their age. We're done!
 */
function handleAgeSubmit(detail: { birthdate: Birthdate }) {
  browser && posthog.capture('Paste Flow: Birthdate Entered', {
    is_spouse_entry: !isRecipient,
  });

  if (isRecipient) {
    $recipient!.birthdate = detail.birthdate;
    if (!allowSpouseFlow) {
      if (recipientNameFromHash) {
        $recipient!.name = recipientNameFromHash;
      }
      browser && posthog.capture('Pasted', {
        record_count: $recipient!.earningsRecords.length,
        is_pia_only: $recipient!.isPiaOnly,
      });
      ondone?.();
      return;
    }
  } else {
    $spouse!.birthdate = detail.birthdate;
    browser && posthog.capture('Pasted with spousal', {
      record_count_recipient: $recipient!.earningsRecords.length,
      record_count_spouse: $spouse!.earningsRecords.length,
      recipient_is_pia_only: $recipient!.isPiaOnly,
      spouse_is_pia_only: $spouse!.isPiaOnly,
    });
    // Let the app know we're done.
    ondone?.();
    return;
  }

  browser && posthog.capture('Paste Flow: Spouse Question Shown');
  mode = Mode.SPOUSE_QUESTION;
}

/**
 * Handle the user responding to the spouse question. If they have a spouse,
 * we repeat the flow for the spouse. If not, we're done!
 */
function handleSpouseQuestion(detail: {
  spouse: boolean;
  name: string;
  spousename?: string;
}) {
  $recipient!.name = detail.name;
  if (detail.spouse) {
    browser && posthog.capture('Paste Flow: Couple Selected');
    // Mark the recipient as first. Spouse will be marked second later.
    isRecipient = false;
    spouseName = detail.spousename;
    // Track flow started for spouse entry
    browser && posthog.capture('Paste Flow: Started', { is_spouse_entry: true });
    mode = Mode.INITIAL;
  } else {
    browser && posthog.capture('Paste Flow: Single Selected');
    browser && posthog.capture('Pasted', {
      record_count: $recipient!.earningsRecords.length,
      is_pia_only: $recipient!.isPiaOnly,
    });
    // Let the app know we're done.
    ondone?.();
  }
}
</script>

<div>
  {#if showProgress}
    <ProgressIndicator
      {currentStep}
      {recipientName}
      {spouseName}
      {showSpouseRow}
    />
    {#if showResultsReady}
      <p class="results-ready">Your results are ready! Optionally add spouse data below.</p>
    {/if}
  {/if}
  {#if mode === Mode.INITIAL}
    {#if showSponsor}
      <div class="startChoices">
        <DemoData ondemo={handleDemo} paired />
        <CalculatorLandingSponsor layout="card" />
      </div>
    {:else if isRecipient}
      <DemoData ondemo={handleDemo} />
    {/if}
    <PastePrompt onpaste={handlePaste} isSpouse={!isRecipient} name={isRecipient ? '' : spouseName} />
    {#if showSponsor}
      <!-- After the instructions so the task comes first on phones, the only
           screens that show this line. -->
      <CalculatorLandingSponsor layout="line" />
    {/if}
  {:else if mode === Mode.PASTE_CONFIRMATION}
    <PasteConfirm
      onconfirm={handleConfirm}
      ondecline={handleDecline}
      earningsRecords={isRecipient ? $recipient.earningsRecords : $spouse.earningsRecords}
      name={isRecipient ? '' : spouseName}
    />
  {:else if mode === Mode.PASTE_APOLOGY}
    <PasteApology onreset={handleReset} />
  {:else if mode === Mode.ZERO_EARNINGS_CONFIRM && zeroEarningsYear !== null}
    <ZeroEarningsConfirm
      year={zeroEarningsYear}
      onconfirm={handleZeroEarningsConfirm}
      name={isRecipient ? '' : spouseName}
    />
  {:else if mode === Mode.AGE_REQUEST}
    <AgeRequest
      birthdate={isRecipient
        ? recipientBirthdateFromHash
        : spouseBirthdateFromHash}
      name={isRecipient ? '' : spouseName}
      onsubmit={handleAgeSubmit}
    />
  {:else if allowSpouseFlow && mode === Mode.SPOUSE_QUESTION}
    <SpouseQuestion
      selfname={recipientNameFromHash || "Self"}
      spousename={spouseNameFromHash || "Spouse"}
      onresponse={handleSpouseQuestion}
    />
  {/if}
</div>

<style>
  /* Demo and sponsor cards side by side, as wide as the paste card. */
  .startChoices {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 1em;
    max-width: min(700px, 90%);
    margin: 1.5em auto 2em auto;
  }

  /* Phones hide the sponsor card (it becomes a line at the bottom), so
     the demo card alone keeps its usual width. */
  @media screen and (max-width: 700px) {
    .startChoices {
      grid-template-columns: 1fr;
      max-width: min(480px, 90%);
    }
  }

  .results-ready {
    text-align: center;
    color: light-dark(#2d6a2d, #91d18e);
    font-size: 14px;
    margin: -0.5em 0 1em 0;
    padding: 8px 16px;
    background: var(--color-green-panel);
    border-radius: 6px;
    max-width: 400px;
    margin-left: auto;
    margin-right: auto;
  }
</style>
