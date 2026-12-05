<script lang="ts">
import posthog from 'posthog-js';
import { onMount } from 'svelte';
import type { RcpHousehold } from '$lib/integrations/retirement-chartplotter';
import {
  buildRcpMessage,
  loadRcpHandoff,
  type RcpHandoff,
  sendRcpEstimates,
} from '$lib/integrations/retirement-chartplotter-handoff';

let { household }: { household: RcpHousehold } = $props();

type Status = 'idle' | 'sending' | 'confirmed' | 'unconfirmed';

let handoff: RcpHandoff | null = $state(null);
let status: Status = $state('idle');

// Numbers each send; a result from an earlier one is ignored.
let sendCount = 0;

// Shown only when a hand-off was captured and this tab still has an open
// opener, checked once here; send() checks again.
onMount(() => {
  if (window.opener === null || window.opener.closed) return;
  handoff = loadRcpHandoff(window.sessionStorage);
});

// A "Sent" line would be stale once the estimates change, so they reset the
// status and supersede any send still waiting.
$effect(() => {
  void household;
  sendCount += 1;
  status = 'idle';
});

async function send(): Promise<void> {
  if (handoff === null) return;
  sendCount += 1;
  const thisSend = sendCount;
  status = 'sending';
  const confirmed = await deliver(handoff);
  if (thisSend !== sendCount) return;
  status = confirmed ? 'confirmed' : 'unconfirmed';
  posthog.capture('Integration: Sent', {
    integration_id: 'retirementchartplotter.com',
    confirmed,
  });
}

/** True once Chartplotter acknowledges; false on any failure. */
async function deliver(h: RcpHandoff): Promise<boolean> {
  const target = window.opener;
  if (target === null || target.closed) return false;
  try {
    return await sendRcpEstimates({
      target,
      handoff: h,
      message: buildRcpMessage(h, household),
      events: window,
    });
  } catch (e) {
    // Log only the error's name: the estimates hold birth dates and benefits.
    console.error(
      'Retirement Chartplotter hand-off failed:',
      e instanceof Error ? e.name : typeof e
    );
    return false;
  }
}
</script>

{#if handoff !== null}
  <div class="send">
    <div class="buttons">
      <button
        type="button"
        onclick={send}
        disabled={status === 'sending'}
      >
        Use in Retirement Chartplotter
      </button>
      <!-- Browsers ignore scripts asking to switch tabs, but a tab opened by
           script may close itself, which shows Chartplotter's tab again. It
           also discards this report, so it only happens on request. -->
      {#if status === 'confirmed'}
        <button type="button" class="secondary" onclick={() => window.close()}>
          Back to Retirement Chartplotter
        </button>
      {/if}
    </div>
    <p class="status" role="status">
      {#if status === 'sending'}
        Sending...
      {:else if status === 'confirmed'}
        Sent. Review the estimates in your Retirement Chartplotter tab.
      {:else if status === 'unconfirmed'}
        Couldn't confirm delivery. Try again, or enter the values below.
      {:else}
        Sends each person's full retirement age benefit, birth date and claim
        month to the Retirement Chartplotter tab that opened this page.
      {/if}
    </p>
  </div>
{/if}

<style>
  .send {
    margin: 1em 0;
    padding: 12px 14px;
    border: 1px solid #d7e1ea;
    border-radius: 10px;
    background: #f5f9fd;
  }

  button {
    padding: 6px 14px;
    border: 1px solid #1d4ed8;
    border-radius: 8px;
    background: #2563eb;
    color: #fff;
    font: inherit;
    font-weight: 650;
    cursor: pointer;
  }

  .buttons {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  button.secondary {
    background: #fff;
    color: #1d4ed8;
  }

  button:disabled {
    opacity: 0.6;
    cursor: default;
  }

  .status {
    margin: 0.5em 0 0;
    color: #334155;
    font-size: 0.9em;
  }
</style>
