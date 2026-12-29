<script lang="ts">
  import RecipientName from "#lib/components/RecipientName.svelte";
  import type { Recipient } from "#lib/recipient.ts";

  export let recipient: Recipient;
  export let spouse: Recipient | null = null;

  const TARGET_ORIGIN = "https://owlplanner.streamlit.app";
  let recipientPia;
  let spousePia;
  let recipientPiaDollars: number | null = null;
  let userIdx = "";
  let linkUrl = `${TARGET_ORIGIN}/`;

  // Get PIA values for recipient and spouse
  $: recipientPia = $recipient?.pia()?.primaryInsuranceAmount();
  $: spousePia = $spouse?.pia()?.primaryInsuranceAmount();
  $: recipientPiaDollars = recipientPia.roundToDollar().value();
  $: userIdx = ($recipient?.name ?? "") || "0";
  $: linkUrl =
    recipientPiaDollars !== null
      ? `${TARGET_ORIGIN}/#from=ssa.tools&useridx=${encodeURIComponent(
          userIdx
        )}&pia=${encodeURIComponent(recipientPiaDollars.toString())}`
      : `${TARGET_ORIGIN}/`;
</script>

<div class="pageBreakAvoid">
  <h2>Owl Retirement Planner</h2>

  <div class="text">
    <p>
      Now that you have calculated your Social Security benefits, you can use
      this information with Owl Retirement Planner to optimize your retirement
      strategy.
    </p>

    <div class="pia-display">
      <h3>Primary Insurance Amount{spouse ? "s" : ""}</h3>

      <div class="pia-values">
        {#if recipientPia}
          <div class="pia-row">
            <span class="pia-label">
              <RecipientName r={$recipient} alwaysShowName apos
                >Your</RecipientName
              > PIA:
            </span>
            <span class="pia-value">
              {recipientPia.wholeDollars()}
            </span>
          </div>
        {/if}

        {#if spouse !== null && spousePia}
          <div class="pia-row">
            <span class="pia-label">
              <RecipientName r={$spouse} alwaysShowName apos /> PIA:
            </span>
            <span class="pia-value">
              {spousePia.wholeDollars()}
            </span>
          </div>
        {/if}
      </div>

      <p class="pia-note">
        The Primary Insurance Amount is your monthly benefit at full retirement
        age, before any early or delayed filing adjustments.
      </p>
    </div>
  </div>
</div>

<style>
  .pageBreakAvoid {
    page-break-inside: avoid;
  }

  .text {
    margin: 1rem 0;
  }

  .pia-display {
    background-color: var(--color-panel);
    border-left: 4px solid var(--color-blue-line-strong);
    padding: 1rem;
    margin: 1.5rem 0;
    border-radius: 4px;
  }

  .pia-display h3 {
    margin-top: 0;
    margin-bottom: 1rem;
    font-size: 1.2rem;
    color: var(--color-text);
  }

  .pia-values {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    margin-bottom: 1rem;
  }

  .pia-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 1.1rem;
  }

  .pia-label {
    font-weight: 500;
  }

  .pia-value {
    font-size: 1.3rem;
    font-weight: 600;
    color: var(--color-blue-text);
    font-family: "Courier New", monospace;
  }

  .pia-note {
    margin: 0;
    font-size: 0.9rem;
    color: var(--color-text-muted);
    font-style: italic;
    border-top: 1px solid var(--color-line);
    padding-top: 0.75rem;
  }
</style>
