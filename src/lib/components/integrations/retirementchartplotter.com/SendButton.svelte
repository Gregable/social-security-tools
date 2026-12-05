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

// Shown only in a tab Chartplotter opened and is still holding.
onMount(() => {
  if (window.opener === null || window.opener.closed) return;
  handoff = loadRcpHandoff(window.sessionStorage);
});

// A "Sent" line would be stale once the estimates change.
$effect(() => {
  void household;
  status = 'idle';
});

async function send() {
  const target = window.opener;
  if (handoff === null || target === null || target.closed) {
    status = 'unconfirmed';
    return;
  }
  status = 'sending';
  const confirmed = await sendRcpEstimates({
    target,
    handoff,
    message: buildRcpMessage(handoff, household),
    events: window,
  });
  status = confirmed ? 'confirmed' : 'unconfirmed';
  posthog.capture('Integration: Sent', {
    integration_id: 'retirementchartplotter.com',
    confirmed,
  });
}
</script>

{#if handoff !== null}
  <div class="send">
    <button
      type="button"
      onclick={send}
      disabled={status === 'sending'}
    >
      Use in Retirement Chartplotter
    </button>
    <p class="status" role="status">
      {#if status === 'sending'}
        Sending...
      {:else if status === 'confirmed'}
        Sent. Review them in your Retirement Chartplotter tab.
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
