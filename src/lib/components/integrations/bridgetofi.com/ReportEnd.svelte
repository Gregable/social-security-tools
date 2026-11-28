<script lang="ts">
import { trackOutboundClick } from '$lib/analytics/outbound';
import RecipientName from '$lib/components/RecipientName.svelte';
import { recipientFilingDate, spouseFilingDate } from '$lib/context';
import {
  type BtfHousehold,
  type BtfPerson,
  bridgeToFiUrl,
  btfClaimAge,
  buildBtfHousehold,
} from '$lib/integrations/bridgetofi';
import { MonthDate } from '$lib/month-time';
import type { Recipient } from '$lib/recipient';
import { IntegrationContext } from '../integration-context';
import PersonFields from './PersonFields.svelte';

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
$: people = householdPeople(household);
$: isCouple = context.spouse !== null;
$: url = household === null ? '' : bridgeToFiUrl(household);
// BridgeToFI adjusts an amount only while its claim age is still ahead.
$: hasAdjustedClaim = people.some(
  (p) => p.basis === 'age-67' && !hasZeroPia(p.recipient)
);
// With every PIA at $0 there is nothing to enter, at any filing date.
$: hasNoBenefit =
  hasZeroPia(context.recipient) &&
  (context.spouse === null || hasZeroPia(context.spouse));

function householdPeople(h: BtfHousehold | null): BtfPerson[] {
  if (h === null) return [];
  return h.partner === null ? [h.you] : [h.you, h.partner];
}

function hasZeroPia(r: Recipient): boolean {
  return r.pia().primaryInsuranceAmount().cents() <= 0;
}

/** True when a claim already paid was lowered to the current age. */
function isLowered(p: BtfPerson): boolean {
  return p.claimAge < btfClaimAge(p.filingAge);
}

/** True when the claim age differs from the exact filing age. */
function isRounded(p: BtfPerson): boolean {
  return p.filingAge.modMonths() !== 0 || p.filingAge.years() !== p.claimAge;
}

/** True when the age-67 amount includes delayed credits (FRA before 67). */
function hasEarlierFra(p: BtfPerson): boolean {
  return (
    p.basis === 'age-67' &&
    !hasZeroPia(p.recipient) &&
    p.recipient.normalRetirementAge().asMonths() < 67 * 12
  );
}

/**
 * True when the amount is right only if BridgeToFI's age for the person has
 * reached the claim age, so that it reads the amount as the payment.
 */
function needsAge(p: BtfPerson): boolean {
  return p.basis !== 'age-67' && !hasZeroPia(p.recipient);
}

/** BridgeToFI's label for a person's age field. */
function ageField(p: BtfPerson): string {
  return p.role === 'you' ? 'Current Age' : "the partner's Age";
}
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
        <strong>Social Security (SS)</strong>. Enter:
      </p>

      <div class="ss-card">
        {#each people as p (p.role)}
          <div class="person">
            {#if isCouple}
              <h4>
                <RecipientName r={p.recipient} alwaysShowName />
                ({p.role === 'you' ? 'you' : 'your partner'})
              </h4>
            {/if}
            <PersonFields
              person={p}
              owner={isCouple ? p.recipient.name : null}
            />
            {#if isLowered(p)}
              <p class="note">
                BridgeToFI treats a claim age above the current age as not yet
                claimed, so a filing age of
                {p.filingAge.toFullAgeString()} is entered as {p.claimAge}.
              </p>
            {:else if isRounded(p)}
              <p class="note">
                BridgeToFI takes claim ages in whole years, so a filing age of
                {p.filingAge.toFullAgeString()} is entered as {p.claimAge}.
              </p>
            {/if}
            {#if hasEarlierFra(p)}
              <p class="note">
                BridgeToFI uses 67 as everyone's full retirement age.
                <RecipientName r={p.recipient} apos>Your</RecipientName> full
                retirement age is
                {p.recipient.normalRetirementAge().toFullAgeString()}, so the
                amount above is the benefit for filing at 67.
              </p>
            {/if}
            {#if needsAge(p)}
              <p class="note">
                {#if p.basis === 'paid'}
                  BridgeToFI uses this amount as the payment being received,
                  with no claiming adjustment.
                {:else}
                  This claim age has been reached, so BridgeToFI uses the amount
                  as the actual payment, with no claiming adjustment. It is the
                  benefit for filing in {p.filingDate.toFullString()}.
                {/if}
                Check that {ageField(p)} there is {p.currentAge}.
              </p>
            {/if}
          </div>
        {/each}
        {#if isCouple}
          <p class="spousal">
            <span class="checkbox" aria-hidden="true">&#10003;</span>
            <span>Check <strong>Spousal/Survivor Benefit</strong>.</span>
          </p>
        {/if}
      </div>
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
    color: #1976d2;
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
    color: #6c757d;
    font-size: 0.9em;
  }

  /* Laid out like BridgeToFI's Social Security section. */
  .ss-card {
    max-width: 32em;
    padding: 0.25em 1em;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    background: #f8fafc;
  }

  .person {
    margin: 0.75em 0;
  }

  .person + .person {
    padding-top: 0.75em;
    border-top: 1px solid #e2e8f0;
  }

  .person h4 {
    margin: 0 0 0.5em 0;
    font-size: 1em;
  }

  .text .note {
    color: #495057;
    font-size: 0.95em;
    margin: 0.5em 0;
  }

  .text .spousal {
    display: flex;
    align-items: center;
    gap: 0.5em;
    margin: 0.75em 0;
  }

  .checkbox {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 1.1em;
    height: 1.1em;
    border-radius: 3px;
    background: #0d6efd;
    color: #fff;
    font-size: 0.85em;
  }
</style>
