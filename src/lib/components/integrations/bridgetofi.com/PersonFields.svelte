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
} from '$lib/integrations/bridgetofi';
import CopyButton from '../CopyButton.svelte';

export let person: BtfPerson;
export let owner: string | null = null;
</script>

<div class="fields">
  <div class="field">
    <span class="label">Monthly Benefit</span>
    <div class="control">
      <span class="box">
        <span class="value">{person.monthlyBenefit.wholeDollars()}</span>
      </span>
      <CopyButton
        value={btfAmountInput(person.monthlyBenefit)}
        label={owner === null
          ? 'Copy Monthly Benefit'
          : `Copy Monthly Benefit (${owner})`}
      />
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
  .fields {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.75em;
  }

  .label {
    display: block;
    margin-bottom: 0.25em;
    color: #475569;
    font-size: 0.85em;
    font-weight: 600;
  }

  .control {
    display: flex;
    align-items: center;
    gap: 0.4em;
  }

  .box {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    min-height: 2.4em;
    padding: 0 0.75em;
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    background: #fff;
  }

  .box.select::after {
    content: '\25BE';
    margin-left: auto;
    padding-left: 0.5em;
    color: #4b5563;
  }

  .value {
    color: #0f172a;
    font-weight: 600;
  }

  @media (max-width: 400px) {
    .fields {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
