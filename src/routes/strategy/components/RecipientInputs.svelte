<script lang="ts">
  import { Birthdate } from "#lib/birthday.ts";
  import BirthdateInput from "#lib/components/BirthdateInput.svelte";
  import InfoTip from "#lib/components/InfoTip.svelte";
  import RecipientName from "#lib/components/RecipientName.svelte";
  import { currentMonthDate } from "#lib/components/recommended-filing-card.ts";
  import { Money } from "#lib/money.ts";
  import type { Recipient } from "#lib/recipient.ts";
  import {
    type AlreadyFiledInput,
    isEligibleToHaveFiled,
  } from "#lib/strategy/calculations/already-filed.ts";
  import { onMount } from "svelte";
  import FiledMonthInput from "./FiledMonthInput.svelte";

  /** Bounds for any four-digit year typed into this form. */
  const YEAR_INPUT_RANGE = { min: 1900, max: 2100 };

  export let recipients: [Recipient, Recipient];
  export let piaValues: [number | null, number | null];
  export let birthdateInputs: [string, string];
  export let isSingle: boolean = false;
  export let continueDisabled: boolean = true;
  export let errorMessage: string | null = null;
  /**
   * Per recipient, the month benefits actually started, or null. Couple mode
   * only; the control never renders in single mode.
   */
  export let alreadyFiled: AlreadyFiledInput = [null, null];

  export let onUpdate: (() => void) | undefined = undefined;
  export let onValidityChange: ((isValid: boolean) => void) | undefined =
    undefined;
  export let oncontinue: (() => void) | undefined = undefined;
  export let onstartover: (() => void) | undefined = undefined;
  /**
   * Single mode: switches to widowed mode, keeping what has been entered.
   * Offered because a widow(er) who picks "Just me" gets a plan that ignores
   * survivor benefits.
   */
  export let onswitchtowidowed: (() => void) | undefined = undefined;

  let birthdates: [Birthdate | null, Birthdate | null] = [null, null];
  let birthdateValidity: boolean[] = [false, false];

  let piaValidity: boolean[] = [false, false];
  let piaErrors: string[] = ["", ""];

  const currentDate = currentMonthDate();

  // Per recipient, whether the "already receives benefits" answer is
  // complete. Reported by FiledMonthInput: false while its box is ticked with
  // no valid month, which blocks Continue the same way an empty PIA does.
  let filedValid: [boolean, boolean] = [true, true];

  $: isValid = isSingle
    ? birthdateValidity[0] && piaValidity[0]
    : birthdateValidity[0] &&
      birthdateValidity[1] &&
      piaValidity[0] &&
      piaValidity[1] &&
      filedValid[0] &&
      filedValid[1];

  $: onValidityChange?.(isValid);

  onMount(() => {
    birthdateInputs.forEach((dateStr, index) => {
      if (!dateStr) return;
      const [yearStr, monthStr, dayStr] = dateStr.split("-");
      const year = Number(yearStr);
      const month = Number(monthStr);
      const day = Number(dayStr);
      // Range-check before constructing Birthdate: FromYMD throws on
      // out-of-range values (e.g. year < 1900), which would otherwise
      // surface as an unhandled exception inside onMount.
      if (
        year >= YEAR_INPUT_RANGE.min &&
        year <= YEAR_INPUT_RANGE.max &&
        month >= 1 &&
        month <= 12 &&
        day >= 1 &&
        day <= 31
      ) {
        birthdates[index] = Birthdate.FromYMD(year, month - 1, day);
      }
    });
    // Seed PIA validity from the current values so Continue's disabled state
    // is correct on first render.
    for (let i = 0; i < 2; i++) validatePia(i, piaValues[i]);
  });

  function handleBirthdateChange(index: number, newBirthdate: Birthdate) {
    if (newBirthdate) {
      const newDateStr = formatDateForInput(newBirthdate);
      birthdateInputs[index] = newDateStr;
      birthdateInputs = [...birthdateInputs];
      recipients[index].birthdate = newBirthdate;
      recipients = [...recipients];
      // A birthdate that makes the person too young to have filed unmounts
      // their FiledMonthInput, so its last published value and validity must
      // be reset here; nothing else will. An eligible birthdate change is
      // handled by the child, which re-validates against its new prop.
      if (!isEligibleToHaveFiled(newBirthdate, currentDate)) {
        alreadyFiled[index] = null;
        alreadyFiled = [...alreadyFiled];
        filedValid[index] = true;
        filedValid = [...filedValid];
      }
      onUpdate?.();
    }
  }

  function handleFiledValidityChange(index: number, isValid: boolean) {
    filedValid[index] = isValid;
    filedValid = [...filedValid];
  }

  function handlePiaChange(index: number, value: number | null) {
    validatePia(index, value);
    piaValues[index] = value;
    piaValues = [...piaValues];
    if (value !== null && !Number.isNaN(value)) {
      recipients[index].setPia(Money.from(value));
      recipients = [...recipients];
    }
    onUpdate?.();
  }

  function validatePia(index: number, value: number | null) {
    if (value === null) {
      piaValidity[index] = false;
      piaErrors[index] = "Enter a PIA";
    } else if (Number.isNaN(value) || value < 0) {
      piaValidity[index] = false;
      piaErrors[index] = "PIA cannot be negative";
    } else if (value > 10000) {
      piaValidity[index] = false;
      piaErrors[index] =
        "PIA seems unusually high (max typical value is around $4,000)";
    } else {
      piaValidity[index] = true;
      piaErrors[index] = "";
    }
    piaValidity = [...piaValidity];
    piaErrors = [...piaErrors];
  }

  function parsePiaInput(raw: string): number | null {
    if (raw.trim() === "") return null;
    const n = parseFloat(raw);
    return Number.isNaN(n) ? null : n;
  }

  function handleNameChange(index: number, event: Event) {
    const name = (event.target as HTMLInputElement).value;
    recipients[index].name = name;
    recipients = [...recipients];
    onUpdate?.();
  }

  function handleGenderChange(index: number, event: Event) {
    const gender = (event.target as HTMLSelectElement).value;
    recipients[index].gender = gender as "male" | "female" | "blended";
    recipients = [...recipients];
    onUpdate?.();
  }

  function handleSubmit() {
    if (!continueDisabled) oncontinue?.();
  }

  function formatDateForInput(birthdate: Birthdate | null): string {
    if (!birthdate) return "";
    const year = birthdate.layBirthYear();
    const month = (birthdate.layBirthMonth() + 1).toString().padStart(2, "0");
    const day = birthdate.layBirthDayOfMonth().toString().padStart(2, "0");
    return `${year}-${month}-${day}`;
  }
</script>

<form
  class="form-wrapper"
  class:single={isSingle}
  on:submit|preventDefault={handleSubmit}
>
  <header class="form-header">
    <div class="form-title-block">
      <h2>Tell us about {isSingle ? "you" : "you and your spouse"}</h2>
      <p class="form-hint">
        A few quick details to find your optimal filing strategy.
      </p>
      {#if isSingle && onswitchtowidowed}
        <p class="form-hint">
          Widowed? Survivor benefits can change the best strategy.
          <button type="button" class="link-btn" on:click={onswitchtowidowed}
            >Plan as a surviving spouse</button
          >
        </p>
      {/if}
    </div>
    <button
      type="button"
      class="back-btn"
      on:click={() => onstartover?.()}
    >
      <svg
        class="back-arrow"
        viewBox="0 0 16 16"
        width="14"
        height="14"
        fill="none"
        stroke="currentColor"
        stroke-width="1.75"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M10 3 5 8l5 5" />
      </svg>
      Start over
    </button>
  </header>

  <div class="input-grid" class:single={isSingle}>
    {#each recipients as recipient, i}
      {#if !isSingle || i === 0}
        {@const birthdate = birthdates[i]}
        <div class="recipient-column">
        {#if !isSingle}
          <div class="input-pair">
            <div class="input-group">
              <label for="name{i}">
                Name
                <InfoTip label="Why we ask for a name">
                  Shown throughout the results so you can tell strategies
                  apart, especially when comparing options for a couple.
                </InfoTip>
              </label>
              <input
                id="name{i}"
                type="text"
                value={recipient.name}
                on:input={(event) => handleNameChange(i, event)}
              />
            </div>
            <div class="input-group">
              <label for="gender{i}">
                <RecipientName r={recipient} apos>Your</RecipientName> gender
                <InfoTip label="Why we ask for gender">
                  SSA mortality tables differ by sex, so we use this to
                  estimate life expectancy. Leave as <em>Unspecified</em> for
                  a blended estimate.
                </InfoTip>
              </label>
              <select
                id="gender{i}"
                value={recipient.gender}
                on:change={(event) => handleGenderChange(i, event)}
                class="select-input"
              >
                <option value="blended">Unspecified</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
              </select>
            </div>
          </div>
        {:else}
          <div class="input-group">
            <label for="gender{i}">
              <RecipientName r={recipient} apos>Your</RecipientName> gender
              <InfoTip label="Why we ask for gender">
                SSA mortality tables differ by sex, so we use this to estimate
                life expectancy. Leave as <em>Unspecified</em> for a blended
                estimate.
              </InfoTip>
            </label>
            <select
              id="gender{i}"
              value={recipient.gender}
              on:change={(event) => handleGenderChange(i, event)}
              class="select-input"
            >
              <option value="blended">Unspecified</option>
              <option value="male">Male</option>
              <option value="female">Female</option>
            </select>
          </div>
        {/if}
        <div class="input-group">
          <label for="birthdate{i}">
            <RecipientName r={recipient} apos>Your</RecipientName> birthdate
          </label>
          <BirthdateInput
            bind:birthdate={birthdates[i]}
            bind:isValid={birthdateValidity[i]}
            onchange={(event) => handleBirthdateChange(i, event.birthdate)}
            inputId={`birthdate${i}`}
          />
        </div>
        <!-- Directly under the birthdate, because the birthdate is what makes
             it appear: only someone who is at least 62 this month could have
             filed, so nobody younger ever sees the control. It also comes
             before PIA so the PIA field can react to the answer. Couple mode
             only. -->
        {#if !isSingle && birthdate !== null && isEligibleToHaveFiled(birthdate, currentDate)}
          <FiledMonthInput
            {recipient}
            {birthdate}
            {currentDate}
            inputId={`filed${i}`}
            yearRange={YEAR_INPUT_RANGE}
            bind:value={alreadyFiled[i]}
            onchange={() => onUpdate?.()}
            onvaliditychange={(isValid) => handleFiledValidityChange(i, isValid)}
          />
        {/if}
        <div class="input-group">
          <label for="pia{i}">
            <RecipientName r={recipient} apos>Your</RecipientName> Primary Insurance
            Amount (PIA)
          </label>
          <div class="currency-input">
            <span class="currency-prefix" aria-hidden="true">$</span>
            <input
              id="pia{i}"
              class="pia-input"
              type="number"
              step="any"
              min="0"
              inputmode="decimal"
              value={piaValues[i] ?? ""}
              class:invalid={piaValues[i] !== null && !piaValidity[i]}
              on:input={(event) =>
                handlePiaChange(i, parsePiaInput(event.currentTarget.value))}
            />
          </div>
          {#if piaValues[i] !== null && !piaValidity[i] && piaErrors[i]}
            <span class="error-message">{piaErrors[i]}</span>
          {/if}
          {#if alreadyFiled[i] !== null || !filedValid[i]}
            <!-- Someone already receiving benefits has a reduced or increased
                 monthly check in hand, and that is the number they are most
                 likely to type here. Shown as soon as the box is ticked, before
                 the month is filled in, so it is read before the PIA is. -->
            <p class="pia-note">
              Enter the PIA from your Social Security statement, not the
              monthly amount you receive.
            </p>
          {/if}
          <a class="pia-helper" href="/calculator" tabindex="-1">
            <span>Don't know your PIA? Start here first</span>
            <svg
              class="pia-helper-arrow"
              viewBox="0 0 16 16"
              width="14"
              height="14"
              fill="none"
              stroke="currentColor"
              stroke-width="1.75"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M6 3l5 5-5 5" />
            </svg>
          </a>
        </div>
      </div>
    {/if}
  {/each}
</div>

{#if errorMessage}
  <div class="error-banner" role="alert">
    <p class="error-text">{errorMessage}</p>
    <p class="error-help">
      Reloading the page and trying again often clears it. If it keeps
      happening, <a href="/contact">let us know</a>.
    </p>
  </div>
{/if}

<div class="actions">
  <button
    type="submit"
    class="continue-button"
    disabled={continueDisabled}
    title={continueDisabled ? "Fill in all required fields to continue" : ""}
  >
    Continue →
  </button>
</div>
</form>

<style>
  .form-wrapper.single {
    max-width: 560px;
    margin: 0 auto;
  }

  .form-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 1rem;
    margin-bottom: 1.75rem;
  }
  .form-title-block {
    flex: 1 1 auto;
    min-width: 0;
  }
  .form-header h2 {
    margin: 0;
    font-size: 1.5rem;
    font-weight: 700;
    color: var(--color-ink);
    letter-spacing: -0.01em;
    line-height: 1.2;
  }
  .form-hint {
    margin: 0.4rem 0 0;
    font-size: 0.95rem;
    color: var(--color-text-muted);
    line-height: 1.45;
  }
  .link-btn {
    padding: 0;
    border: none;
    background: none;
    color: var(--color-navy-text);
    font: inherit;
    font-weight: 600;
    text-decoration: underline;
    cursor: pointer;
  }
  .link-btn:hover,
  .link-btn:focus-visible {
    color: var(--color-navy-text);
  }
  .back-btn {
    flex: 0 0 auto;
    background: var(--color-page);
    border: 1px solid var(--color-line-strong);
    color: var(--color-text-soft);
    padding: 0.4rem 0.75rem;
    border-radius: 6px;
    font-family: inherit;
    font-size: 0.9rem;
    font-weight: 500;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    transition:
      border-color 0.15s ease,
      color 0.15s ease,
      background-color 0.15s ease;
  }
  .back-btn:hover,
  .back-btn:focus-visible {
    border-color: var(--color-navy-line);
    color: var(--color-navy-text);
    background-color: var(--color-panel);
    outline: none;
  }
  .back-arrow {
    display: block;
    transition: transform 0.15s ease;
  }
  .back-btn:hover .back-arrow,
  .back-btn:focus-visible .back-arrow {
    transform: translateX(-2px);
  }

  .input-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 2.5rem;
  }
  .input-grid.single {
    grid-template-columns: 1fr;
  }
  .recipient-column {
    display: flex;
    flex-direction: column;
    gap: 1.15rem;
  }
  .input-pair {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 1rem;
  }
  .input-group {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
  }
  .input-group label {
    font-weight: 600;
    font-size: 0.95rem;
    color: var(--color-text-strong);
  }
  .input-group input:not([type="range"]),
  .select-input {
    font-size: 1rem;
    line-height: 1.4;
    padding: 0.65rem 0.85rem;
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
  .input-group input:not([type="range"]):focus,
  .select-input:focus {
    outline: none;
    border-color: var(--color-navy-line);
    box-shadow: 0 0 0 3px light-dark(rgba(8, 29, 136, 0.15), rgb(0 0 0 / 0.39));
  }
  .input-group input.invalid {
    border-color: var(--color-red-line);
    background-color: light-dark(#fef5f5, #2e2121);
  }
  .input-group input.invalid:focus {
    box-shadow: 0 0 0 3px light-dark(rgba(212, 53, 28, 0.15), rgb(193 95 77 / 0.24));
  }
  .error-message {
    color: var(--color-red-text);
    font-size: 0.85rem;
    margin-top: 0.15rem;
  }
  .currency-input {
    position: relative;
    max-width: 180px;
  }
  .currency-prefix {
    position: absolute;
    left: 0.85rem;
    top: 50%;
    transform: translateY(-50%);
    color: var(--color-text-muted);
    font-weight: 500;
    pointer-events: none;
    user-select: none;
  }
  .input-group input.pia-input {
    width: 100%;
    padding-left: 1.75rem;
  }
  .pia-note {
    margin: 0.35rem 0 0;
    font-size: 0.85rem;
    line-height: 1.4;
    color: var(--color-heading);
  }
  .pia-helper {
    margin-top: 0.45rem;
    font-size: 0.85rem;
    color: var(--color-navy-text);
    text-decoration: none;
    font-weight: 500;
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    width: fit-content;
    transition: color 0.15s ease;
  }
  .pia-helper:hover span,
  .pia-helper:focus-visible span {
    text-decoration: underline;
  }
  .pia-helper:hover,
  .pia-helper:focus-visible {
    color: var(--color-navy-text);
    outline: none;
  }
  .pia-helper-arrow {
    display: block;
    transition: transform 0.15s ease;
  }
  .pia-helper:hover .pia-helper-arrow,
  .pia-helper:focus-visible .pia-helper-arrow {
    transform: translateX(2px);
  }
  .select-input {
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%23374151' d='M10.293 3.293L6 7.586 1.707 3.293A1 1 0 00.293 4.707l5 5a1 1 0 001.414 0l5-5a1 1 0 10-1.414-1.414z'/%3E%3C/svg%3E");
    background-repeat: no-repeat;
    background-position: right 12px center;
    padding-right: 32px;
  }

  .error-banner {
    margin-top: 1.25rem;
    padding: 0.7rem 0.95rem;
    background: light-dark(#fef5f5, #2e2121);
    border: 1px solid light-dark(#f0c5c0, #573633);
    color: light-dark(#a1241a, #ffa192);
    border-radius: 6px;
    font-size: 0.9rem;
  }

  .error-text {
    margin: 0;
  }

  .error-help {
    margin: 0.4rem 0 0;
    font-size: 0.85rem;
    opacity: 0.85;
  }

  .error-help a {
    color: inherit;
  }

  .actions {
    margin-top: 1.75rem;
    display: flex;
    justify-content: flex-end;
    align-items: center;
  }
  .continue-button {
    background-color: var(--color-navy-solid);
    color: var(--color-on-solid);
    border: none;
    padding: 0.75rem 1.75rem;
    border-radius: 6px;
    cursor: pointer;
    font-size: 1rem;
    font-weight: 600;
    font-family: inherit;
    box-shadow: 0 1px 2px light-dark(rgba(11, 17, 48, 0.18), rgb(0 0 0 / 0.47));
    transition:
      background-color 0.15s ease,
      transform 0.15s ease,
      box-shadow 0.15s ease;
  }
  .continue-button:hover:not(:disabled) {
    background-color: var(--color-navy-solid-strong);
    transform: translateY(-1px);
    box-shadow: 0 6px 14px light-dark(rgba(11, 17, 48, 0.28), rgb(0 0 0 / 0.73));
  }
  .continue-button:focus-visible:not(:disabled) {
    background-color: var(--color-navy-solid-strong);
    box-shadow:
      0 0 0 3px light-dark(rgba(8, 29, 136, 0.3), rgb(0 0 0 / 0.75)),
      0 4px 12px light-dark(rgba(11, 17, 48, 0.25), rgb(0 0 0 / 0.65));
    outline: none;
  }
  .continue-button:active:not(:disabled) {
    transform: translateY(0);
    box-shadow: 0 1px 2px light-dark(rgba(11, 17, 48, 0.25), rgb(0 0 0 / 0.65));
  }
  .continue-button:disabled {
    background-color: light-dark(#c7ccd6, #404040);
    cursor: not-allowed;
    box-shadow: none;
  }

  @media (max-width: 768px) {
    .input-grid {
      grid-template-columns: 1fr;
      gap: 1.5rem;
    }
    .input-pair {
      grid-template-columns: 1fr;
    }
  }
</style>
