<!--
  @component
  @name PastePrompt
  @description
    Walks the user through copying their earnings record from ssa.gov and
    pasting it, with copy instructions for touch screens or keyboards (Cmd+A
    or Ctrl+A). A "Paste from clipboard" button above the paste box fills it
    where the browser allows; that button sends its own "Paste Flow: Clipboard
    Read" event. Also offers PIA entry and, for a spouse, a skip option.
    A paste that fails to parse is replaced, in the paste box's place, by a
    generic error or, when it is recognizably the my Social Security home
    page, a link to the earnings record instead; a reset button brings the
    box back.
    Sends "Paste Flow:" link, help, parse-failure and reset events
    (see #lib/analytics/paste-flow.ts).

  @example
    <PastePrompt onpaste={handlePaste} isSpouse={false} name="" />

  @prop onpaste - Called with { recipient: Recipient, source: EntrySource }
    after a successful paste, a PIA entry, or a skip (PIA = $0).
  @prop copyInstructions - 'auto' (default) picks touch or keyboard copy
    instructions in CSS; 'touch' or 'keyboard' force one, for stories.
-->

<script lang="ts">
import posthog from 'posthog-js';
import { onMount, tick } from 'svelte';
import { browser } from '$app/env';
import {
  type EntrySource,
  failedPasteProperties,
  nextFailureState,
  PASTE_FLOW_EVENTS,
  type PasteFlowHelpSection,
  type PasteFlowLink,
  type PasteSource,
  selectAllShortcut,
} from '#lib/analytics/paste-flow.ts';
import ClipboardPasteButton from '#lib/components/ClipboardPasteButton.svelte';
import Expando from '#lib/components/Expando.svelte';
import EarningsRecordLinkImage from '#lib/images/earnings-record-link.png';
import { Money } from '#lib/money.ts';
import { Recipient } from '#lib/recipient.ts';
import { parsePaste } from '#lib/ssa-parse.ts';
import { detectWrongSsaPage, type WrongSsaPage } from '#lib/wrong-ssa-page.ts';
import CopyPasteDemoMp4 from '#lib/videos/copy-paste-demo.mp4';
import CopyPasteDemoPoster from '#lib/videos/copy-paste-demo-poster.jpg';

// Called with the new Recipient, and how it was entered, after a successful
// paste, a PIA entry, or a skip.
export let onpaste:
  | ((detail: { recipient: Recipient; source: EntrySource }) => void)
  | undefined = undefined;

// Whether we're entering data for a spouse: shows the skip option and tags
// analytics events with is_spouse_entry.
export let isSpouse: boolean = false;

// Name of the person we're entering data for (used in headings when isSpouse is true)
export let name: string = '';

// Which copy instructions to show; see the @prop note above.
export let copyInstructions: 'auto' | 'touch' | 'keyboard' = 'auto';

let pasteContents: string = '';
// How pasteContents got there: the clipboard button sets it before filling
// the box, and any edit in the box sets it back.
let pasteSource: PasteSource = 'paste_box';
let pasteError: boolean = false;
// The ssa.gov page a failed paste was recognized as, or null. Read only while
// pasteError is set, to pick the error message.
let wrongPage: WrongSsaPage | null = null;
let pasteBox: HTMLTextAreaElement | undefined;
let resetButton: HTMLButtonElement | undefined;
let failureReported: boolean = false;

// Touch vs keyboard instructions are chosen in CSS so they are right on first
// paint. Only the Cmd/Ctrl label needs the browser, which prerendering lacks,
// so it starts as Ctrl+A and is refined on mount (a same-length swap).
let shortcut: 'Cmd+A' | 'Ctrl+A' = 'Ctrl+A';
onMount(() => {
  shortcut = selectAllShortcut(navigator.platform);
});

function trackLink(link: PasteFlowLink) {
  if (!browser) return;
  posthog.capture(PASTE_FLOW_EVENTS.linkClicked, { link, is_spouse_entry: isSpouse });
}

function trackHelp(section: PasteFlowHelpSection, expanded: boolean) {
  if (!browser || !expanded) return;
  posthog.capture(PASTE_FLOW_EVENTS.helpExpanded, { section, is_spouse_entry: isSpouse });
}

function reportOutcome(outcome: 'empty' | 'failed' | 'parsed', contents: string) {
  // Parsing reruns on every edit; nextFailureState reports only the first
  // failure of each attempt.
  const next = nextFailureState(failureReported, outcome);
  failureReported = next.reported;
  if (next.report && browser) {
    posthog.capture(
      PASTE_FLOW_EVENTS.parseFailed,
      failedPasteProperties(contents, isSpouse, pasteSource)
    );
  }
}

function parsePasteContents(contents: string) {
  if (contents === '') {
    pasteError = false;
    wrongPage = null;
    reportOutcome('empty', contents);
    return;
  }
  const records = parsePaste(contents);
  if (records.length > 0) {
    reportOutcome('parsed', contents);
    let recipient: Recipient = new Recipient();
    recipient.earningsRecords = records;

    onpaste?.({
      recipient: recipient,
      source: pasteSource,
    });
  } else {
    reportOutcome('failed', contents);
    wrongPage = detectWrongSsaPage(contents);
    pasteError = true;
    // The error replaces the focused paste box, so hand focus to its button.
    tick().then(() => resetButton?.focus());
  }
}

function pasteFromClipboard(text: string) {
  pasteSource = 'clipboard_button';
  pasteContents = text;
}

async function resetPaste() {
  if (browser) {
    posthog.capture(PASTE_FLOW_EVENTS.pasteReset, {
      wrong_page: wrongPage,
      is_spouse_entry: isSpouse,
    });
  }
  pasteContents = '';
  await tick();
  pasteBox?.focus();
}
$: parsePasteContents(pasteContents);

let piaInput: number | null = null;
let piaDisabled: boolean = true;
function piaEntry() {
  if (piaInput === null) return;

  let recipient: Recipient = new Recipient();
  recipient.setPia(Money.from(piaInput));

  onpaste?.({
    recipient: recipient,
    source: 'pia_entry',
  });
}
$: piaDisabled = (() => {
  if (piaInput === null) return true;
  return piaInput < 0;
})();

function skipEarnings() {
  let recipient: Recipient = new Recipient();
  recipient.setPia(Money.from(0));
  onpaste?.({ recipient: recipient, source: 'skip' });
}
</script>

<div
  class="pastePrompt"
  class:forceTouch={copyInstructions === 'touch'}
  class:forceKeyboard={copyInstructions === 'keyboard'}
>
  <div class="pasteCard">
    <h3>{name ? `Use ${name}'s SSA.gov Data` : 'Use Your SSA.gov Data'}</h3>
    <p class="subtitle">For personalized benefit estimates</p>
    <ol class="steps">
    <li>
      <strong>Sign in</strong> to
      <a
        target="_blank"
        href="https://www.ssa.gov/myaccount/"
        on:click={() => trackLink('ssa_sign_in')}>ssa.gov</a
      >
      <span class="muted">({name ? `${name} may need to create an account` : 'you may need to create an account'})</span>
    </li>
    <li>
      <strong>Open {name ? `${name}'s` : 'your'} earnings record</strong> &mdash;
      <a
        href="https://secure.ssa.gov/ec2/eligibility-earnings-ui/earnings-record"
        target="_blank"
        on:click={() => trackLink('ssa_earnings_record')}>direct link</a
      >
      <Expando
        variant="inline"
        collapsedText="or find it manually"
        expandedText="Hide"
        ontoggle={(expanded) => trackHelp('find_manually', expanded)}
      >
        <p class="expandoHint">Look for <em>"Review your full earnings record now"</em> under Eligibility and Earnings</p>
        <img
          src={EarningsRecordLinkImage}
          alt="Screenshot of the link to the earnings record on ssa.gov."
          width="991"
          height="568"
          class="fit-image"
        />
      </Expando>
    </li>
    <li>
      <strong>Copy the table</strong> &mdash;
      <span class="touchOnly"
        >press and hold on the table, drag the handles to cover every row, then
        tap Copy</span
      ><span class="keyboardOnly">Select All ({shortcut}) works great</span>
      <Expando
        variant="inline"
        collapsedText="See example"
        expandedText="Hide"
        ontoggle={(expanded) => trackHelp('copy_example', expanded)}
      >
        <video
          autoplay
          playsinline
          loop
          muted
          disableRemotePlayback
          poster={CopyPasteDemoPoster}
          title="Animation showing a user copying a social security earnings record from ssa.gov."
        >
          <source src={CopyPasteDemoMp4} type="video/mp4" />
        </video>
      </Expando>
    </li>
    <li>
      <strong>Come back to this tab and paste below</strong><span
        class="touchOnly">{' '}&mdash; press and hold the box, then tap Paste</span
      >
    </li>
  </ol>
  <div class="pasteArea">
    <div>
      <div class="privateDataNotice">
        <span class="lockIcon">&#x1f512;</span>
        <span>100% private — your data never leaves your device.</span>
        <a href="/guides/privacy" class="learnMore">Learn more</a>
      </div>
      {#if pasteError}
        <div class="pasteError" role="alert">
          {#if wrongPage === 'my_ssa_home'}
            <p>
              <span class="warningIcon" aria-hidden="true">&#x26A0;</span>
              This looks like the my Social Security home page, not {name
                ? `${name}'s`
                : 'your'} earnings record. Open the
              <a
                href="https://secure.ssa.gov/ec2/eligibility-earnings-ui/earnings-record"
                target="_blank"
                on:click={() => trackLink('wrong_page_earnings_record')}
                >earnings record</a
              > (the <em>"Review your full earnings record now"</em> link on
              that page), copy that page, and paste it here.
            </p>
          {:else}
            <p>
              <span class="warningIcon" aria-hidden="true">&#x26A0;</span>
              We couldn't read an earnings record from what you pasted. Make
              sure you copied the whole table, then try again.
              <a
                href="/guides/earnings-record-paste"
                target="_blank"
                on:click={() => trackLink('paste_help_guide')}
                >Additional help</a
              >
            </p>
          {/if}
          <button
            class="resetButton"
            bind:this={resetButton}
            on:click={resetPaste}>Clear and try again</button
          >
        </div>
      {:else}
        <ClipboardPasteButton ontext={pasteFromClipboard} {isSpouse} />
        <textarea
          wrap="soft"
          placeholder={'Paste your earnings record here'}
          bind:this={pasteBox}
          bind:value={pasteContents}
          on:input={() => (pasteSource = 'paste_box')}
        ></textarea>
      {/if}
    </div>
  </div>
  </div>

  {#if isSpouse}
    <div class="skipEarnings">
      <p>
        If {name || 'this person'} has no earnings history, or you just want a quick
        estimate for now, you can skip this step and assume no earnings.
      </p>
      <button class="skipButton" on:click={skipEarnings}>
        Skip - Assume No Earnings
      </button>
    </div>
  {/if}

  <Expando
    variant="section"
    collapsedText="Alternative data entry options"
    expandedText="Alternative data entry options"
    ontoggle={(expanded) => trackHelp('alternatives', expanded)}
  >
    <div class="expandoContents">
      <h4>Enter Primary Insurance Amount (PIA)</h4>
      <p>
        If you already know {name ? `${name}'s` : 'your'} PIA at Full Retirement Age, enter it here.
        Note: Without the earnings record, the calculator cannot show future earnings effects.
      </p>
      <div class="piaEntry">
        <label for="piaInput">Primary Insurance Amount: </label>
        <div>
          $<input
            id="piaInput"
            class="piaInput"
            type="number"
            min="0"
            bind:value={piaInput}
          />
        </div>
        <button on:click={piaEntry} disabled={piaDisabled}>
          <ico>&#10003;</ico> Submit
        </button>
      </div>

      <h4>Alternative Paste Formats</h4>
      <p>The paste box also accepts:</p>
      <ul>
        <li>Spreadsheet data (year in first column, earnings in second)</li>
        <li>Social Security Statement (less accurate due to grouped years)</li>
      </ul>
    </div>
  </Expando>
</div>

<style>
  .pastePrompt {
    margin: auto;
    max-width: min(700px, 90%);
  }

  .pasteCard {
    background: var(--color-panel);
    border: 1px solid var(--color-line);
    border-radius: 12px;
    padding: 1.5em;
    margin-bottom: 1.5em;
  }

  .pasteCard h3 {
    margin: 0 0 0.25em 0;
    color: var(--color-teal-text);
    text-align: center;
  }

  .subtitle {
    text-align: center;
    color: var(--color-text-muted);
    margin: 0 0 1.25em 0;
    font-size: 0.95em;
  }

  .muted {
    color: var(--color-text-faint);
    font-size: 0.9em;
  }

  /* Touch vs keyboard copy instructions, decided by the primary pointer so
     the right text is in the prerendered page; the force classes override it
     for stories. */
  .touchOnly {
    display: none;
  }

  @media (pointer: coarse) {
    .pastePrompt:not(.forceKeyboard) .touchOnly {
      display: inline;
    }
    .pastePrompt:not(.forceKeyboard) .keyboardOnly {
      display: none;
    }
  }

  .forceTouch .touchOnly {
    display: inline;
  }

  .forceTouch .keyboardOnly {
    display: none;
  }

  .fit-image {
    width: 100%;
    height: auto;
  }

  .expandoHint {
    margin: 0.5em 0;
    font-size: 0.95em;
    color: var(--color-text-soft);
  }

  /* Styled numbered steps */
  ol.steps {
    list-style: none;
    padding: 0;
    counter-reset: step-counter;
  }

  ol.steps li {
    counter-increment: step-counter;
    margin: 1.25em 0;
    padding-left: 2.5em;
    position: relative;
    line-height: 1.5;
  }

  ol.steps li strong {
    color: var(--color-teal-text);
  }

  ol.steps li::before {
    content: counter(step-counter);
    position: absolute;
    left: 0;
    top: 0;
    width: 1.75em;
    height: 1.75em;
    background: var(--color-teal-solid);
    color: var(--color-on-solid);
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 0.9em;
    font-weight: 600;
  }

  ol.steps a {
    color: var(--color-teal-text-bright);
    font-weight: 500;
  }

  ol.steps a:hover {
    color: var(--color-teal-text);
  }

  .pasteArea {
    max-width: 480px;
    margin: 1.5em auto 0 auto;
    padding: 0;
    width: 100%;
    font-size: 14px;
  }

  /* Takes the paste box's place, at least as tall, so the eye stays put. */
  .pasteError {
    min-height: 100px;
    border: 2px solid light-dark(#d97706, #c97321);
    border-radius: 8px;
    padding: 12px;
    background: var(--color-amber-panel);
    box-sizing: border-box;
    font-size: 16px;
    text-align: center;
  }

  .pasteError p {
    margin: 0 0 8px 0;
  }

  .warningIcon {
    color: light-dark(#d97706, #f5ab70);
    margin-right: 4px;
  }

  .resetButton {
    padding: 6px 16px;
  }

  textarea {
    width: 100%;
    height: 100px;
    resize: none;
    border: 2px dashed var(--color-teal-line);
    border-radius: 8px;
    margin: 0;
    padding: 12px;
    /* 16px or larger stops iOS Safari from zooming in when the box is tapped. */
    font-size: 16px;
    background: var(--color-page);
    box-sizing: border-box;
  }

  textarea:focus {
    outline: none;
    border-color: light-dark(#2c5f72, #6195a9);
    background: var(--color-panel);
  }

  textarea::placeholder {
    text-align: center;
    color: var(--color-text-faint);
    padding-top: 30px;
  }

  .lockIcon {
    font-size: 16px;
    margin-right: 6px;
  }

  .privateDataNotice {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-wrap: wrap;
    gap: 4px;
    margin-bottom: 12px;
    padding: 8px 12px;
    background: var(--color-green-panel);
    border-radius: 6px;
    font-size: 0.85em;
    color: light-dark(#2d6a2d, #91d18e);
  }

  .privateDataNotice .learnMore {
    color: light-dark(#2d6a2d, #91d18e);
    text-decoration: underline;
    margin-left: 4px;
  }

  .privateDataNotice .learnMore:hover {
    color: light-dark(#1d4a1d, #9ccd99);
  }

  video {
    width: 100%;
    aspect-ratio: 576 / 294;
    border-radius: 4px;
  }

  .expandoContents {
    margin: 1em;
  }

  .expandoContents h4 {
    margin: 1.5em 0 0.5em 0;
    color: var(--color-teal-text);
  }

  .expandoContents h4:first-child {
    margin-top: 0;
  }

  .piaEntry {
    margin: 0.5em 0;
  }

  .piaInput {
    margin-left: 4px;
    font-size: 18px;
    max-width: 5em;
  }

  /* Hide the arrows from number inputs. */
  input::-webkit-outer-spin-button,
  input::-webkit-inner-spin-button {
    -webkit-appearance: none;
    margin: 0;
  }

  button {
    background: var(--color-green-solid);
    border: 0 none;
    border-radius: 36px;
    color: var(--color-on-solid);
    font-size: 14px;
    padding: 2px 0px;
    margin: 5px 0px;
    min-width: 90px;
    cursor: pointer;
  }

  button:disabled,
  button:disabled:hover {
    background: light-dark(#ccc, #404040);
    cursor: not-allowed;
  }

  button:hover {
    background: var(--color-green-solid-strong);
  }

  button ico {
    font-weight: bold;
    font-size: 22px;
    vertical-align: middle;
  }

  .skipEarnings {
    max-width: 480px;
    margin: 1.5em auto;
    padding: 15px 20px;
    background: var(--color-panel);
    border: 1px solid var(--color-line);
    border-radius: 8px;
    text-align: center;
  }

  .skipEarnings p {
    margin: 0 0 12px 0;
    color: var(--color-text-soft);
    font-size: 14px;
  }

  .skipButton {
    background: var(--color-teal-solid);
    padding: 8px 20px;
  }

  .skipButton:hover {
    background: light-dark(#4a6d7e, #217191);
  }

  /** Desktop **/
  @media screen and (min-width: 1025px) {
    .pastePrompt {
      font-size: 18px;
    }
  }

  /** Ipad **/
  @media screen and (min-width: 411px) and (max-width: 1024px) {
    .pastePrompt {
      font-size: 16px;
    }
  }

  /** iPhone */
  @media screen and (max-width: 410px) {
    .pastePrompt {
      font-size: 14px;
    }
    .pasteCard {
      padding: 1em;
    }
    ol.steps li {
      padding-left: 2em;
    }
    ol.steps li::before {
      width: 1.5em;
      height: 1.5em;
      font-size: 0.8em;
    }
  }
</style>
