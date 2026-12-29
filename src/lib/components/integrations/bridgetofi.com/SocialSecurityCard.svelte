<!--
  @component
  The household's values drawn like BridgeToFI's "Social Security (SS)"
  section (light theme): one card with its switch on, the partner's fields
  under a divider, and the checkboxes checked. The switch and checkboxes are
  pictures of how the settings should be, not controls.
-->
<script lang="ts">
import RecipientName from '#lib/components/RecipientName.svelte';
import {
  type BtfHousehold,
  type BtfPerson,
  btfClaimAge,
  btfHasZeroPia,
  btfPeople,
} from '#lib/integrations/bridgetofi.ts';
import PersonFields from './PersonFields.svelte';

export let household: BtfHousehold;

$: isCouple = household.partner !== null;
$: people = btfPeople(household);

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
    !btfHasZeroPia(p.recipient) &&
    p.recipient.normalRetirementAge().asMonths() < 67 * 12
  );
}

/**
 * True when the amount is right only if BridgeToFI's age for the person has
 * reached the claim age, so that it reads the amount as the payment.
 */
function needsAge(p: BtfPerson): boolean {
  return p.basis !== 'age-67' && !btfHasZeroPia(p.recipient);
}

/** The checkboxes under a person's fields, all to be checked. */
function checkboxes(p: BtfPerson): readonly string[] {
  // On by default there; the amounts here are in today's dollars.
  const inflation = 'Keeps up with inflation';
  return p.role === 'you'
    ? [inflation]
    : [inflation, 'Spousal/Survivor Benefit'];
}

/** BridgeToFI's label for a person's age field. */
function ageField(p: BtfPerson): string {
  return p.role === 'you' ? 'Current Age' : "the partner's Age";
}
</script>

<div class="ss-card">
  {#each people as p (p.role)}
    <div class="person" class:partner={p.role === 'partner'}>
      <div class="heading">
        <h4>
          {#if p.role === 'you'}
            <svg class="id-card" viewBox="0 0 18 14" aria-hidden="true">
              <rect width="18" height="14" rx="2" />
              <circle cx="6" cy="5.5" r="2" />
              <path d="M2.8 11c.4-2 1.6-2.8 3.2-2.8S8.8 9 9.2 11z" />
              <path d="M11 4.5h4.5v1.4H11zM11 7.8h4.5v1.4H11z" />
            </svg>
            Social Security (SS)
          {:else}
            <svg class="people" viewBox="0 0 18 14" aria-hidden="true">
              <circle cx="6" cy="3.5" r="3" />
              <path d="M0 13c.5-4 2.8-5.5 6-5.5s5.5 1.5 6 5.5z" />
              <circle cx="13" cy="4.5" r="2.3" />
              <path d="M12.5 8c3 0 5 1.4 5.5 5h-4.6c-.1-2-.4-3.7-.9-5z" />
            </svg>
            Partner's Social Security (SS)
          {/if}
          {#if isCouple}
            <span class="who">
              &middot; <RecipientName r={p.recipient} alwaysShowName />
            </span>
          {/if}
        </h4>
        {#if p.role === 'you'}
          <span class="switch" aria-hidden="true"></span>
        {/if}
      </div>
      <PersonFields person={p} owner={isCouple ? p.recipient.name : null} />
      {#each checkboxes(p) as label (label)}
        <div class="check">
          <span class="checkbox" aria-hidden="true"></span>
          <span><span class="visually-hidden">Checked:</span> {label}</span>
        </div>
      {/each}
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
          <RecipientName r={p.recipient} apos>Your</RecipientName> full retirement
          age is
          {p.recipient.normalRetirementAge().toFullAgeString()}, so the amount
          above is the benefit for filing at 67.
        </p>
      {/if}
      {#if needsAge(p)}
        <p class="note">
          {#if p.basis === 'paid'}
            BridgeToFI uses this amount as the payment being received, with no
            claiming adjustment.
          {:else}
            This claim age has been reached, so BridgeToFI uses the amount as
            the actual payment, with no claiming adjustment. It is the benefit
            for filing in {p.filingDate.toFullString()}.
          {/if}
          Check that {ageField(p)} there is {p.currentAge}.
        </p>
      {/if}
    </div>
  {/each}
</div>

<style>
  /* Colors and sizes are BridgeToFI's light theme. */
  .ss-card {
    max-width: 26em;
    padding: 12px;
    border: 1px solid var(--color-line);
    border-radius: 10px;
    background: var(--color-blue-panel);
    color: var(--color-text-strong);
  }

  .heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 12px;
    padding-bottom: 12px;
    border-bottom: 1px solid var(--color-line);
  }

  h4 {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0 0.4em;
    margin: 0;
    font-size: 0.875rem;
    font-weight: 700;
  }

  h4 svg {
    width: 18px;
    height: 14px;
  }

  .id-card {
    fill: light-dark(#8c470e, #f7a977);
  }

  .id-card circle,
  .id-card path {
    fill: var(--color-on-solid);
  }

  .switch {
    position: relative;
    flex: none;
    width: 48px;
    height: 26px;
    border-radius: 26px;
    background: light-dark(#3b82f6, #2a68ce);
  }

  .switch::after {
    content: '';
    position: absolute;
    top: 3px;
    right: 3px;
    width: 20px;
    height: 20px;
    border-radius: 50%;
    background: var(--color-page);
  }

  .person.partner {
    margin-top: 12px;
    padding-top: 12px;
    border-top: 1px solid var(--color-line);
  }

  .partner .heading {
    margin-bottom: 8px;
    padding-bottom: 0;
    border-bottom: 0;
  }

  .partner h4 {
    color: var(--color-text-soft);
    font-size: 0.8rem;
    font-weight: 600;
  }

  .people {
    fill: var(--color-text-soft);
  }

  .who {
    font-weight: 400;
  }

  .check {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: 10px;
    font-size: 0.875rem;
  }

  .checkbox {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 16px;
    height: 16px;
    border-radius: 4px;
    background: light-dark(#3b82f6, #2a68ce);
  }

  .checkbox::after {
    content: '';
    width: 4px;
    height: 8px;
    margin-top: -2px;
    border: solid light-dark(#fff, #424242);
    border-width: 0 2px 2px 0;
    transform: rotate(45deg);
  }

  .note {
    color: light-dark(#566579, #aebfd6);
    font-size: 0.85rem;
    margin: 8px 0 0;
  }

  .visually-hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }
</style>
