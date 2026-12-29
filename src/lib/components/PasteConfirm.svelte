<!--
  @component
  @name PasteConfirm
  @description
    A component that prompts the user to paste their earnings record or select
    from a list of demo records.

  @example
    <PasteConfirm on:confirm={handleConfirm} on:decline={handleDecline} />

  @events
    confirm: Fired if user confirms the earnings record correctly parsed.
    decline: Fired if user denies the earnings record correctly parsed.
-->

<script lang="ts">
import type { EarningRecord } from '#lib/earning-record.ts';

// Callback props for events
export let onconfirm: (() => void) | undefined = undefined;
export let ondecline: (() => void) | undefined = undefined;

export let earningsRecords: ReadonlyArray<EarningRecord> = [];

// Name of the person whose earnings record is being confirmed
export let name: string = '';
// Display the records in the same order as the SSA website: reverse
// chronological.
$: ssaSortedEarningsRecords = [...earningsRecords].sort((a, b) => b.year - a.year);

function hasEarningsRecordsWithMedicare() {
  return earningsRecords.some((r) => r.taxedMedicareEarnings.value() > 0);
}

function confirm() {
  onconfirm?.();
}
function decline() {
  ondecline?.();
}
</script>

<div>
  <div class="confirmation">
    <h3>{name ? `${name}'s Earnings Record` : 'Your Earnings Record'}</h3>
    <p class="summary">{earningsRecords.length} years of earnings</p>

    <button on:click={confirm} class="success">
      <ico>&#10003;</ico> Looks correct
    </button>
    <button on:click={decline} class="secondary">
      Try again
    </button>
  </div>

  <table>
    <thead>
      <tr>
        <th>Work Year</th>
        <th>Taxed Social Security Earnings</th>
        {#if hasEarningsRecordsWithMedicare()}
          <th> Taxed Medicare Earnings </th>
        {/if}
      </tr>
    </thead>
    <tbody>
      {#each ssaSortedEarningsRecords as earningRecord}
        <tr>
          <td>{earningRecord.year}</td>
          <td>
            {#if earningRecord.incomplete}
              <span> Not yet recorded </span>
            {:else}
              <span>{earningRecord.taxedEarnings.wholeDollars()}</span>
            {/if}
          </td>
          {#if hasEarningsRecordsWithMedicare()}
            <td>
              {#if earningRecord.incomplete}
                <span> Not yet recorded </span>
              {:else}
                <span>{earningRecord.taxedMedicareEarnings.wholeDollars()}</span>
              {/if}
            </td>
          {/if}
        </tr>
      {/each}
    </tbody>
  </table>
</div>

<style>
  .confirmation {
    text-align: center;
    font-size: 18px;
  }
  .confirmation h3 {
    margin-bottom: 0.25em;
    color: var(--color-teal-text);
  }
  .summary {
    margin: 0 0 1em 0;
    color: var(--color-text-muted);
  }
  button {
    border: 0 none;
    border-radius: 36px;
    color: var(--color-on-solid);
    font-size: 18px;
    padding: 8px 26px;
    margin: 0 10px;
    min-width: 110px;
    cursor: pointer;
  }
  button.success {
    background: var(--color-green-solid);
  }
  button.secondary {
    background: light-dark(#757575, #404040);
    font-size: 14px;
    padding: 6px 18px;
    min-width: 90px;
  }
  button.success:hover {
    background: var(--color-green-solid-strong);
  }
  button.secondary:hover {
    background: light-dark(#666, #525252);
  }
  button > ico {
    font-weight: bold;
    font-size: 22px;
  }

  /**
   * earnings-record table styles match the SSA.gov site so that the table looks
   * similar when pasted in. The reason for consistency is that we are asking
   * the user if we have entered the data correctly and making it a similar
   * style may help to visually verify the data.
   */
  table {
    margin: 50px auto;
    max-width: calc(min(600px, 100% - 20px));
    border: 1px solid var(--color-line);
    border-collapse: collapse;
    font-family: Arimo, sans-serif;
    font-size: 16px;
    line-height: 24px;
    color: var(--color-text-strong);
  }

  tr:nth-child(odd) {
    background-color: var(--color-panel);
  }

  th {
    background-color: var(--color-page);
    padding: 4px 10px;
    border-bottom: 3px solid var(--color-line-strong);
    font-weight: bold;
    line-height: 20px;
    box-sizing: border-box;
  }

  td:not(:last-child) {
    border-right: solid 1px var(--color-line);
  }

  td {
    padding: 4px 10px;
    vertical-align: top;
    line-height: 20px;
    margin: 0;
    box-sizing: border-box;
  }
</style>
