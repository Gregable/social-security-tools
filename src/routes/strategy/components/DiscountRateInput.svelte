<script lang="ts">
import { onDestroy, onMount } from 'svelte';
import InfoTip from '#lib/components/InfoTip.svelte';
import { fetchRecommendedDiscountRate } from '#lib/strategy/data/index.ts';

export let discountRatePercent: number;
/**
 * Whether the user typed this rate or picked a preset. Until they do, the
 * rate follows the Treasury rate. Bind it to state that outlives this
 * component, which fetches the Treasury rate every time it mounts.
 */
export let isUserSet: boolean = false;
export let isStuck: boolean = false;
// Two-way binding now used instead of explicit change callback.
export let onValidityChange: ((isValid: boolean) => void) | undefined =
  undefined;

let highlightInput = false;
/** Only a loaded rate may be shown as the Treasury rate, never the default. */
let treasuryStatus: 'loading' | 'loaded' | 'failed' = 'loading';
let treasuryRate: number | null = null;
let destroyed = false;
let isValid = true;
let errorMessage = '';

const STOCK_PRESETS = [
  { label: 'US Stock 10y expected (3.5%)', shortLabel: '3.5%', value: 3.5 },
  { label: 'US Stock historical (7%)', shortLabel: '7%', value: 7 },
];
$: presetRates =
  treasuryRate === null
    ? STOCK_PRESETS
    : [
        {
          label: `20-year Treasury rate (${treasuryRate}%)`,
          shortLabel: `${treasuryRate}%`,
          value: treasuryRate,
        },
        ...STOCK_PRESETS,
      ];

onDestroy(() => {
  destroyed = true;
});

onMount(async () => {
  // The rate is a decimal (e.g., 0.038 for 3.8%), and the default on failure.
  const { rate, success } = await fetchRecommendedDiscountRate();
  // The bindings still reach the page after this input is gone, and a newer
  // input may have loaded the rate since.
  if (destroyed) return;
  const percent = parseFloat((rate * 100).toFixed(2));
  if (success) treasuryRate = percent;
  treasuryStatus = success ? 'loaded' : 'failed';
  if (!isUserSet) handleDiscountRateChange(percent);
});

// Handle discount rate changes
function handleDiscountRateChange(newValue: number) {
  validateDiscountRate(newValue);
  // Assign to exported prop to trigger two-way binding update in parent.
  discountRatePercent = newValue;
}

function handleUserChange(newValue: number) {
  isUserSet = true;
  handleDiscountRateChange(newValue);
}

// Validate discount rate
function validateDiscountRate(value: number) {
  if (Number.isNaN(value)) {
    isValid = false;
    errorMessage = 'Please enter a valid number';
  } else if (value < 0) {
    isValid = false;
    errorMessage = 'Discount rate cannot be less than 0%';
  } else if (value > 50) {
    isValid = false;
    errorMessage = 'Discount rate cannot exceed 50%';
  } else {
    isValid = true;
    errorMessage = '';
  }
  onValidityChange?.(isValid);
}

// Validate on mount
$: validateDiscountRate(discountRatePercent);
</script>

<div class="discount-rate" class:is-compact={isStuck}>
  <div class="discount-rate-row">
    <label for="discountRate">
      Discount rate (real)
      <InfoTip label="About the discount rate">
        The rate used to convert future benefits into today's dollars. Higher
        rates make earlier filing look relatively better; lower rates favor
        waiting. The Treasury yield is a common conservative choice.
      </InfoTip>
    </label>
    <div class="rate-input-wrap">
      <input
        id="discountRate"
        type="number"
        step="0.1"
        min="0"
        max="50"
        inputmode="decimal"
        value={discountRatePercent}
        on:input={(event) => {
          const value = parseFloat(event.currentTarget.value) || 0;
          handleUserChange(value);
        }}
        class:highlight={highlightInput}
        class:invalid={!isValid}
      />
      <span class="rate-suffix" aria-hidden="true">%</span>
    </div>
    {#if treasuryStatus === 'loading'}
      <button type="button" class="preset-button" disabled>
        <span class="preset-full">20-year Treasury rate (loading)</span>
        <span class="preset-short">Loading</span>
      </button>
    {/if}
    {#each presetRates as preset}
      <button
        type="button"
        class="preset-button"
        class:active={discountRatePercent === preset.value}
        on:click={() => {
          handleUserChange(preset.value);
          highlightInput = true;
        }}
      >
        <span class="preset-full">{preset.label}</span>
        <span class="preset-short">{preset.shortLabel}</span>
      </button>
    {/each}
  </div>
  {#if !isValid && errorMessage}
    <span class="error-message">{errorMessage}</span>
  {/if}
  {#if treasuryStatus === 'failed' && !isUserSet}
    <p class="rate-notice" role="status">
      Couldn't load the current 20-year Treasury rate, so this uses
      {discountRatePercent}%. You can enter a different rate.
    </p>
  {/if}
</div>

<style>
  .discount-rate {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
  }

  .discount-rate-row {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    flex-wrap: wrap;
  }

  .discount-rate-row .rate-input-wrap {
    margin-right: 0.35rem;
  }

  .discount-rate-row label {
    font-weight: 600;
    font-size: 0.95rem;
    color: var(--color-text-strong);
  }

  .rate-input-wrap {
    position: relative;
    width: 100px;
  }

  .rate-input-wrap input {
    width: 100%;
    font-size: 1rem;
    line-height: 1.4;
    padding: 0.6rem 1.75rem 0.6rem 0.75rem;
    border: 1.5px solid var(--color-line-strong);
    border-radius: 6px;
    background-color: var(--color-page);
    color: var(--color-ink);
    font-family: inherit;
    appearance: none;
    transition:
      border-color 0.15s ease,
      box-shadow 0.15s ease;
  }

  .rate-input-wrap input::-webkit-outer-spin-button,
  .rate-input-wrap input::-webkit-inner-spin-button {
    -webkit-appearance: none;
    margin: 0;
  }

  .rate-input-wrap input:focus {
    outline: none;
    border-color: var(--color-navy-line);
    box-shadow: 0 0 0 3px light-dark(rgba(8, 29, 136, 0.15), rgb(100 136 225 / 0.35));
  }

  .rate-input-wrap input.invalid {
    border-color: var(--color-red-line);
    background-color: light-dark(#fef5f5, #2e2121);
  }

  .rate-input-wrap input.invalid:focus {
    box-shadow: 0 0 0 3px light-dark(rgba(212, 53, 28, 0.15), rgb(193 95 77 / 0.24));
  }

  .rate-suffix {
    position: absolute;
    right: 0.75rem;
    top: 50%;
    transform: translateY(-50%);
    color: var(--color-text-muted);
    font-weight: 500;
    pointer-events: none;
    user-select: none;
  }

  .error-message {
    color: var(--color-red-text);
    font-size: 0.85rem;
  }

  .rate-notice {
    margin: 0;
    color: var(--color-red-text);
    font-size: 0.85rem;
  }

  .preset-button {
    padding: 0.35rem 0.7rem;
    font-size: 0.82rem;
    background-color: var(--color-page);
    border: 1px solid var(--color-line-strong);
    border-radius: 6px;
    color: var(--color-text-soft);
    cursor: pointer;
    font-family: inherit;
    transition:
      background-color 0.15s ease,
      border-color 0.15s ease,
      color 0.15s ease;
  }

  .preset-button:disabled {
    cursor: default;
  }

  .preset-button:hover:enabled {
    border-color: var(--color-navy-line);
    color: var(--color-navy-text);
    background-color: var(--color-panel);
  }

  .preset-button.active {
    background-color: var(--color-navy-solid);
    color: var(--color-on-solid);
    border-color: var(--color-navy-line);
  }

  .preset-button:focus-visible {
    outline: 2px solid var(--color-navy-line);
    outline-offset: 2px;
  }

  .preset-short {
    display: none;
  }

  /* Compact (sticky) variant — shrink everything so the discount row
     matches the height of the compact health cards. */
  .discount-rate.is-compact .discount-rate-row {
    gap: 0.4rem;
  }
  .discount-rate.is-compact .discount-rate-row label {
    display: none;
  }
  .discount-rate.is-compact .rate-input-wrap {
    width: 80px;
  }
  .discount-rate.is-compact .rate-input-wrap input {
    font-size: 0.9rem;
    padding: 0.3rem 1.4rem 0.3rem 0.6rem;
  }
  .discount-rate.is-compact .rate-suffix {
    right: 0.55rem;
    font-size: 0.9rem;
  }
  .discount-rate.is-compact .preset-button {
    padding: 0.3rem 0.55rem;
    font-size: 0.8rem;
  }
  .discount-rate.is-compact .rate-notice {
    display: none;
  }
  .discount-rate.is-compact .preset-full {
    display: none;
  }
  .discount-rate.is-compact .preset-short {
    display: inline;
  }

  @media (max-width: 600px) {
    .preset-button {
      width: 100%;
      text-align: center;
    }
  }
</style>
