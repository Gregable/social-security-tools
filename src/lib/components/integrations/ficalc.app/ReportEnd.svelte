<script lang="ts">
import RecipientName from '#lib/components/RecipientName.svelte';
import { recipientFilingDate, spouseFilingDate } from '#lib/context.ts';
import { Money } from '#lib/money.ts';
import { MonthDate } from '#lib/month-time.ts';
import type { Recipient } from '#lib/recipient.ts';
import { IntegrationContext } from '../integration-context';

export let recipient: Recipient;
export let spouse: Recipient | null = null;

const currentMonth = MonthDate.initFromNow();

interface Entry {
  person: Recipient;
  type: 'personal' | 'spousal';
  annualAmount: Money;
  startDate: MonthDate;
}

let recipientEntry: Entry | null = null;
let spouseEntry: Entry | null = null;
let spousalEntry: Entry | null = null;
let entryCount = 0;

$: context = new IntegrationContext($recipient, spouse ? $spouse : null);
$: {
  const primaryDate = $recipientFilingDate;
  if (!primaryDate) {
    recipientEntry = null;
  } else {
    const monthlyBenefit =
      context.higherEarner() === recipient
        ? context.getHigherEarnerPersonalBenefit(primaryDate)
        : context.getLowerEarnerPersonalBenefit(primaryDate);

    recipientEntry = {
      person: recipient,
      type: 'personal',
      annualAmount: monthlyBenefit.times(12),
      startDate: primaryDate,
    };
  }
}

$: {
  const spouseDate = $spouseFilingDate;
  spouseEntry =
    spouse && spouseDate
      ? {
          person: spouse,
          type: 'personal',
          annualAmount: (context.higherEarner() === spouse
            ? context.getHigherEarnerPersonalBenefit(spouseDate)
            : context.getLowerEarnerPersonalBenefit(spouseDate)
          ).times(12),
          startDate: spouseDate,
        }
      : null;
}

$: {
  const lowerEarner = context.lowerEarner();
  const spousalInfo = context.getLowerEarnerSpousalBenefit(
    $recipientFilingDate,
    $spouseFilingDate
  );
  spousalEntry =
    lowerEarner && spousalInfo
      ? {
          person: lowerEarner,
          type: 'spousal',
          annualAmount: spousalInfo.monthlyBenefit.times(12),
          startDate: spousalInfo.startDate,
        }
      : null;
}

$: entryCount =
  (recipientEntry ? 1 : 0) + (spouseEntry ? 1 : 0) + (spousalEntry ? 1 : 0);
$: hasEntries = entryCount > 0;

function yearsIntoRetirement(startDate: MonthDate): number {
  const diffMonths =
    startDate.monthsSinceEpoch() - currentMonth.monthsSinceEpoch();
  if (diffMonths <= 0) return 0;
  return Math.round(diffMonths / 12);
}

function formatAnnual(amount: Money): string {
  return amount.roundToDollar().wholeDollars();
}

type FICalcIncome = {
  name: string;
  value: number;
  inflationAdjusted: boolean;
  delayInflation: boolean;
  startYearNumber: number;
  lastsForever: boolean;
  duration: number;
  disabled: boolean;
};

/** What to call an entry in FI Calc, in the link and when typed in. */
function incomeName(entry: Entry): string {
  const benefit =
    entry.type === 'personal' ? 'Personal benefit' : 'Spousal benefit';
  return `${entry.person.name} – ${benefit}`;
}

function entryToFICalcIncome(entry: Entry): FICalcIncome {
  return {
    name: incomeName(entry),
    value: entry.annualAmount.roundToDollar().value(),
    inflationAdjusted: true,
    delayInflation: false,
    startYearNumber: yearsIntoRetirement(entry.startDate),
    lastsForever: true,
    duration: 1,
    disabled: false,
  };
}

$: fiCalcIncomeArray = [
  recipientEntry && entryToFICalcIncome(recipientEntry),
  spouseEntry && entryToFICalcIncome(spouseEntry),
  spousalEntry && entryToFICalcIncome(spousalEntry),
].filter(Boolean);

function generateFICalcLink(incomeArray: FICalcIncome[]): string {
  if (!incomeArray.length) return 'https://ficalc.app/';
  const param = encodeURIComponent(JSON.stringify(incomeArray));
  return `https://ficalc.app?additionalIncome=${param}`;
}

$: fiCalcUrl = generateFICalcLink(fiCalcIncomeArray);
</script>

<div class="pageBreakAvoid">
  <h2>FI Calc</h2>
  <div class="text">
    <div class="visit-link" style="margin-bottom: 1.5em">
      <a href={fiCalcUrl} target="_blank" rel="noopener">
        <strong
          >Click here to open FI Calc with your Social Security income
          pre-filled</strong
        >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
          <polyline points="15 3 21 3 21 9" />
          <line x1="10" y1="14" x2="21" y2="3" />
        </svg>
      </a>
    </div>
    <p>
      Simply use the link above to open FI Calc with your Social Security income
      already filled in based on the filing dates you selected above. If you
      prefer, you can <a
        href="https://ficalc.app"
        target="_blank"
        rel="noopener"
        >visit FI Calc without pre-filled data
      </a> and enter the values below manually.
    </p>
    <p>
      FI Calc lets you list multiple retirement income streams.
      {#if hasEntries}
        Click <strong>Add Income</strong> in FI Calc and create {entryCount}
        entr{entryCount === 1 ? "y" : "ies"} using the values below.
      {:else}
        Choose filing ages in the charts above and then return here for the
        exact entries to add via FI Calc's <strong>Add Income</strong> modal.
      {/if}
    </p>

    {#if hasEntries}
      <div class="settings-card">
        <h3>For every FI Calc income entry</h3>
        <ul>
          <li>Check <strong>Adjust annually for inflation</strong>.</li>
          <li>
            Keep <strong>Begin adjusting for inflation</strong> set to
            <strong>immediately, at the first year</strong>.
          </li>
          <li>Check <strong>Income repeats indefinitely</strong>.</li>
        </ul>
      </div>

      <ol class="entry-list">
        {#if recipientEntry}
          <li class="entry-item">
            <h3>
              <RecipientName r={recipientEntry.person}>Your</RecipientName> personal
              Social Security
            </h3>
            <div class="field-grid">
              <div>
                <span class="field-label">Suggested FI Calc name</span>
                <span class="field-value">{incomeName(recipientEntry)}</span>
              </div>
              <div>
                <span class="field-label">Annual amount</span>
                <span class="field-value"
                  >{formatAnnual(recipientEntry.annualAmount)}</span
                >
              </div>
              <div>
                <span class="field-label">Income starts</span>
                <span class="field-value">
                  {yearsIntoRetirement(recipientEntry.startDate) === 0
                    ? "0 (already started or starts immediately)"
                    : `${yearsIntoRetirement(recipientEntry.startDate)} years into retirement`}<br
                  />
                  <small
                    >Start month: {recipientEntry.startDate.toFullString()}</small
                  >
                </span>
              </div>
            </div>
          </li>
        {/if}

        {#if spouseEntry}
          <li class="entry-item">
            <h3>
              <RecipientName r={spouseEntry.person} /> personal Social Security
            </h3>
            <div class="field-grid">
              <div>
                <span class="field-label">Suggested FI Calc name</span>
                <span class="field-value">{incomeName(spouseEntry)}</span>
              </div>
              <div>
                <span class="field-label">Annual amount</span>
                <span class="field-value"
                  >{formatAnnual(spouseEntry.annualAmount)}</span
                >
              </div>
              <div>
                <span class="field-label">Income starts</span>
                <span class="field-value">
                  {yearsIntoRetirement(spouseEntry.startDate) === 0
                    ? "0 (already started or starts immediately)"
                    : `${yearsIntoRetirement(spouseEntry.startDate)} years into retirement`}<br
                  />
                  <small>Start month: {spouseEntry.startDate.toFullString()}</small
                  >
                </span>
              </div>
            </div>
          </li>
        {/if}

        {#if spousalEntry}
          <li class="entry-item">
            <h3>
              <RecipientName r={spousalEntry.person} /> spousal Social Security
            </h3>
            <div class="field-grid">
              <div>
                <span class="field-label">Suggested FI Calc name</span>
                <span class="field-value">{incomeName(spousalEntry)}</span>
              </div>
              <div>
                <span class="field-label">Annual amount</span>
                <span class="field-value"
                  >{formatAnnual(spousalEntry.annualAmount)}</span
                >
              </div>
              <div>
                <span class="field-label">Income starts</span>
                <span class="field-value">
                  {yearsIntoRetirement(spousalEntry.startDate) === 0
                    ? "0 (already started or starts immediately)"
                    : `${yearsIntoRetirement(spousalEntry.startDate)} years into retirement`}<br
                  />
                  <small
                    >Start month: {spousalEntry.startDate.toFullString()}</small
                  >
                </span>
              </div>
            </div>
          </li>
        {/if}
      </ol>
    {/if}

    <!-- FI Calc link moved to top -->
  </div>
</div>

<style>
  .text {
    margin: 0 0.5em;
  }

  .text p {
    margin: 1em 0;
  }

  .settings-card {
    background: var(--color-panel);
    border: 1px solid light-dark(#91c2ff, #608fc9);
    border-radius: 8px;
    padding: 1.25em 1.5em;
    margin: 1.5em 0;
  }

  .settings-card h3 {
    margin: 0 0 0.75em 0;
    font-size: 1.05em;
    color: var(--color-steel-text);
  }

  .settings-card ul {
    margin: 0;
    padding-left: 1.3em;
  }

  .settings-card li {
    margin: 0.35em 0;
  }

  .entry-list {
    margin: 1.5em 0;
    padding-left: 1.5em;
  }

  .entry-item {
    margin: 1.75em 0;
  }

  .entry-item h3 {
    margin: 0 0 0.75em 0;
    font-size: 1.1em;
    color: var(--color-blue-text);
  }

  .field-grid {
    display: grid;
    gap: 0.75em;
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    background: var(--color-panel);
    border: 1px solid var(--color-line);
    border-radius: 6px;
    padding: 1em;
  }

  .field-label {
    display: block;
    font-size: 0.8em;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: var(--color-text-muted);
  }

  .field-value {
    font-weight: 600;
    color: var(--color-heading);
  }

  .field-value small {
    font-weight: normal;
    color: var(--color-text-soft);
  }

  .visit-link a {
    display: inline-flex;
    align-items: center;
    gap: 0.4em;
    color: var(--color-blue-text);
    text-decoration: none;
    font-weight: 500;
  }

  .visit-link a:hover {
    text-decoration: underline;
  }

  .visit-link svg {
    width: 1em;
    height: 1em;
  }

</style>
