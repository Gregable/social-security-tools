<!--
  @component
  @name DemoData
  @description
    A component that allows the user to load demo data in lieu of pasting their
    own earnings record.

  @example
    <DemoData ondemo={handleDemo} />

  @props
    ondemo: Called when the user selects a demo record. The argument contains
      { recipient: Recipient, spouse: ?Recipient } with parsed earning records
      and birthdates.
    paired: Whether the card sits in a row beside another card.

-->

<script lang="ts">
import { Birthdate } from '#lib/birthday.ts';
import { CURRENT_YEAR } from '#lib/constants.ts';
import { EarningRecord } from '#lib/earning-record.ts';
import demoPaste from '#lib/pastes/averagepaste.txt?raw';
import demoSpousePaste from '#lib/pastes/averagepaste-spouse.txt?raw';
import { Recipient } from '#lib/recipient.ts';
import { parsePaste } from '#lib/ssa-parse.ts';

export let ondemo:
  | ((detail: { recipient: Recipient; spouse: Recipient | null; demoType?: string }) => void)
  | undefined = undefined;

/** Sits in a row beside another card, which sets its width. */
export let paired = false;

/**
 * Repeats the last year's earnings through last year, so that a sample record
 * reads as someone still working however old the sample is.
 */
function throughLastYear(records: EarningRecord[]): EarningRecord[] {
  const last = records[records.length - 1];
  const missingYears = Math.max(0, CURRENT_YEAR - 1 - last.year);
  return [
    ...records,
    ...Array.from(
      { length: missingYears },
      (_, i) => new EarningRecord({ ...last, year: last.year + 1 + i })
    ),
  ];
}

function loadDemoData() {
  // All of the demo birthdays are on the 2nd of the month. This is to
  // make their filing date math as simple as possible. If you are born on
  // the 2nd, then you attain an age on the 1st and are that age through
  // the entire same month that you are born.
  const recipient = new Recipient();
  recipient.earningsRecords = throughLastYear(parsePaste(demoPaste));
  recipient.birthdate = Birthdate.FromYMD(1965, 6, 2);
  recipient.name = 'Alex';

  const spouse = new Recipient();
  spouse.earningsRecords = parsePaste(demoSpousePaste);
  spouse.birthdate = Birthdate.FromYMD(1966, 3, 2);
  spouse.name = 'Chris';

  ondemo?.({
    recipient,
    spouse,
    demoType: 'average_earner_couple',
  });
}
</script>

<div class="demoCard" class:paired>
  <div class="demoContent">
    <h3>Just exploring?</h3>
    <p class="demoDescription">
      Try the calculator with sample data to see how it works.
    </p>
    <button on:click={loadDemoData}>Try the Demo</button>
  </div>
</div>

<style>
  .demoCard {
    margin: 1.5em auto 2em auto;
    max-width: min(480px, 90%);
    background: var(--color-panel);
    border: 2px solid var(--color-teal-line);
    border-radius: 12px;
    padding: 1.5em;
  }

  .demoCard.paired {
    margin: 0;
    max-width: none;
  }

  .demoContent {
    text-align: center;
  }

  .demoContent h3 {
    margin: 0 0 0.5em 0;
    color: var(--color-teal-text);
    font-size: 1.25em;
  }

  .demoDescription {
    margin: 0 0 1em 0;
    color: var(--color-heading);
    line-height: 1.4;
  }

  button {
    border: 0 none;
    border-radius: 36px;
    color: var(--color-on-solid);
    padding: 12px 32px;
    cursor: pointer;
    background: var(--color-teal-solid);
    font-size: 18px;
    font-weight: 500;
    transition: background 0.2s;
  }

  button:hover {
    background: light-dark(#2c5f72, #1c7992);
  }

  /** Desktop **/
  @media screen and (min-width: 1025px) {
    .demoCard {
      font-size: 18px;
    }
  }

  /** Ipad **/
  @media screen and (min-width: 411px) and (max-width: 1024px) {
    .demoCard {
      font-size: 16px;
    }
  }

  /** iPhone */
  @media screen and (max-width: 410px) {
    .demoCard {
      font-size: 14px;
      padding: 1em;
    }
    button {
      padding: 10px 24px;
      font-size: 16px;
    }
  }
</style>
