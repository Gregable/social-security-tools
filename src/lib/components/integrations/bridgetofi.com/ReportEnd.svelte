<script lang="ts">
import { trackOutboundClick } from '#lib/analytics/outbound.ts';
import { recipientFilingDate, spouseFilingDate } from '#lib/context.ts';
import {
  bridgeToFiUrl,
  btfHasZeroPia,
  btfPeople,
  buildBtfHousehold,
} from '#lib/integrations/bridgetofi.ts';
import { MonthDate } from '#lib/month-time.ts';
import type { Recipient } from '#lib/recipient.ts';
import { IntegrationContext } from '../integration-context';
import SocialSecurityCard from './SocialSecurityCard.svelte';

export let recipient: Recipient;
export let spouse: Recipient | null = null;

const now = MonthDate.initFromNow();

$: context = new IntegrationContext($recipient, spouse ? $spouse : null);
$: household = buildBtfHousehold({
  context,
  recipientFilingDate: $recipientFilingDate,
  spouseFilingDate: context.spouse === null ? null : $spouseFilingDate,
  now,
});
$: people = household === null ? [] : btfPeople(household);
$: isCouple = context.spouse !== null;
$: url = household === null ? '' : bridgeToFiUrl(household);
// BridgeToFI adjusts an amount only while its claim age is still ahead.
$: hasAdjustedClaim = people.some(
  (p) => p.basis === 'age-67' && !btfHasZeroPia(p.recipient)
);
// With every PIA at $0 there is nothing to enter, at any filing date.
$: hasNoBenefit =
  btfHasZeroPia(context.recipient) &&
  (context.spouse === null || btfHasZeroPia(context.spouse));
</script>

<div class="pageBreakAvoid">
  <h2>BridgeToFI</h2>
  <div class="text">
    {#if hasNoBenefit}
      <p>
        With a $0 Primary Insurance Amount, there is no Social Security
        retirement benefit to add to BridgeToFI.
      </p>
    {:else if household === null}
      <p>Choose a filing date in the charts above to see your entries.</p>
    {:else}
      <p>
        This link opens BridgeToFI with your Social Security filled in for the
        filing {isCouple ? 'dates' : 'date'} you selected above.
        {#if hasAdjustedClaim}
          For a claim age still ahead, BridgeToFI applies the early or late
          claiming adjustment itself.
        {/if}
        {#if isCouple}
          BridgeToFI {hasAdjustedClaim ? 'also' : ''} works out spousal and
          survivor benefits.
        {/if}
        It starts with sample accounts, spending and a retirement age; replace
        them with yours.
      </p>
      <div class="visit-link">
        <a
          href={url}
          target="_blank"
          rel="noopener"
          on:click={() =>
            trackOutboundClick('bridgetofi', 'integration-report-end')}
        >
          <strong>Open BridgeToFI with my benefits</strong>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
            <polyline points="15 3 21 3 21 9" />
            <line x1="10" y1="14" x2="21" y2="3" />
          </svg>
        </a>
        <span class="link-hint">
          The link includes your
          {isCouple
            ? 'ages, benefit amounts and claim ages.'
            : 'age, benefit amount and claim age.'}
        </span>
      </div>

      <h3>Entering them in a plan you already have</h3>
      <p>
        If you already have a plan saved in BridgeToFI, the link shows a
        temporary shared plan and leaves yours unchanged. Do not select
        <strong>Keep this plan</strong>, which would replace your saved plan.
        Select <strong>Back to my plan</strong> instead.
      </p>
      <p>
        If BridgeToFI is in Simple mode, select
        <strong>Switch to Advanced</strong>. Then, under
        <strong>Income Sources</strong>, turn on
        {#if household.partner !== null}
          <strong>Add Partner/Spouse</strong> (with Age
          {household.partner.currentAge}) and
        {/if}
        <strong>Social Security (SS)</strong>.
        {#if household.partner === null}
          Enter:
        {:else}
          Enter these and check <strong>Spousal/Survivor Benefit</strong>:
        {/if}
      </p>

      <SocialSecurityCard {household} />
    {/if}
  </div>
</div>

<style>
  .text {
    margin: 0 0.5em;
  }

  .text p {
    margin: 1em 0;
  }

  .text h3 {
    margin: 1.5em 0 0.5em 0;
    font-size: 1.1em;
  }

  .visit-link {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0.25em 1em;
  }

  .visit-link a {
    display: inline-flex;
    align-items: center;
    gap: 0.4em;
    color: var(--color-blue-text);
    text-decoration: none;
  }

  .visit-link a:hover {
    text-decoration: underline;
  }

  .visit-link svg {
    width: 1em;
    height: 1em;
  }

  .link-hint {
    color: var(--color-text-muted);
    font-size: 0.9em;
  }
</style>
