<script lang="ts">
import IntegrationBanner from '../IntegrationBanner.svelte';
import logo from './favicon.svg';

export let isReportView: boolean = false;
</script>

<IntegrationBanner
  {logo}
  logoAlt="BridgeToFI"
  {isReportView}
  integrationName="BridgeToFI"
>
  You're using this calculator with <strong>BridgeToFI</strong>. When your
  report is ready, we'll link you back with your Social Security benefits filled
  in, and list them for entering by hand.
</IntegrationBanner>
