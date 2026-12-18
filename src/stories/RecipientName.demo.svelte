<script lang="ts">
/**
 * As far as I can tell, there is no good way to implement demo slots
 * in Storybook. This is a hack to get around that, by creating a new
 * component that is only used in the demo.
 */
import RecipientName from '#lib/components/RecipientName.svelte';
import { Recipient } from '#lib/recipient.ts';

export let r: Recipient = new Recipient();
export let noColor: boolean = false;
export let alwaysShowName: boolean = false;
</script>

<div>
  <p>
    <RecipientName {r} apos shortenTo={13} {noColor} {alwaysShowName}
      >your</RecipientName
    >
  </p>
</div>

<style>
  p {
    padding: 2em;
    font-size: 22px;
  }
</style>
