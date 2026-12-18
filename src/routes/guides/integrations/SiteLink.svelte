<script lang="ts">
import {
  type OutboundDestination,
  trackOutboundClick,
} from '#lib/analytics/outbound.ts';

/** The tool's own site, linked directly beside its integration link. */
export let href: string;
export let destination: OutboundDestination;

$: host = new URL(href).host.replace(/^www\./, '');
</script>

<div class="site">
  <a {href} on:click={() => trackOutboundClick(destination, 'integrations-guide')}
    >{host}</a
  >
</div>

<style>
  .site {
    margin-top: 0.25em;
    font-size: 0.9em;
  }

  .site a {
    font-weight: normal;
  }
</style>
