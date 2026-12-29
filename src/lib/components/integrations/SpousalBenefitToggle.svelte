<script lang="ts">
import RecipientName from '#lib/components/RecipientName.svelte';
import { recipientFilingDate, spouseFilingDate } from '#lib/context.ts';
import type { Money } from '#lib/money.ts';
import type { MonthDate } from '#lib/month-time.ts';
import type { Recipient } from '#lib/recipient.ts';
import type { IntegrationContext } from './integration-context';

/**
 * Reusable component for choosing between personal benefit only vs
 * combined personal + spousal benefit for the lower earner.
 *
 * Used by integration components (FIRECalc, Linopt) that only accept
 * a single filing date per person, requiring the user to choose
 * which benefit calculation to use for the lower earner.
 *
 * This component calculates and exposes (via binding):
 * - recipientBenefitCalculationDate: The month the recipient's benefit starts
 * - spouseBenefitCalculationDate: The month the spouse's benefit starts
 * - recipientAnnualBenefit: The annual benefit amount for recipient (in today's dollars)
 * - spouseAnnualBenefit: The annual benefit amount for spouse (in today's dollars)
 */

export let context: IntegrationContext;
export let includeSpousalBenefit: boolean;
export let toolName: string;

// Export calculated values via binding
export let recipientBenefitCalculationDate: MonthDate;
export let spouseBenefitCalculationDate: MonthDate;
export let recipientAnnualBenefit: Money;
export let spouseAnnualBenefit: Money;

$: lowerEarner = context.lowerEarner();

// The lower earner's benefit under each option. The filing dates are passed
// to every call, so that these follow the filing date sliders.
$: lowerEarnerFilingDate = context.lowerEarnerFilingDate(
  $recipientFilingDate,
  $spouseFilingDate
);
$: personalOption = {
  monthlyBenefit: context.getLowerEarnerPersonalBenefit(lowerEarnerFilingDate),
  startDate: lowerEarnerFilingDate,
};
$: combinedOption =
  context.getLowerEarnerCombinedBenefit(
    $recipientFilingDate,
    $spouseFilingDate
  ) ?? personalOption;
$: hasSpousalBenefit =
  context.getLowerEarnerSpousalBenefit(
    $recipientFilingDate,
    $spouseFilingDate
  ) !== null;

$: lowerEarnerOption = includeSpousalBenefit ? combinedOption : personalOption;
$: lowerEarnerAnnualBenefit = lowerEarnerOption.monthlyBenefit.times(12);
$: higherEarnerFilingDate = context.higherEarnerFilingDate(
  $recipientFilingDate,
  $spouseFilingDate
);
$: higherEarnerAnnualBenefit = context
  .getHigherEarnerPersonalBenefit(higherEarnerFilingDate)
  .times(12);

// The same values by person (in today's dollars, before any inflation
// adjustments).
$: recipientIsLowerEarner = context.isRecipientLowerEarner();
$: recipientBenefitCalculationDate = recipientIsLowerEarner
  ? lowerEarnerOption.startDate!
  : higherEarnerFilingDate!;
$: spouseBenefitCalculationDate = recipientIsLowerEarner
  ? higherEarnerFilingDate!
  : lowerEarnerOption.startDate!;
$: recipientAnnualBenefit = recipientIsLowerEarner
  ? lowerEarnerAnnualBenefit
  : higherEarnerAnnualBenefit;
$: spouseAnnualBenefit = recipientIsLowerEarner
  ? higherEarnerAnnualBenefit
  : lowerEarnerAnnualBenefit;

// Helper function to get filing age for display in option preview
function getFilingAgeForPreview(
  recipient: Recipient,
  filingDate: MonthDate | null
): string {
  if (filingDate === null) return '';
  const ageAtFiling = recipient.birthdate.ageAtSsaDate(filingDate);
  return ageAtFiling.toAgeString();
}
</script>

<div class="spousal-toggle-section">
  <h3>
    Benefit Calculation for <RecipientName r={lowerEarner} />
  </h3>
  <p>
    Choose how to calculate <RecipientName r={lowerEarner} apos /> benefit, since
    {toolName} only accepts a single filing date per person.
  </p>
  <div class="toggle-options">
    <label class="toggle-option">
      <input
        type="radio"
        name="benefit-type"
        value={false}
        bind:group={includeSpousalBenefit}
      />
      <div class="option-content">
        <strong>Personal Benefit Only</strong>
        <p class="option-description">
          Use <RecipientName r={lowerEarner} apos /> filing date with their personal
          benefit only.
        </p>
        {#if lowerEarnerFilingDate !== null}
          <p class="option-preview">
            <span class="preview-text">
              <strong
                >{personalOption.monthlyBenefit.wholeDollars()} / month</strong
              >
              at age
              <strong
                >{getFilingAgeForPreview(
                  lowerEarner,
                  lowerEarnerFilingDate
                )}</strong
              >
            </span>
          </p>
        {/if}
      </div>
    </label>
    <label class="toggle-option">
      <input
        type="radio"
        name="benefit-type"
        value={true}
        bind:group={includeSpousalBenefit}
      />
      <div class="option-content">
        <strong>Combined Personal + Spousal Benefit</strong>
        <p class="option-description">
          {#if hasSpousalBenefit}
            Use <RecipientName r={lowerEarner} apos /> combined benefit (personal
            + spousal), starting at the later of the two filing dates, when both
            are being paid.
          {:else}
            With these filing dates, <RecipientName r={lowerEarner} /> has no spousal
            benefit, so this is the same as the personal benefit.
          {/if}
        </p>
        {#if combinedOption.startDate !== null}
          <p class="option-preview">
            <span class="preview-text">
              <strong
                >{combinedOption.monthlyBenefit.wholeDollars()} / month</strong
              >
              at age
              <strong
                >{getFilingAgeForPreview(
                  lowerEarner,
                  combinedOption.startDate
                )}</strong
              >
            </span>
          </p>
        {/if}
      </div>
    </label>
  </div>
</div>

<style>
  /* Spousal toggle section */
  .spousal-toggle-section {
    background: var(--color-panel);
    border: 1px solid var(--card-border, var(--color-line));
    border-radius: 8px;
    padding: 1.5em;
    margin: 1.5em 0;
  }

  .spousal-toggle-section h3 {
    margin: 0 0 0.5em 0;
    font-size: 1.1em;
    color: var(--color-blue-text);
  }

  .spousal-toggle-section > p {
    margin: 0.5em 0 1em 0;
    font-size: 0.95em;
  }

  .toggle-options {
    display: flex;
    flex-direction: column;
    gap: 1em;
  }

  .toggle-option {
    display: flex;
    align-items: flex-start;
    gap: 0.75em;
    padding: 1em;
    background: var(--color-page);
    border: 2px solid var(--color-line);
    border-radius: 6px;
    cursor: pointer;
    transition: all 0.2s ease;
  }

  .toggle-option:hover {
    border-color: var(--color-blue-line-strong);
    background: var(--color-panel);
  }

  .toggle-option input[type="radio"] {
    margin-top: 0.25em;
    cursor: pointer;
    flex-shrink: 0;
  }

  .toggle-option input[type="radio"]:checked {
    accent-color: var(--color-blue-line-strong);
  }

  .option-content {
    flex: 1;
  }

  .option-content strong {
    margin-bottom: 0.25em;
    color: var(--color-text-strong);
  }

  .option-description {
    margin: 0;
    font-size: 0.9em;
    color: var(--color-text-muted);
    line-height: 1.4;
  }

  .option-preview {
    margin: 0.75em 0 0 0;
    padding: 0.5em 0.75em;
    background: var(--color-blue-panel);
    border-left: 3px solid var(--color-blue-line-strong);
    border-radius: 4px;
    font-size: 0.9em;
    color: var(--color-blue-text);
    overflow-x: auto;
  }

  .preview-text {
    white-space: nowrap;
  }

  .option-preview strong {
    color: light-dark(#0d47a1, #92bfff);
    font-weight: 600;
  }
</style>
