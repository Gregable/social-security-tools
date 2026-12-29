<!--
  @component
  One person's Social Security fields, drawn like BridgeToFI's: "Monthly
  Benefit" and "Claim Age" side by side. The benefit is typed there, so it
  gets a copy button; the claim age is a dropdown. `owner` names the person in
  couples, so each copy button has a distinct accessible name.
-->
<script lang="ts">
import {
  btfAmountInput,
  type BtfPerson,
  btfClaimAgeLabel,
} from '#lib/integrations/bridgetofi.ts';
import CopyButton from '../CopyButton.svelte';

export let person: BtfPerson;
export let owner: string | null = null;
</script>

<div class="fields">
  <div class="field">
    <span class="label">Monthly Benefit</span>
    <div class="control">
      <span class="addon" aria-hidden="true">$</span>
      <span class="box amount">
        <span class="value">{btfAmountInput(person.monthlyBenefit)}</span>
        <CopyButton
          value={btfAmountInput(person.monthlyBenefit)}
          label={owner === null
            ? 'Copy Monthly Benefit'
            : `Copy Monthly Benefit (${owner})`}
        />
      </span>
    </div>
  </div>
  <div class="field">
    <span class="label">Claim Age</span>
    <div class="control">
      <span class="box select">
        <span class="value">{btfClaimAgeLabel(person.claimAge)}</span>
      </span>
    </div>
  </div>
</div>

<style>
  /* Colors and sizes are BridgeToFI's light theme. */
  .fields {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }

  .label {
    display: block;
    margin-bottom: 4px;
    color: var(--color-text-soft);
    font-size: 0.8rem;
    font-weight: 600;
  }

  .control {
    display: flex;
  }

  .addon,
  .box {
    display: flex;
    align-items: center;
    height: 34px;
    box-sizing: border-box;
    border: 1px solid light-dark(#7b8aa0, #7e8da3);
    background: var(--color-page);
    font-size: 0.875rem;
  }

  .addon {
    padding: 0 8px;
    border-right: 0;
    border-radius: 10px 0 0 10px;
    background: var(--color-blue-panel);
    color: light-dark(#566579, #aebfd6);
  }

  .box {
    flex: 1;
    min-width: 0;
    padding: 0 8px;
  }

  .box.amount {
    justify-content: space-between;
    border-radius: 0 10px 10px 0;
  }

  /* The copy button sits inside the input, without its own frame. */
  .amount :global(.copy-btn) {
    margin-right: -4px;
    border-color: transparent;
    background: transparent;
  }

  .box.select {
    justify-content: space-between;
    border-radius: 8px;
  }

  .box.select::after {
    content: '';
    width: 6px;
    height: 6px;
    margin: -4px 4px 0 8px;
    border: solid light-dark(#334155, #7d8da4);
    border-width: 0 1.5px 1.5px 0;
    transform: rotate(45deg);
  }

  .value {
    color: var(--color-text-strong);
  }

  @media (max-width: 360px) {
    .fields {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
