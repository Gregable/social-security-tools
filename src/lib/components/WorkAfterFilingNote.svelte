<!--
  @component
  @name WorkAfterFilingNote
  @description
    A note under a filing date chart for someone who has earnings after the
    filing date selected on it. The chart leaves out how those earnings change
    the benefit. Shows nothing for anyone else.
-->
<script lang="ts">
import { recipientFilingDate, spouseFilingDate } from '#lib/context.ts';
import { Recipient } from '#lib/recipient.ts';
import { workAfterFiling } from '#lib/work-after-filing.ts';
import RName from './RecipientName.svelte';

export let recipient: Recipient = new Recipient();
/**
 * Whether the chart above is the couple's. Its amounts include spousal
 * benefits, which the estimates here do not, so the note leaves them out.
 */
export let couple: boolean = false;

$: filingDate = $recipient.first ? $recipientFilingDate : $spouseFilingDate;
$: effects = filingDate ? workAfterFiling($recipient, filingDate) : null;
</script>

{#if effects && filingDate}
  <div class="note" role="note">
    <p>
      <b><RName r={recipient} noColor suffix=" has">You have</RName> earnings after filing.</b>
      {#if couple}
        This chart does not show how they change the benefits. See the
        estimates under <RName r={recipient} noColor apos>your</RName> own
        filing date chart.
      {:else}
        This chart does not show how they change the benefit:
      {/if}
    </p>
    {#if !couple}
      <ul>
        {#if effects.startingBenefit === null}
          <li>
            <RName r={recipient} suffix=" may">You may</RName> not have enough
            <a href="/guides/work-credits" target="_blank">work credits</a> to
            file in {filingDate.toFullString()}. The chart counts credits from
            later years.
          </li>
        {:else}
          {#if effects.withheldMonths > 0}
            <li>
              Under the
              <a href="/guides/earnings-test" target="_blank">earnings test</a>,
              Social Security would withhold
              {#if effects.withheldMonths === effects.monthsBeforeNra}
                all of the monthly payments
              {:else}
                about {effects.withheldMonths} of the {effects.monthsBeforeNra}
                monthly payments
              {/if}
              before normal retirement age
              ({$recipient.normalRetirementDate().toFullString()}). It would then
              raise the benefit to make up for them.
            </li>
          {/if}
          {#if effects.startingBenefit.lessThan(effects.shownBenefit)}
            <li>
              {#if effects.withheldMonths > 0}Before any withholding, the{:else}The{/if}
              monthly benefit would be about
              {effects.startingBenefit.wholeDollars()} at first, not
              {effects.shownBenefit.wholeDollars()}, because earnings from
              {filingDate.year()} on would not be counted yet. It would rise as
              each year is added.
            </li>
          {/if}
        {/if}
      </ul>
    {/if}
  </div>
{/if}

<style>
  .note {
    max-width: 620px;
    margin: 1em 1em 1.5em;
    padding: 0.75em 1em;
    border-left: 4px solid var(--color-link-line);
    background: var(--color-blue-panel);
    line-height: 1.5;
    break-inside: avoid;
  }
  p {
    margin: 0;
  }
  ul {
    margin: 0.5em 0 0;
    padding-left: 1.25em;
  }
  li + li {
    margin-top: 0.5em;
  }
</style>
