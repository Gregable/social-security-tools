<script lang="ts">
import HowToReadChart from '#lib/components/HowToReadChart.svelte';
import RecipientName from '#lib/components/RecipientName.svelte';
import type { NoChoiceReasons } from '#lib/components/recommended-filing-card.ts';
import type { Recipient } from '#lib/recipient.ts';
import NoFilingDecisionPanel from './NoFilingDecisionPanel.svelte';
import type {
  CalculationResults,
  CellPosition,
  CellSelectionDetail,
} from '#lib/strategy/ui/index.ts';
import { CalculationStatus } from '#lib/strategy/ui/index.ts';
import { type NoChoiceVariant, noChoiceVariant } from '#lib/strategy/ui/no-choice.ts';
import StrategyMatrix from './StrategyMatrix.svelte';

// Props
export let recipients: [Recipient, Recipient];
export let displayAsAges: boolean;
/**
 * Per recipient, why they have no filing age left to choose (see
 * `noChoiceReason`), or null while they have one, computed with the
 * results. A recipient with no choice gets no grid, because it would carry
 * no information of its own: past 70 or already filed, their filing age is
 * the same in every cell; with no benefit of their own past full retirement
 * age, it only follows the other spouse's filing month (see
 * `clampZeroPiaDepStrategy`).
 */
export let noChoiceReasons: NoChoiceReasons = [null, null];

// Callback props for events
export let onselectcell:
  | ((detail: CellSelectionDetail) => void)
  | undefined = undefined;
export let calculationResults: CalculationResults;
export let deathProbDistribution1: { age: number; probability: number }[];
export let deathProbDistribution2: { age: number; probability: number }[];

// Only recipients who still have a filing decision get a grid.
$: gridIndexes = [0, 1].filter((i) => noChoiceReasons[i] === null);
$: skippedIndex = [0, 1].find((i) => noChoiceReasons[i] !== null);

// When nobody has a grid, the panel names both reasons. The default is a
// placeholder that never renders: the panel only shows once both are set.
$: panelVariant =
  noChoiceReasons[0] !== null && noChoiceReasons[1] !== null
    ? noChoiceVariant([noChoiceReasons[0], noChoiceReasons[1]])
    : ('both-past-seventy' satisfies NoChoiceVariant);

// Shared state for matrix hovering
let hoveredCell: CellPosition | null = null;

// Handle hover cell events from child components
function handleHoverCell(detail: CellPosition | null) {
  hoveredCell = detail;
}
</script>

<div class="result-box">
  {#if gridIndexes.length === 0}
    <!-- Gated on Complete like the grid branch below, so the panel does not
         flash while a calculation is still running. -->
    {#if calculationResults.status() === CalculationStatus.Complete}
      <div class="result-content">
        <NoFilingDecisionPanel variant={panelVariant} />
      </div>
    {/if}
  {:else}
    <div class="result-content">
      <header class="section-header">
        <p class="section-kicker">How death ages shape the strategies</p>
      </header>
      <p class="lede">
        Every combination of lifespans has its own optimal filing strategy. The
        <strong>Recommended Filing Ages</strong> above pick a single strategy
        that works well across all of them; below, see what would be optimal at
        each specific combination.
      </p>
      <p class="caption">
        Each cell shows the optimal filing {displayAsAges ? 'age' : 'date'} for a
        specific <RecipientName r={recipients[0]} />/<RecipientName
          r={recipients[1]}
        /> death-age pair. <em>Taller rows</em> and
        <em>wider columns</em> mark more likely death ages.
        <strong class="hint">Click any cell</strong> to see the full filing
        breakdown for that scenario.
      </p>
      <HowToReadChart>
        <ul>
          <li>
            {#if gridIndexes.length === 1}
              <strong>One matrix:</strong> it shows <RecipientName
                r={recipients[gridIndexes[0]]}
                apos
              /> optimal filing {displayAsAges ? 'age' : 'date'}. It depends on
            {:else}
              <strong>Two matrices:</strong> the left one shows <RecipientName
                r={recipients[0]}
                apos
              /> optimal filing {displayAsAges ? 'age' : 'date'}; the right one
              shows <RecipientName r={recipients[1]} apos />. Both depend on
            {/if}
            <em>both</em> death ages because of survivor benefits.
          </li>
          <li>
            <strong>Row / column position:</strong> <RecipientName
              r={recipients[0]}
              apos
            /> death age is on the side; <RecipientName
              r={recipients[1]}
              apos
            /> is along the top. Each cell is one specific pair.
          </li>
          <li>
            <strong>Row height &amp; column width:</strong> probability of that
            death age. Big cells are likely outcomes; tiny cells are edge cases.
          </li>
          <li>
            <strong>Cell color:</strong> similar strategies share a color, so
            large bands of one color mean the same strategy is optimal across
            many scenarios.
          </li>
          <li>
            <strong>Click a cell</strong> to see the full month-by-month benefit
            breakdown for that death-age pair.
          </li>
        </ul>
        <p>
          <strong>Takeaway:</strong> focus on the large, dense cells. Those are
          the most likely outcomes and they drive the Recommended Filing Ages. A
          single strategy usually covers most of the probability mass, which is
          why one recommendation is useful even across many possible lifespans.
        </p>
      </HowToReadChart>

      {#if calculationResults.status() === CalculationStatus.Complete}
        <div class="matrices-toolbar">
          <span class="toolbar-label">Display filing as</span>
          <div class="segmented" role="group" aria-label="Display filing as">
            <button
              type="button"
              class="seg"
              class:active={!displayAsAges}
              on:click={() => (displayAsAges = false)}
            >
              Date
            </button>
            <button
              type="button"
              class="seg"
              class:active={displayAsAges}
              on:click={() => (displayAsAges = true)}
            >
              Age
            </button>
          </div>
        </div>
      {/if}
    </div>

    {#if calculationResults.status() === CalculationStatus.Complete}
      {#if skippedIndex !== undefined}
        <div class="result-content">
          <p class="no-choice-note">
            {#if noChoiceReasons[skippedIndex] === 'filed'}
              <RecipientName r={recipients[skippedIndex]} /> already receives
              benefits, so there is no grid for them: that filing date is
              settled.
            {:else if noChoiceReasons[skippedIndex] === 'spousal-only'}
              <RecipientName r={recipients[skippedIndex]} /> has no retirement
              benefit of their own and has reached full retirement age, so there
              is no grid for them: their spousal benefit has stopped growing and
              can start only once <RecipientName
                r={recipients[skippedIndex === 0 ? 1 : 0]}
                apos
              /> benefits do, so they should file then.
            {:else}
              <RecipientName r={recipients[skippedIndex]} /> is past 70, so
              there is no grid for them: delayed retirement credits have
              stopped and filing now is their only remaining option.
            {/if}
            The lifespan trade-off below is <RecipientName
              r={recipients[skippedIndex === 0 ? 1 : 0]}
            />'s alone.
          </p>
        </div>
      {/if}
      <div
        class="matrices-container"
        class:single-matrix={gridIndexes.length === 1}
      >
        {#each gridIndexes as recipientIndex (recipientIndex)}
          <StrategyMatrix
            {recipientIndex}
            {recipients}
            {calculationResults}
            {deathProbDistribution1}
            {deathProbDistribution2}
            {hoveredCell}
            {displayAsAges}
            onhovercell={handleHoverCell}
            {onselectcell}
          />
        {/each}
      </div>
    {/if}
  {/if}
</div>

<style>
  .result-box {
    margin-top: 0.75rem;
  }

  .no-choice-note {
    margin: 0 0 1rem;
    padding: 0.75rem 1rem;
    background: var(--color-panel);
    border-radius: 8px;
    font-size: 0.92rem;
    line-height: 1.55;
    color: var(--color-text);
  }

  /* The section heading, prose, and toolbar stay in the same 1200px column
     as the rest of the page. The matrices below break out to full viewport
     because the dense data needs every pixel. */
  .result-content {
    max-width: 1200px;
    margin: 0 auto;
    padding: 0 0.5rem;
  }

  .section-header {
    padding-bottom: 0.5rem;
    margin-bottom: 0.6rem;
    border-bottom: 1px solid var(--color-line);
  }

  .section-kicker {
    margin: 0;
    font-size: 0.75rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--color-text-muted);
  }

  .lede {
    max-width: 72ch;
    margin: 0.6rem 0 0;
    font-size: 0.95rem;
    color: var(--color-text-strong);
    line-height: 1.5;
  }

  .caption {
    max-width: 72ch;
    margin: 0.35rem 0 0;
    font-size: 0.85rem;
    color: var(--color-text-muted);
    line-height: 1.5;
  }

  .matrices-toolbar {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 0.65rem;
    margin-top: 1.5rem;
    padding: 0.5rem 0;
    border-bottom: 1px solid var(--color-line);
  }

  .toolbar-label {
    font-size: 0.78rem;
    color: var(--color-text-muted);
    font-weight: 500;
  }

  .caption em {
    font-style: normal;
    color: var(--color-text-soft);
    font-weight: 500;
  }

  .caption .hint {
    color: var(--color-navy-text);
    font-weight: 600;
  }

  .segmented {
    display: inline-flex;
    background: var(--color-blue-panel);
    border: 1px solid var(--color-line);
    border-radius: 8px;
    padding: 3px;
    flex-shrink: 0;
  }

  .seg {
    font: inherit;
    border: none;
    background: transparent;
    color: var(--color-text-soft);
    padding: 0.35rem 0.9rem;
    font-size: 0.88rem;
    font-weight: 500;
    border-radius: 6px;
    cursor: pointer;
    transition:
      background-color 0.15s ease,
      color 0.15s ease,
      box-shadow 0.15s ease;
  }

  .seg:hover:not(.active) {
    color: var(--color-navy-text);
  }

  .seg.active {
    background: var(--color-page);
    color: var(--color-navy-text);
    font-weight: 600;
    box-shadow: 0 1px 2px light-dark(rgba(11, 17, 48, 0.08), rgb(0 0 0 / 0.21));
  }

  .seg:focus-visible {
    outline: 2px solid var(--color-navy-line);
    outline-offset: 2px;
  }

  .matrices-container {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 2rem;
    margin-top: 1rem;
    padding: 0 0.5rem;
  }

  /* With only one recipient still facing a decision, a half-width grid
     stranded on the left reads as a missing second chart. */
  .matrices-container.single-matrix {
    grid-template-columns: minmax(0, 1fr);
    max-width: 900px;
    margin-inline: auto;
  }

  @media (max-width: 768px) {
    .matrices-container {
      grid-template-columns: 1fr;
      gap: 2rem;
    }
  }
</style>
