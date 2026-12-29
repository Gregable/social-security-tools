<script lang="ts">
  import { filedBeforeDeath } from "#lib/benefit-calculator.ts";
  import { Money } from "#lib/money.ts";
  import { MonthDuration } from "#lib/month-time.ts";
  import type { Recipient } from "#lib/recipient.ts";
  import {
    calculateAlternativeStrategies,
    formatFilingAgeDisplay,
    getStrategyColor,
    isPaleStrategyColor,
    type YearGroup,
  } from "#lib/strategy/calculations/alternative-strategies.ts";
  import { NEVER_FILES_DETAIL, NEVER_FILES_LABEL } from "#lib/strategy/ui/index.ts";

  export let recipient: Recipient;
  export let deathAge: MonthDuration;
  export let discountRate: number;
  export let optimalNPV: Money;
  export let optimalFilingAge: MonthDuration;
  export let displayAsAges: boolean = false;

  let groupedByYear: YearGroup[] = [];

  $: {
    groupedByYear = calculateAlternativeStrategies(
      recipient,
      deathAge,
      discountRate,
      optimalNPV,
      optimalFilingAge
    );
  }

  function getColor(percentOfOptimal: number, isOptimal: boolean): string {
    return getStrategyColor(percentOfOptimal, isOptimal);
  }

  // The last box is the death month itself: the "never files" strategy.
  function neverFiles(filingAge: MonthDuration): boolean {
    const filingDate = recipient.birthdate.dateAtSsaAge(filingAge);
    const deathDate = recipient.birthdate.dateAtLayAge(deathAge);
    return !filedBeforeDeath(filingDate, deathDate);
  }

  function formatFilingAge(filingAge: MonthDuration): string {
    if (neverFiles(filingAge)) {
      return NEVER_FILES_LABEL;
    }
    return formatFilingAgeDisplay(
      filingAge,
      displayAsAges,
      recipient.birthdate
    );
  }

  function formatDelta(npv: Money): string {
    const delta = npv.sub(optimalNPV);
    const cents = delta.cents();
    if (cents === 0) return "$0";
    if (cents > 0) return `+${delta.wholeDollars()}`;
    return delta.wholeDollars();
  }
</script>

<div class="alternatives-row">
  <div class="strategies-container">
    {#each groupedByYear as yearGroup}
      <div class="year-row">
        <div class="year-label">Age {yearGroup.year}</div>
        <div class="strategies-row">
          {#each yearGroup.results as result}
            {#if result.isPlaceholder}
              <div
                class="strategy-box placeholder"
                title={result.placeholderReason}
              >
                <div class="filing-label">
                  {formatFilingAge(result.filingAge)}
                </div>
                <div class="placeholder-text">N/A</div>
              </div>
            {:else}
              {@const npvText = result.isOptimal
                ? `Optimal · ${result.npv.wholeDollars()}`
                : `${formatDelta(result.npv)} vs optimal · ${result.npv.wholeDollars()} (${result.percentOfOptimal.toFixed(1)}%)`}
              <div
                class="strategy-box"
                class:optimal={result.isOptimal}
                class:pale={isPaleStrategyColor(
                  result.percentOfOptimal,
                  result.isOptimal
                )}
                class:never-files={neverFiles(result.filingAge)}
                style="background-color: {getColor(
                  result.percentOfOptimal,
                  result.isOptimal
                )};"
                title={neverFiles(result.filingAge)
                  ? `${NEVER_FILES_DETAIL} · ${npvText}`
                  : npvText}
              >
                <div class="filing-label">
                  {formatFilingAge(result.filingAge)}
                </div>
                {#if result.isOptimal}
                  <div class="delta-optimal">Optimal</div>
                  <div class="percent-value">
                    {result.npv.wholeDollars()}
                  </div>
                {:else}
                  <div class="delta-value">{formatDelta(result.npv)}</div>
                  <div class="percent-value">
                    {result.percentOfOptimal.toFixed(1)}%
                  </div>
                {/if}
              </div>
            {/if}
          {/each}
        </div>
      </div>
    {/each}
  </div>

  <div class="legend">
    <span class="legend-label">vs optimal:</span>
    <span class="legend-item">
      <span class="swatch" style="background-color: var(--color-scale-best);"></span>
      Optimal
    </span>
    <span class="legend-item">
      <span class="swatch" style="background-color: var(--color-scale-close);"></span>
      99%+
    </span>
    <span class="legend-item">
      <span class="swatch" style="background-color: var(--color-scale-good);"></span>
      95–99%
    </span>
    <span class="legend-item">
      <span class="swatch" style="background-color: var(--color-scale-fair);"></span>
      90–95%
    </span>
    <span class="legend-item">
      <span class="swatch" style="background-color: var(--color-scale-low);"></span>
      85–90%
    </span>
    <span class="legend-item">
      <span class="swatch" style="background-color: var(--color-scale-lower);"></span>
      80–85%
    </span>
    <span class="legend-item">
      <span class="swatch" style="background-color: var(--color-scale-poor);"></span>
      &lt;80%
    </span>
  </div>
</div>

<style>
  .alternatives-row {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  /* Twelve months do not fit on a narrow screen: scroll them here rather
     than let them widen the page. The padding leaves room for a hovered box
     to grow without being cut off. */
  .strategies-container {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    overflow-x: auto;
    padding: 0.4rem;
    margin: -0.4rem;
  }

  .year-row {
    display: flex;
    width: max-content;
    align-items: center;
    gap: 0.5rem;
  }

  .year-label {
    min-width: 55px;
    font-weight: 600;
    font-size: 0.85rem;
    color: var(--color-text-soft);
  }

  .strategies-row {
    display: grid;
    grid-template-columns: repeat(12, 70px);
    gap: 0.25rem;
  }

  .strategy-box {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 0.4rem 0.5rem;
    border-radius: 4px;
    width: 70px;
    box-sizing: border-box;
    color: var(--color-on-solid);
    text-shadow: 0 1px 2px rgba(0, 0, 0, 0.3);
    transition: transform 0.1s ease;
    cursor: default;
  }

  .strategy-box.pale {
    color: var(--color-on-pale-scale);
    text-shadow: 0 1px 2px light-dark(transparent, rgba(0, 0, 0, 0.3));
  }

  .strategy-box:hover {
    transform: scale(1.1);
    z-index: 1;
  }

  .strategy-box.optimal {
    border: 2px solid var(--color-picked);
    box-shadow: 0 0 6px var(--color-picked-glow);
  }

  .strategy-box.placeholder {
    background: light-dark(#e0e0e0, #2c2c2c);
    color: light-dark(#636363, #959595);
    text-shadow: none;
    cursor: help;
  }

  .strategy-box.placeholder:hover {
    transform: none;
  }

  .placeholder-text {
    font-size: 0.65rem;
    font-style: italic;
  }

  .filing-label {
    font-weight: bold;
    font-size: 0.72rem;
    margin-bottom: 0.15rem;
  }

  /* The label is wider than a date; let this one box grow to fit rather
     than wrap the label onto two lines. */
  .strategy-box.never-files {
    width: auto;
    min-width: 70px;
  }

  .strategy-box.never-files .filing-label {
    white-space: nowrap;
  }

  .delta-value {
    font-size: 0.78rem;
    font-weight: 700;
    margin-bottom: 0.05rem;
  }

  .delta-optimal {
    font-size: 0.7rem;
    font-weight: 700;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    margin-bottom: 0.05rem;
  }

  .percent-value {
    font-size: 0.62rem;
  }

  .legend {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-start;
    align-items: center;
    gap: 0.4rem 0.85rem;
    font-size: 0.78rem;
    color: var(--color-text-soft);
    border-top: 1px solid var(--color-line);
    padding-top: 0.75rem;
  }

  .legend-label {
    font-weight: 600;
    color: var(--color-text-strong);
  }

  .legend-item {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
  }

  .swatch {
    width: 14px;
    height: 12px;
    border-radius: 2px;
    border: 1px solid light-dark(rgba(0, 0, 0, 0.1), rgb(108 108 108 / 0.1));
    display: inline-block;
  }

  @media (max-width: 768px) {
    .strategies-container {
      gap: 0.4rem;
    }

    .year-row {
      gap: 0.3rem;
    }

    .year-label {
      min-width: 45px;
      font-size: 0.75rem;
    }

    .strategies-row {
      grid-template-columns: repeat(12, 55px);
      gap: 0.2rem;
    }

    .strategy-box {
      width: 55px;
      padding: 0.3rem 0.4rem;
    }

    .filing-label {
      font-size: 0.62rem;
    }

    .delta-value {
      font-size: 0.68rem;
    }

    .delta-optimal {
      font-size: 0.6rem;
    }

    .percent-value {
      font-size: 0.55rem;
    }

    .legend {
      gap: 0.3rem 0.55rem;
      font-size: 0.7rem;
    }
  }
</style>
