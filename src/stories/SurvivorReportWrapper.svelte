<script lang="ts">
  import { higherEarningsThan } from '#lib/benefit-calculator.ts';
  import { Recipient } from '#lib/recipient.ts';
  import SurvivorReport from '#lib/components/SurvivorReport.svelte';

  export let recipient: Recipient;
  export let spouse: Recipient;

  function formatRecipientInfo(r: Recipient): string {
    const pia = r.pia().primaryInsuranceAmount();
    return `${r.name}: Born ${r.birthdate.layBirthdateString()}, PIA: ${pia.string()}`;
  }

  $: higherEarner = higherEarningsThan($recipient, $spouse) ? $recipient : $spouse;
  $: lowerEarner = higherEarningsThan($recipient, $spouse) ? $spouse : $recipient;
</script>

<div class="scenario-info">
  <strong>Scenario Info:</strong>
  <div class="recipient-row higher">
    Higher Earner: {formatRecipientInfo(higherEarner)}
  </div>
  <div class="recipient-row lower">
    Lower Earner: {formatRecipientInfo(lowerEarner)}
  </div>
</div>

<SurvivorReport {recipient} {spouse} />

<style>
  .scenario-info {
    padding: 1em;
    background: var(--color-panel);
    border-bottom: 1px solid var(--color-line);
    font-family: monospace;
    font-size: 14px;
    margin-bottom: 1em;
  }
  .recipient-row {
    margin-top: 0.5em;
  }
  .higher {
    color: light-dark(#bb4000, #fba67e);
  }
  .lower {
    color: var(--color-green-text);
  }
</style>
