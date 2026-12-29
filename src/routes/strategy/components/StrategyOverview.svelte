<script lang="ts">
  import { filedBeforeDeath } from "#lib/benefit-calculator.ts";
  import RecipientName from "#lib/components/RecipientName.svelte";
  import { MonthDate, MonthDuration } from "#lib/month-time.ts";
  import type { Recipient } from "#lib/recipient.ts";
  import { BenefitType } from "#lib/strategy/calculations/benefit-period.ts";
  import { strategySumPeriodsCouple } from "#lib/strategy/calculations/strategy-calc.ts";
  import {
    NEVER_FILES_DETAIL,
    NEVER_FILES_LABEL,
    type StrategyResult,
  } from "#lib/strategy/ui/index.ts";

  // Props
  export let recipients: [Recipient, Recipient];
  export let result: StrategyResult | undefined = undefined;

  // Format probability for display (as percentage with 2 decimal places)
  function formatProbability(prob: number | null): string {
    if (prob === null) return "Unknown";
    return `${(prob * 100).toFixed(2)}%`;
  }

  // Compute filing dates from filing ages
  $: filingDate1 = result
    ? recipients[0].birthdate.dateAtSsaAge(result.filingAge1)
    : null;
  $: filingDate2 = result
    ? recipients[1].birthdate.dateAtSsaAge(result.filingAge2)
    : null;

  // Expected death ages (probability-weighted modeled midpoint) are always defined.
  $: expectedAge1 = result?.bucket1.expectedAge;
  $: expectedAge2 = result?.bucket2.expectedAge;
  $: deathDate1 =
    result && expectedAge1
      ? recipients[0].birthdate.dateAtLayAge(expectedAge1)
      : null;
  $: deathDate2 =
    result && expectedAge2
      ? recipients[1].birthdate.dateAtLayAge(expectedAge2)
      : null;
  // A filing month in or after the death month is the "never files"
  // strategy, not a filing; name it as such rather than showing a date.
  $: files1 =
    filingDate1 && deathDate1 ? filedBeforeDeath(filingDate1, deathDate1) : true;
  $: files2 =
    filingDate2 && deathDate2 ? filedBeforeDeath(filingDate2, deathDate2) : true;

  // Calculate the benefit periods for the selected strategy
  // Use expectedAge (probability-weighted) so the timeline matches the death
  // dates the optimizer used to compute totalBenefit and choose filingAge1/2.
  $: finalDates = result
    ? ([
        recipients[0].birthdate.dateAtLayAge(result.bucket1.expectedAge),
        recipients[1].birthdate.dateAtLayAge(result.bucket2.expectedAge),
      ] as [MonthDate, MonthDate])
    : null;

  $: strats = result
    ? ([result.filingAge1, result.filingAge2] as [MonthDuration, MonthDuration])
    : null;

  $: benefitPeriods =
    result && finalDates && strats
      ? strategySumPeriodsCouple(recipients, finalDates, strats)
      : [];

  $: formattedPeriods = benefitPeriods.map((period) => ({
    type: getBenefitTypeString(period.benefitType),
    startDate: period.startDate,
    endDate: period.endDate,
    startFormatted: period.startDate.toString(),
    endFormatted: period.endDate.toString(),
    amount: period.amount.string(),
    annualAmount: period.amount.times(12).string(),
    recipient: period.recipientIndex,
    benefitType: period.benefitType,
  }));

  $: recipient1Periods = formattedPeriods
    .filter((p) => p.recipient === 0)
    .sort((a, b) => {
      // Sort by start date first
      const startComparison =
        a.startDate.monthsSinceEpoch() - b.startDate.monthsSinceEpoch();
      if (startComparison !== 0) {
        return startComparison;
      }
      // If start dates are equal, sort by end date
      return a.endDate.monthsSinceEpoch() - b.endDate.monthsSinceEpoch();
    });

  $: recipient2Periods = formattedPeriods
    .filter((p) => p.recipient === 1)
    .sort((a, b) => {
      // Sort by start date first
      const startComparison =
        a.startDate.monthsSinceEpoch() - b.startDate.monthsSinceEpoch();
      if (startComparison !== 0) {
        return startComparison;
      }
      // If start dates are equal, sort by end date
      return a.endDate.monthsSinceEpoch() - b.endDate.monthsSinceEpoch();
    });

  function getBenefitTypeString(benefitType: BenefitType): string {
    switch (benefitType) {
      case BenefitType.Personal:
        return "Personal";
      case BenefitType.Spousal:
        return "Spousal";
      case BenefitType.Survivor:
        return "Survivor";
      default:
        return "Unknown";
    }
  }
</script>

{#if result}
  <div class="strategy-overview-container">
    <h3>Selected Strategy Overview</h3>

    <!-- High-density strategy summary table -->
    <div class="strategy-summary">
      <table class="summary-table">
        <thead>
          <tr>
            <th></th>
            <th><RecipientName r={recipients[0]} /></th>
            <th><RecipientName r={recipients[1]} /></th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td class="row-label">Filing Age</td>
            <td>
              {#if files1}
                {result.filingAge1Years}y {result.filingAge1Months}m
              {:else}
                {NEVER_FILES_LABEL}
              {/if}
            </td>
            <td>
              {#if files2}
                {result.filingAge2Years}y {result.filingAge2Months}m
              {:else}
                {NEVER_FILES_LABEL}
              {/if}
            </td>
          </tr>
          <tr>
            <td class="row-label">Filing Date</td>
            <td>
              {#if files1}
                {filingDate1?.toString() || "N/A"}
              {:else}
                {NEVER_FILES_DETAIL}
              {/if}
            </td>
            <td>
              {#if files2}
                {filingDate2?.toString() || "N/A"}
              {:else}
                {NEVER_FILES_DETAIL}
              {/if}
            </td>
          </tr>
          <tr>
            <td class="row-label">Death Age</td>
            <td>
              {expectedAge1?.toAgeString() || "N/A"}
              {#if result.deathProb1 !== undefined}
                <span class="probability"
                  >({formatProbability(result.deathProb1 ?? null)})</span
                >
              {/if}
            </td>
            <td>
              {expectedAge2?.toAgeString() || "N/A"}
              {#if result.deathProb2 !== undefined}
                <span class="probability"
                  >({formatProbability(result.deathProb2 ?? null)})</span
                >
              {/if}
            </td>
          </tr>
          <tr>
            <td class="row-label">Death Date</td>
            <td>{deathDate1?.monthName() || ""} {deathDate1?.year() || ""}</td>
            <td>{deathDate2?.monthName() || ""} {deathDate2?.year() || ""}</td>
          </tr>
        </tbody>
      </table>

      <div class="npv-display">
        <strong>Net Present Value: {result.totalBenefit.string()}</strong>
      </div>
    </div>

    <!-- Compact payment timeline -->
    <div class="payment-timeline">
      <h4>Payment Timeline</h4>

      <div class="recipients-payments">
        <!-- Recipient 1 Payments -->
        <div class="recipient-payments">
          <h5><RecipientName r={recipients[0]} /></h5>
          {#if recipient1Periods.length === 0}
            <div class="no-benefits">No benefits</div>
          {:else}
            <div class="payment-periods">
              {#each recipient1Periods as period}
                <div class="payment-period {period.type.toLowerCase()}">
                  <div class="period-info">
                    <span class="benefit-type">{period.type}</span>
                    <span class="period-dates"
                      >{period.startFormatted} – {period.endFormatted}</span
                    >
                  </div>
                  <div class="benefit-amounts">
                    <span class="monthly-amount">{period.amount}/mo</span>
                    <span class="annual-amount">{period.annualAmount}/yr</span>
                  </div>
                </div>
              {/each}
            </div>
          {/if}
        </div>

        <!-- Recipient 2 Payments -->
        <div class="recipient-payments">
          <h5><RecipientName r={recipients[1]} /></h5>
          {#if recipient2Periods.length === 0}
            <div class="no-benefits">No benefits</div>
          {:else}
            <div class="payment-periods">
              {#each recipient2Periods as period}
                <div class="payment-period {period.type.toLowerCase()}">
                  <div class="period-info">
                    <span class="benefit-type">{period.type}</span>
                    <span class="period-dates"
                      >{period.startFormatted} – {period.endFormatted}</span
                    >
                  </div>
                  <div class="benefit-amounts">
                    <span class="monthly-amount">{period.amount}/mo</span>
                    <span class="annual-amount">{period.annualAmount}/yr</span>
                  </div>
                </div>
              {/each}
            </div>
          {/if}
        </div>
      </div>
    </div>
  </div>
{/if}

<style>
  .strategy-overview-container {
    margin-top: 2rem;
    padding: 1.5rem;
    border: 1px solid light-dark(#007bff, #518ce0);
    border-radius: 8px;
    background-color: var(--color-panel);
    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
  }

  .strategy-overview-container h3 {
    color: var(--color-blue-text-strong);
    margin: 0 0 1.5rem 0;
    text-align: center;
    font-size: 1.3rem;
  }

  /* Strategy Summary Table */
  .strategy-summary {
    margin-bottom: 2rem;
  }

  .summary-table {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 1rem;
    font-size: 0.95rem;
  }

  .summary-table th,
  .summary-table td {
    padding: 0.5rem 0.75rem;
    text-align: left;
    border-bottom: 1px solid var(--color-line);
  }

  .summary-table th {
    background-color: var(--color-panel-strong);
    font-weight: bold;
    color: var(--color-text-soft);
    text-align: center;
  }

  .summary-table .row-label {
    font-weight: 600;
    color: var(--color-blue-text-strong);
    background-color: var(--color-panel);
    border-right: 1px solid var(--color-line);
  }

  .summary-table td:not(.row-label) {
    text-align: center;
  }

  .probability {
    font-size: 0.8rem;
    color: var(--color-text-muted);
  }

  .npv-display {
    text-align: center;
    padding: 1rem;
    background-color: var(--color-blue-panel);
    border: 1px solid light-dark(#b3d9ff, #2b4258);
    border-radius: 6px;
    font-size: 1.1rem;
    color: var(--color-blue-text-strong);
  }

  /* Payment Timeline */
  .payment-timeline h4 {
    color: var(--color-blue-text-strong);
    margin: 0 0 1rem 0;
    font-size: 1.1rem;
    border-bottom: 1px solid var(--color-line-strong);
    padding-bottom: 0.5rem;
  }

  .recipients-payments {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 1.5rem;
  }

  .recipient-payments h5 {
    margin: 0 0 0.75rem 0;
    color: var(--color-text-soft);
    font-size: 1rem;
    font-weight: 600;
  }

  .payment-periods {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .payment-period {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 0.5rem 0.75rem;
    border-radius: 4px;
    border-left: 3px solid;
    font-size: 0.9rem;
  }

  .payment-period.personal {
    border-left-color: light-dark(#007bff, #518ce0);
    background-color: var(--color-panel);
  }

  .payment-period.spousal {
    border-left-color: light-dark(#fd7e14, #cd7030);
    background-color: light-dark(#fff8f0, #2b231a);
  }

  .payment-period.survivor {
    border-left-color: light-dark(#6f42c1, #9379d7);
    background-color: light-dark(#f8f5ff, #26232d);
  }

  .period-info {
    display: flex;
    flex-direction: column;
    flex: 1;
  }

  .benefit-type {
    font-weight: 600;
    color: var(--color-text);
  }

  .period-dates {
    font-size: 0.8rem;
    color: var(--color-text-muted);
    margin-top: 0.2rem;
  }

  .benefit-amounts {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    text-align: right;
  }

  .monthly-amount {
    font-weight: 600;
    color: var(--color-blue-text-strong);
  }

  .annual-amount {
    font-size: 0.8rem;
    color: var(--color-text-muted);
  }

  .no-benefits {
    text-align: center;
    color: var(--color-text-muted);
    font-style: italic;
    padding: 1rem;
    border: 1px dashed var(--color-line);
    border-radius: 4px;
    background-color: var(--color-panel);
  }

  /* Mobile responsive */
  @media (max-width: 768px) {
    .recipients-payments {
      grid-template-columns: 1fr;
      gap: 1rem;
    }

    .summary-table {
      font-size: 0.85rem;
    }

    .summary-table th,
    .summary-table td {
      padding: 0.4rem 0.5rem;
    }

    .payment-period {
      flex-direction: column;
      align-items: flex-start;
      gap: 0.5rem;
    }

    .benefit-amounts {
      align-items: flex-start;
      text-align: left;
    }
  }
</style>
