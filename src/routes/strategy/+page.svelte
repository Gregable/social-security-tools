<script lang="ts">
  import { onDestroy, onMount, tick } from "svelte";
  import { slide } from "svelte/transition";
  import { cubicOut } from "svelte/easing";
  import Header from "#lib/components/Header.svelte";
  import {
    type DeathProbability,
    getDeathProbabilityDistribution,
  } from "#lib/life-tables.ts";
  import { Birthdate } from "#lib/birthday.ts";
  import { Money } from "#lib/money.ts";
  import { MonthDate } from "#lib/month-time.ts";
  import { Recipient } from "#lib/recipient.ts";
  import {
    type AlreadyFiled,
    type AlreadyFiledInput,
    isEligibleToHaveFiled,
    NOT_FILED,
  } from "#lib/strategy/calculations/already-filed.ts";
  import {
    emptyWidowedInput,
    type WidowedInput,
    widowedSnapshot,
  } from "#lib/strategy/calculations/late-spouse.ts";
  import {
    createWidowedContext,
    earliestModelableDeathAgeWidowed,
    type WidowedContext,
  } from "#lib/strategy/calculations/widowed-optimizer.ts";
  import {
    strategyShareUrl,
    widowedInputFromParams,
  } from "#lib/strategy/ui/share-url.ts";
  import type { StrategyMode } from "#lib/strategy/ui/strategy-mode.ts";
  import { nothingToPlanProblem } from "#lib/strategy/ui/nothing-to-plan.ts";
  import {
    type WidowedRecommendation,
    widowedRecommendation,
  } from "#lib/strategy/ui/widowed-advice.ts";
  import {
    WIDOWED_PLOT_SERIES,
    widowedResultsByDeathAge,
  } from "#lib/strategy/ui/widowed-results.ts";
  import { optimalStrategyCoupleFast } from "#lib/strategy/calculations/optimal-strategy-fast.ts";
  import {
    earliestModelableDeathAge,
    optimalStrategySingle,
  } from "#lib/strategy/calculations/strategy-calc.ts";
  import {
    anyChoiceLeft,
    currentMonthDate,
    type NoChoiceReasons,
    noChoiceReasons,
  } from "#lib/components/recommended-filing-card.ts";
  import {
    CalculationResults,
    CalculationStatus,
    type CellSelectionDetail,
    type DeathAgeBucket,
    generateMonthlyBuckets,
    generateThreeYearBuckets,
    isWidowedResult,
    type SelectedLabels,
  } from "#lib/strategy/ui/index.ts";
  import { writable } from "svelte/store";
  import posthog from "posthog-js";
  import { UrlParams } from "#lib/url-params.ts";
  import LockedSummary from "./components/LockedSummary.svelte";
  import ModePicker from "./components/ModePicker.svelte";
  import StrategyIntro from "./components/StrategyIntro.svelte";
  import NoFilingDecisionPanel from "./components/NoFilingDecisionPanel.svelte";
  import RecipientInputs from "./components/RecipientInputs.svelte";
  import ScenarioDetail from "./components/ScenarioDetail.svelte";
  import ScenarioDetailSingle from "./components/ScenarioDetailSingle.svelte";
  import ScenarioDetailWidowed from "./components/ScenarioDetailWidowed.svelte";
  import StrategyMatrixDisplay from "./components/StrategyMatrixDisplay.svelte";
  import StrategyPlotSingle from "./components/StrategyPlotSingle.svelte";
  import TunableAssumptions from "./components/TunableAssumptions.svelte";
  import WidowedHeadline from "./components/WidowedHeadline.svelte";
  import WidowedInputs from "./components/WidowedInputs.svelte";
  import {
    expectedNPVSingle,
    expectedNPVCoupleOptimized,
    type FilingAgeResult,
    type CoupleFilingAgeResult,
  } from "#lib/strategy/calculations/expected-npv.ts";
  import OptimalStrategyHeadline from "#lib/components/OptimalStrategyHeadline.svelte";
  import {
    WebApplicationSchema,
    renderActionSchema,
    renderWebsiteSocialMeta,
  } from "#lib/schema-org.ts";

  const pageTitle =
    "Social Security Filing Strategy Optimizer - SSA.tools";
  const pageDescription =
    "Find the Social Security filing strategy that maximizes your expected lifetime benefits. Free optimizer for singles, couples, and widows or widowers that accounts for life expectancy and a discount rate.";
  const pageUrl = "https://ssa.tools/strategy";
  const pageImage = "/strategy-og.png";
  const pageImageAlt =
    "Recommended Social Security filing ages for a couple, with expected combined lifetime benefit";

  const webAppSchema = new WebApplicationSchema();
  webAppSchema.url = pageUrl;
  webAppSchema.name = pageTitle;
  webAppSchema.description = pageDescription;

  const strategyActionJsonLd = renderActionSchema({
    name: "Optimize Social Security filing strategy",
    description:
      "Pre-populate the SSA.tools strategy optimizer from URL hash parameters. Finds the claim age(s) that maximize expected lifetime benefits. Supplying both pia2 and dob2 switches the optimizer to couple mode; adding died2 makes recipient 2 a late spouse and switches it to widowed mode.",
    urlTemplate:
      "https://ssa.tools/strategy#pia1={pia1}&dob1={dob1}&name1={name1?}&gender1={gender1?}&filed1={filed1?}&pia2={pia2?}&dob2={dob2?}&name2={name2?}&gender2={gender2?}&filed2={filed2?}&died2={died2?}&disabled2={disabled2?}&survfiled1={survfiled1?}",
    targetUrl: pageUrl,
    parameters: [
      {
        name: "pia1",
        description:
          "Primary Insurance Amount in whole US dollars for recipient 1.",
        required: true,
        valuePattern: "^\\d+$",
      },
      {
        name: "dob1",
        description: "Date of birth for recipient 1 in YYYY-MM-DD format.",
        required: true,
        valuePattern: "^\\d{4}-\\d{2}-\\d{2}$",
      },
      {
        name: "name1",
        description: "Display name for recipient 1.",
        required: false,
      },
      {
        name: "gender1",
        description:
          "Mortality table for recipient 1: male, female, or blended (default).",
        required: false,
        valuePattern: "^(male|female|blended)$",
      },
      {
        name: "filed1",
        description:
          "Month recipient 1's own retirement benefits started, YYYY-MM, if they already receive them. Couple and widowed modes only.",
        required: false,
        valuePattern: "^\\d{4}-\\d{2}$",
      },
      {
        name: "pia2",
        description:
          "Spouse's Primary Insurance Amount in whole US dollars (couple mode, or widowed mode with died2).",
        required: false,
        valuePattern: "^\\d+$",
      },
      {
        name: "dob2",
        description: "Spouse's date of birth in YYYY-MM-DD format.",
        required: false,
        valuePattern: "^\\d{4}-\\d{2}-\\d{2}$",
      },
      {
        name: "name2",
        description: "Spouse's display name. Ignored in widowed mode.",
        required: false,
      },
      {
        name: "gender2",
        description:
          "Mortality table for spouse: male, female, or blended (default). Ignored in widowed mode.",
        required: false,
        valuePattern: "^(male|female|blended)$",
      },
      {
        name: "filed2",
        description:
          "Month the spouse started retirement benefits, YYYY-MM. In widowed mode, a month before they died; it takes precedence over disabled2.",
        required: false,
        valuePattern: "^\\d{4}-\\d{2}$",
      },
      {
        name: "died2",
        description:
          "Month the spouse died, YYYY-MM. Switches the optimizer to widowed mode, which plans when to start survivor benefits and recipient 1's own benefit. Any died2 selects widowed mode; a value that is not a valid month is left for the user to enter.",
        required: false,
        valuePattern: "^\\d{4}-\\d{2}$",
      },
      {
        name: "disabled2",
        description:
          "Widowed mode: 1 if the late spouse was receiving disability benefits. Ignored when filed2 is present.",
        required: false,
        valuePattern: "^1$",
      },
      {
        name: "survfiled1",
        description:
          "Widowed mode: month recipient 1's survivor benefits started, YYYY-MM, if they already receive them.",
        required: false,
        valuePattern: "^\\d{4}-\\d{2}$",
      },
    ],
  });

  const MIN_FILING_AGE = 62;
  const REACTIVE_DEBOUNCE_MS = 200;
  const STALE_RESULTS_MESSAGE =
    "These figures are out of date — we could not recompute them for your " +
    "latest changes.";
  const REJECTED_RATE_MESSAGE =
    "These figures do not include your latest changes. They will update once " +
    "the discount rate is from 0% to 50%.";

  type Stage = "mode" | "form" | "results";
  let stage: Stage = "mode";

  // The intro under the picker explains the tool to someone who has not
  // used it yet. Once the page moves past the picker, by a pick or by a
  // link that opens on the form, the intro stays away until the page is
  // reloaded or left, including when Start over brings the picker back.
  let showIntro = true;
  $: if (stage !== "mode") showIntro = false;

  const calculationResultsStore = writable<CalculationResults>(
    new CalculationResults()
  );
  let calculationResults: CalculationResults;
  const unsubscribeResults = calculationResultsStore.subscribe(
    (v) => (calculationResults = v)
  );
  onDestroy(unsubscribeResults);

  let deathAgeBuckets1: DeathAgeBucket[] = [];
  let deathAgeBuckets2: DeathAgeBucket[] = [];
  let deathProbDistribution1: DeathProbability[] = [];
  let deathProbDistribution2: DeathProbability[] = [];
  let displayAsAges: boolean = true;
  let optimalSingleResult: FilingAgeResult | undefined = undefined;
  let optimalCoupleResult: CoupleFilingAgeResult | undefined = undefined;
  let optimalWidowedResult: WidowedRecommendation | undefined = undefined;
  // The widowed-mode inputs the current results were computed from, so the
  // results stage describes one set of inputs even if the form changes.
  let resultsWidowedContext: WidowedContext | null = null;

  // Read `mode` in logic: the derived flags below update on the next tick.
  let mode: StrategyMode = "couple";
  $: isSingle = mode === "single";
  $: isWidowed = mode === "widowed";
  let birthdateInputs: [string, string] = ["", ""];
  let piaValues: [number | null, number | null] = [null, null];
  // Per recipient, the month benefits actually started, or null. Couple mode
  // only. Kept with the other form inputs rather than on Recipient: the
  // calculator's filing-date stores mean "what if", this means "what happened".
  let alreadyFiled: AlreadyFiledInput = [null, null];
  // Widowed mode: the late spouse (recipients[1] holds their birthdate and
  // PIA) and which of the survivor's benefits have already started.
  let widowedInput: WidowedInput = emptyWidowedInput();

  const DEFAULT_DISCOUNT_RATE_PERCENT = 2.5;
  let discountRatePercent: number = DEFAULT_DISCOUNT_RATE_PERCENT;
  // Whether the user typed the rate or picked a preset, rather than leaving
  // it to follow the Treasury rate. Kept here because the rate's input is
  // unmounted, and forgets it, whenever the results stage is left.
  let discountRateIsUserSet = false;
  // The rate the current results were computed with, and whether the user had
  // set it.
  let resultsDiscountRatePercent: number = DEFAULT_DISCOUNT_RATE_PERCENT;
  let resultsDiscountRateIsUserSet = false;

  let recipientInputsValid = false;
  let discountRateValid = true;
  let formErrorMessage: string | null = null;
  // Set when a recompute triggered from the results stage fails. The form's
  // banner is not mounted there, so the results stage needs its own.
  let recomputeErrorMessage: string | null = null;
  // Why the results on screen are not for the inputs on screen, if so.
  $: staleMessage = discountRateValid
    ? recomputeErrorMessage
    : REJECTED_RATE_MESSAGE;

  let debounceTimer: ReturnType<typeof setTimeout> | null = null;
  // Counts the runs started and abandoned. A run whose number is no longer
  // the latest one is out of date.
  let latestRun = 0;
  // Counts the uses of Start over, to give each new start a new form. The old
  // one is still sliding away when the next mode is picked quickly, and would
  // come back with what was typed into it.
  let startOvers = 0;

  let tunableSentinelEl: HTMLDivElement | null = null;
  let widgetEndSentinelEl: HTMLDivElement | null = null;
  let tunableWrapperEl: HTMLDivElement | null = null;
  let tunableIsStuck = false;
  let tunablePastWidget = false;
  let tunableExpandedHeight = 0;
  let tunableObserver: IntersectionObserver | null = null;
  let widgetEndObserver: IntersectionObserver | null = null;
  let tunableResizeObserver: ResizeObserver | null = null;
  // The sticky compact bar overflows on narrow viewports and the placeholder
  // it reserves leaves a visible gap. Disable the sticky behavior below this
  // breakpoint and let the tunables flow normally.
  let tunableMobileMq: MediaQueryList | null = null;
  let tunableMobile = false;
  const handleTunableMqChange = (e: MediaQueryListEvent | MediaQueryList) => {
    tunableMobile = e.matches;
    if (tunableMobile) tunableIsStuck = false;
  };

  let widgetAnchorEl: HTMLDivElement | null = null;
  let scenarioAnchorEl: HTMLElement | null = null;
  let backToMatrixTimer: ReturnType<typeof setTimeout> | null = null;

  $: observeTunableSentinel(tunableSentinelEl);
  $: observeWidgetEndSentinel(widgetEndSentinelEl);
  $: observeTunableWrapper(tunableWrapperEl);

  function observeTunableSentinel(el: HTMLDivElement | null) {
    tunableObserver?.disconnect();
    tunableObserver = null;
    if (!el || typeof IntersectionObserver === "undefined") return;
    tunableObserver = new IntersectionObserver(
      (entries) => {
        if (entries.length === 0) return;
        tunableIsStuck = !entries[0].isIntersecting && !tunableMobile;
      },
      { threshold: 0 }
    );
    tunableObserver.observe(el);
  }

  function observeWidgetEndSentinel(el: HTMLDivElement | null) {
    widgetEndObserver?.disconnect();
    widgetEndObserver = null;
    if (!el || typeof IntersectionObserver === "undefined") return;
    // rootMargin shrinks the top of the observer's root by 40% of the
    // viewport, so the sentinel "leaves" intersection — and the bar
    // begins to hide — once the bottom of the widget is 40% down from the
    // top of the real viewport. That makes the bar fade as the widget
    // starts to slide out, rather than waiting until it's fully gone.
    widgetEndObserver = new IntersectionObserver(
      (entries) => {
        if (entries.length === 0) return;
        const entry = entries[0];
        const triggerLine = window.innerHeight * 0.4;
        tunablePastWidget = entry.boundingClientRect.top < triggerLine;
      },
      { rootMargin: "-40% 0px 0px 0px", threshold: 0 }
    );
    widgetEndObserver.observe(el);
  }

  function observeTunableWrapper(el: HTMLDivElement | null) {
    tunableResizeObserver?.disconnect();
    tunableResizeObserver = null;
    if (!el || typeof ResizeObserver === "undefined") return;
    tunableResizeObserver = new ResizeObserver(() => {
      // Only track size while expanded — that's the "natural" height the
      // spacer needs to reserve when we flip to fixed/compact.
      if (!tunableIsStuck) {
        tunableExpandedHeight = el.offsetHeight;
      }
    });
    tunableResizeObserver.observe(el);
  }

  onMount(() => {
    tunableMobileMq = window.matchMedia("(max-width: 768px)");
    handleTunableMqChange(tunableMobileMq);
    tunableMobileMq.addEventListener("change", handleTunableMqChange);

    hydrateFromHash();
  });

  function parseBirthdate(dateStr: string): Birthdate | null {
    const parts = dateStr.split("-");
    if (parts.length !== 3) return null;
    const year = Number(parts[0]);
    const month = Number(parts[1]) - 1;
    const day = Number(parts[2]);
    if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) return null;
    try {
      return Birthdate.FromYMD(year, month, day);
    } catch {
      return null;
    }
  }

  function hydrateFromHash() {
    const params = new UrlParams(window.location.hash);
    if (!params.hasValidRecipientParams()) return;

    try {
      const dob1 = params.getRecipientDob()!;
      const bd1 = parseBirthdate(dob1);
      if (!bd1) return;

      const dob2 = params.getSpouseDob();
      const bd2 =
        params.getSpousePia() !== null && dob2 !== null
          ? parseBirthdate(dob2)
          : null;
      mode = bd2 === null
        ? "single"
        : params.hasSpouseDeathMonth()
          ? "widowed"
          : "couple";

      // Mirror handleModeSelect: couple mode needs markFirst/markSecond so
      // RecipientName renders colored names.
      if (mode === "couple") {
        recipients[0].markFirst();
        recipients[1].markSecond();
      }

      const pia1 = params.getRecipientPia()!;
      birthdateInputs[0] = dob1;
      piaValues[0] = pia1;
      recipients[0].setPia(Money.from(pia1));
      recipients[0].birthdate = bd1;
      if (params.getRecipientName()) recipients[0].name = params.getRecipientName()!;
      recipients[0].gender = params.getRecipientGender();

      if (bd2 !== null) {
        const pia2 = params.getSpousePia()!;
        birthdateInputs[1] = dob2!;
        piaValues[1] = pia2;
        recipients[1].setPia(Money.from(pia2));
        recipients[1].birthdate = bd2;
        // The form re-validates a restored month only for someone old
        // enough to show the control. A hand-edited link can mark an
        // under-62 person as filed; drop that here so it never reaches the
        // optimizer, which refuses it. Restore always lands on the form
        // stage, where the month inputs re-validate on mount, and widowed
        // mode checks its whole snapshot again on Continue.
        const restoredNow = currentMonthDate();
        if (mode === "widowed") {
          widowedInput = widowedInputFromParams(params, bd1, restoredNow);
        } else {
          if (params.getSpouseName()) recipients[1].name = params.getSpouseName()!;
          recipients[1].gender = params.getSpouseGender();
          const restored = [
            params.getRecipientFiledMonth(),
            params.getSpouseFiledMonth(),
          ];
          alreadyFiled = [
            isEligibleToHaveFiled(bd1, restoredNow) ? restored[0] : null,
            isEligibleToHaveFiled(bd2, restoredNow) ? restored[1] : null,
          ];
        }
      }

      birthdateInputs = [...birthdateInputs];
      piaValues = [...piaValues];
      recipients = [...recipients];
      stage = "form";
    } catch (error) {
      // A link this page wrote always restores; a hand-edited one might
      // not. Start over at the mode picker rather than leave the form half
      // filled in.
      console.warn("Could not restore the form from this link:", error);
      handleStartOver();
    }
  }

  onDestroy(() => {
    tunableObserver?.disconnect();
    widgetEndObserver?.disconnect();
    tunableResizeObserver?.disconnect();
    tunableMobileMq?.removeEventListener("change", handleTunableMqChange);
    abandonRuns();
    cancelBackToMatrix();
  });

  $: formIsValid = recipientInputsValid && discountRateValid;

  // Why each recipient has no filing choice left (past 70, already filed, or
  // with no benefit of their own past full retirement age; see
  // noChoiceReason), or null while they have one, and the month that was
  // worked out for. The headline and the grids need to know so they do not
  // present that as a decision. Assigned inside calculateStrategyMatrix
  // together with the results it describes — deriving it reactively from
  // live form state would let it flip a card to "File now" while the figures
  // beside it still belong to the previous birthdate.
  let resultsNoChoice: NoChoiceReasons = [null, null];
  let resultsMonth: MonthDate = currentMonthDate();
  $: hasFilingChoice = resultsNoChoice.map((reason) => reason === null) as [
    boolean,
    boolean,
  ];
  // The filed months the current results were computed with; see
  // resultsNoChoice for why this is not derived reactively from the form.
  let resultsAlreadyFiled: AlreadyFiled = NOT_FILED;
  // Whether the results leave anyone a start date to choose. When nobody
  // has one, the advice is the same however long anyone lives and whatever
  // the discount rate, so the page leaves out those tunable assumptions,
  // the scenario details that use them and, in widowed mode, the death-age
  // chart. The headlines drop their expected value on the same rule (see
  // anyChoiceLeft).
  $: hasChoiceLeft = anyChoiceLeft(mode, hasFilingChoice, optimalWidowedResult);
  $: discountRate = discountRatePercent / 100;
  $: shareUrl = strategyShareUrl({
    mode,
    recipients,
    piaValues,
    birthdateInputs,
    alreadyFiled,
    widowed: widowedInput,
  });

  $: maybeScheduleReactiveRecompute(
    recipients[0].healthMultiplier,
    mode === "couple" ? recipients[1].healthMultiplier : 0,
    discountRatePercent,
    mode
  );

  function maybeScheduleReactiveRecompute(
    _h1: number,
    _h2: number,
    _d: number,
    _m: StrategyMode
  ): void {
    if (stage !== "results") return;
    if (!formIsValid) return;
    scheduleRecompute();
  }

  function cancelRecompute(): void {
    if (debounceTimer !== null) clearTimeout(debounceTimer);
    debounceTimer = null;
  }

  /** Makes any run that is scheduled or still loading come to nothing. */
  function abandonRuns(): void {
    cancelRecompute();
    latestRun++;
  }

  function scheduleRecompute(): void {
    cancelRecompute();
    debounceTimer = setTimeout(() => {
      debounceTimer = null;
      calculateStrategyMatrix()
        .then((finished) => {
          if (finished) recomputeErrorMessage = null;
        })
        .catch((err) => {
          console.error("Reactive recompute failed:", err);
          // The figures still on screen were computed for the previous
          // inputs. Leaving them unlabelled is worse than showing nothing:
          // they look like an answer to what the user just typed.
          recomputeErrorMessage = STALE_RESULTS_MESSAGE;
        });
    }, REACTIVE_DEBOUNCE_MS);
  }

  let recipients: [Recipient, Recipient] = initializeRecipients();

  function handleRecipientUpdate() {
    recipients = [...recipients];
    // Continue, and what it had to say, were about the answers as they were.
    // On the results stage the change itself schedules a new run.
    abandonRuns();
    formErrorMessage = null;
    // A speculative refresh while the user is still typing. Failures here are
    // not worth interrupting them for: calculateStrategyMatrix awaits the
    // same function on Continue, and surfaces the error then.
    updateDeathProbabilityDistributions().catch((error) => {
      console.warn("Error updating death probability distributions:", error);
    });
  }

  type DeathDistributions = [DeathProbability[], DeathProbability[]];
  let latestDistributions: Promise<DeathDistributions>;

  function fetchDeathProbabilityDistributions(): Promise<DeathDistributions> {
    const currentDate = currentMonthDate();
    return Promise.all([
      getDeathProbabilityDistribution(recipients[0], currentDate),
      // Widowed mode has one living person. A late spouse's life table means
      // nothing, and for an old enough birth year it does not exist.
      mode === "widowed"
        ? []
        : getDeathProbabilityDistribution(recipients[1], currentDate),
    ]);
  }

  /**
   * The answer to the newest request. Responses can arrive in any order, so if
   * a newer request was made while one was out, its answer is out of date, and
   * so is its failure.
   */
  async function newestDistributions(): Promise<DeathDistributions> {
    const request = latestDistributions;
    try {
      const distributions = await request;
      if (request === latestDistributions) return distributions;
    } catch (error) {
      if (request === latestDistributions) throw error;
    }
    return newestDistributions();
  }

  /**
   * Loads mortality data and rebuilds the death-age buckets.
   *
   * Throws rather than swallowing. Returning quietly on failure leaves the
   * buckets empty, and an empty bucket list still runs to "Complete" with
   * nothing in it — which is exactly how the over-70 bug stayed invisible.
   */
  async function updateDeathProbabilityDistributions() {
    latestDistributions = fetchDeathProbabilityDistributions();
    [deathProbDistribution1, deathProbDistribution2] =
      await newestDistributions();

    // Widowed mode's death-age buckets come from calculateStrategyMatrix,
    // which knows when the survivor's benefits can start.
    if (mode === "widowed") {
      if (deathProbDistribution1.length === 0) {
        throw new Error(
          "empty mortality distribution; life-table data is missing or unusable"
        );
      }
      return;
    }

    // Monthly buckets start at the first death age that admits any filing at
    // all: the later of "now" and the earliest month the recipient could file.
    // A death age below that leaves the optimizer nothing to search — it is
    // not a scenario worth modelling, and asking about it is what produced
    // the "file at age 0" result. currentAge() is whole years, so the month
    // precision has to come from earliestFiling.
    // No MIN_FILING_AGE floor needed: earliestFiling is never below 62.
    const currentDate = currentMonthDate();
    const startAgeMonths1 = earliestModelableDeathAge(
      recipients[0],
      currentDate
    ).asMonths();

    // Three-year buckets represent each bucket by its midpoint (start + 18
    // months), so they clear the earliest filing age without this adjustment.
    const startAge1Years = Math.max(
      MIN_FILING_AGE,
      recipients[0].birthdate.currentAge()
    );
    const startAge2Years = Math.max(
      MIN_FILING_AGE,
      recipients[1].birthdate.currentAge()
    );

    deathAgeBuckets1 = mode === "single"
      ? generateMonthlyBuckets(startAgeMonths1, deathProbDistribution1)
      : generateThreeYearBuckets(startAge1Years, deathProbDistribution1);
    deathAgeBuckets2 = generateThreeYearBuckets(
      startAge2Years,
      deathProbDistribution2
    );

    // A run over no mortality data is a failure, not a result. (The bucket
    // generators always emit a final open-ended bucket, so bucket count is
    // not the thing to check; an empty distribution is.)
    if (
      deathProbDistribution1.length === 0 ||
      (mode !== "single" && deathProbDistribution2.length === 0)
    ) {
      throw new Error(
        "empty mortality distribution; life-table data is missing or unusable"
      );
    }
  }

  function initializeRecipients(): [Recipient, Recipient] {
    const recipient1 = new Recipient();
    const recipient2 = new Recipient();
    recipient1.name = "Self";
    recipient2.name = "Spouse";
    recipient1.setPia(Money.from(0));
    recipient2.setPia(Money.from(0));
    return [recipient1, recipient2];
  }

  function snapshotHealthMultipliers(): [number, number] {
    return [recipients[0].healthMultiplier, recipients[1].healthMultiplier];
  }

  function handleModeSelect(selected: StrategyMode) {
    posthog.capture("Strategy: Mode Selected", { mode: selected });
    mode = selected;
    // Couple mode marks the two recipients so <RecipientName> shows their
    // colored names. Single and widowed modes leave recipient1's default
    // (only=true) intact so <RecipientName> renders slot content ("Your")
    // instead; the late spouse is never named that way.
    if (selected === "couple") {
      recipients[0].markFirst();
      recipients[1].markSecond();
      if (recipients[1].name === "") recipients[1].name = "Spouse";
      recipients = [...recipients];
    }
    stage = "form";
  }

  /**
   * From the choices at the end of the intro, far down the page. The form
   * replaces everything on screen, so show it from the top. The jump is
   * instant: the site scrolls smoothly by default, which would animate up
   * a page that has just collapsed.
   */
  function handleIntroModeSelect(selected: StrategyMode) {
    handleModeSelect(selected);
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  /**
   * From the single-mode form: a widow(er) who picked "Just me" switches to
   * widowed mode, keeping their own details.
   */
  function handleSwitchToWidowed() {
    posthog.capture("Strategy: Mode Selected", {
      mode: "widowed",
      source: "single-form",
    });
    abandonRuns();
    mode = "widowed";
    formErrorMessage = null;
    // A scenario left open under the single results is not one of these.
    calculationResults.clearSelectedCell();
  }

  async function handleContinue() {
    formErrorMessage = null;
    recomputeErrorMessage = null;
    // The form checks each answer as it is entered. This catches what it
    // could not see, such as a month restored from a hand-edited link, or
    // every PIA being $0, and names the problem rather than reporting a
    // failure on our end or a plan with nothing in it.
    const nothingToPlan = nothingToPlanProblem(mode, piaValues);
    if (nothingToPlan !== null) {
      formErrorMessage = nothingToPlan;
      return;
    }
    if (mode === "widowed") {
      const result = widowedSnapshot(
        recipients[0],
        recipients[1],
        widowedInput,
        currentMonthDate()
      );
      if (result.kind === "problem") {
        formErrorMessage = result.problem;
        return;
      }
    }
    try {
      const finished = await calculateStrategyMatrix();
      if (!finished) return;
      posthog.capture("Strategy: Results Computed", { mode });
      stage = "results";
    } catch (error) {
      console.error("Continue failed:", error);
      // Every input the form accepts should produce a result, so reaching
      // here means a bug on our side rather than bad data. Say so: telling
      // people to "check your inputs" sends them hunting for a mistake they
      // did not make.
      formErrorMessage =
        "Something went wrong while working out your results. This looks " +
        "like a problem on our end, not with what you entered.";
    }
  }

  function handleEdit() {
    abandonRuns();
    // The rate's input is about to go away, and its message with it. Drop a
    // rate it rejected, or the form could not continue and would not say why.
    if (!discountRateValid) {
      discountRatePercent = resultsDiscountRatePercent;
      discountRateIsUserSet = resultsDiscountRateIsUserSet;
      discountRateValid = true;
    }
    stage = "form";
  }

  function handleStartOver() {
    abandonRuns();
    formErrorMessage = null;
    recomputeErrorMessage = null;
    // Preserve health tunings across Start over — they're exploration state,
    // not identity data.
    const prevHealth = snapshotHealthMultipliers();
    birthdateInputs = ["", ""];
    piaValues = [null, null];
    alreadyFiled = [null, null];
    widowedInput = emptyWidowedInput();
    resultsWidowedContext = null;
    optimalWidowedResult = undefined;
    discountRatePercent = DEFAULT_DISCOUNT_RATE_PERCENT;
    discountRateIsUserSet = false;
    discountRateValid = true;
    recipients = initializeRecipients();
    recipients[0].healthMultiplier = prevHealth[0];
    recipients[1].healthMultiplier = prevHealth[1];
    calculationResultsStore.set(new CalculationResults());
    startOvers++;
    stage = "mode";
  }

  /**
   * Works out the results for the current inputs and shows them. Returns
   * whether it did. It does not if, while the life tables loaded, a newer run
   * started, this one was abandoned, or an input became invalid.
   */
  async function calculateStrategyMatrix(): Promise<boolean> {
    const run = ++latestRun;
    // Loading the tables is the only wait, so nothing can change after it.
    try {
      await updateDeathProbabilityDistributions();
    } catch (error) {
      if (run !== latestRun) return false;
      throw error;
    }
    if (run !== latestRun || !formIsValid) return false;

    // Read after the wait, during which another scenario can be opened.
    const prevSelected = calculationResults.getSelectedLabels();
    const currentDate = currentMonthDate();
    if (mode === "widowed") {
      calculateWidowed(currentDate, prevSelected);
      return true;
    }
    const single = mode === "single";

    const next = new CalculationResults(
      deathAgeBuckets1.length,
      single ? 1 : deathAgeBuckets2.length
    );
    next.beginRun();

    // Single mode never has a filed spouse. A copy, so the results keep
    // describing these inputs when the form changes.
    const filedSnapshot: AlreadyFiled = single
      ? NOT_FILED
      : [alreadyFiled[0], alreadyFiled[1]];
    // Computed here but assigned only once the run has fully succeeded,
    // together with the results it describes. If a loop below throws, the
    // store keeps the previous results, and this flag must keep describing
    // those — not the inputs that just failed.
    const nextNoChoice = noChoiceReasons(
      recipients[0],
      single ? null : recipients[1],
      currentDate,
      filedSnapshot
    );

    if (single) {
      for (let i = 0; i < deathAgeBuckets1.length; i++) {
        const bucket1 = deathAgeBuckets1[i];
        const deathAge1 = bucket1.expectedAge;
        const finalDate = recipients[0].birthdate.dateAtLayAge(deathAge1);

        const [optimalFilingAge, netPresentValue] = optimalStrategySingle(
          recipients[0],
          finalDate,
          currentDate,
          discountRate
        );

        next.set(i, 0, {
          deathAge1: bucket1.label,
          bucket1,
          filingAge1: optimalFilingAge,
          totalBenefit: Money.fromCents(netPresentValue),
          filingAge1Years: optimalFilingAge.years(),
          filingAge1Months: optimalFilingAge.modMonths(),
        });
      }
    } else {
      for (let i = 0; i < deathAgeBuckets1.length; i++) {
        for (let j = 0; j < deathAgeBuckets2.length; j++) {
          const bucket1 = deathAgeBuckets1[i];
          const bucket2 = deathAgeBuckets2[j];
          const deathAge1 = bucket1.expectedAge;
          const deathAge2 = bucket2.expectedAge;

          const finalDates: [MonthDate, MonthDate] = [
            recipients[0].birthdate.dateAtLayAge(deathAge1),
            recipients[1].birthdate.dateAtLayAge(deathAge2),
          ];

          const [optimalFilingAge1, optimalFilingAge2, netPresentValue] =
            optimalStrategyCoupleFast(
              recipients,
              finalDates,
              currentDate,
              discountRate,
              filedSnapshot
            );

          next.set(i, j, {
            deathAge1: bucket1.label,
            deathAge2: bucket2.label,
            bucket1,
            bucket2,
            filingAge1: optimalFilingAge1,
            filingAge2: optimalFilingAge2,
            totalBenefit: Money.fromCents(netPresentValue),
            filingAge1Years: optimalFilingAge1.years(),
            filingAge1Months: optimalFilingAge1.modMonths(),
            filingAge2Years: optimalFilingAge2.years(),
            filingAge2Months: optimalFilingAge2.modMonths(),
          });
        }
      }
    }
    next.completeRun();

    let nextSingleResult: FilingAgeResult | undefined;
    let nextCoupleResult: CoupleFilingAgeResult | undefined;
    if (single) {
      const singleResults = expectedNPVSingle(
        recipients[0],
        currentDate,
        discountRate,
        deathProbDistribution1
      );
      nextSingleResult =
        singleResults.length > 0 ? singleResults[0] : undefined;
    } else {
      const coupleResults = expectedNPVCoupleOptimized(
        recipients,
        currentDate,
        discountRate,
        [deathProbDistribution1, deathProbDistribution2],
        filedSnapshot
      );
      nextCoupleResult =
        coupleResults.length > 0 ? coupleResults[0] : undefined;
    }

    if (prevSelected) {
      next.setSelectedByLabels(prevSelected.rowLabel, prevSelected.colLabel);
    }

    // Everything the results stage renders changes in one step, so the
    // headline, the grids and the flag that re-skins them always describe
    // the same run.
    resultsNoChoice = nextNoChoice;
    resultsMonth = currentDate;
    resultsAlreadyFiled = filedSnapshot;
    resultsDiscountRatePercent = discountRatePercent;
    resultsDiscountRateIsUserSet = discountRateIsUserSet;
    optimalSingleResult = nextSingleResult;
    optimalCoupleResult = nextCoupleResult;
    calculationResultsStore.set(next);
    return true;
  }

  /**
   * The widowed-mode run: the best plan for each death age, for the chart,
   * and the plan with the highest expected value, for the headline. Like the
   * other modes, it assigns its results only once all of it has succeeded.
   */
  function calculateWidowed(
    currentDate: MonthDate,
    prevSelected: SelectedLabels | null
  ) {
    const result = widowedSnapshot(
      recipients[0],
      recipients[1],
      widowedInput,
      currentDate
    );
    if (result.kind === "problem") {
      // handleContinue checks the same snapshot first, so reaching here is a
      // bug rather than bad input.
      throw new Error(`widowed-mode inputs rejected: ${result.problem}`);
    }
    const { lateSpouse, filed } = result.snapshot;
    const context = createWidowedContext(
      recipients[0],
      lateSpouse,
      currentDate,
      discountRate,
      filed
    );
    // Before the first month a benefit could start nothing is paid, so
    // there is no plan to find; the buckets start there.
    const buckets = generateMonthlyBuckets(
      earliestModelableDeathAgeWidowed(context).asMonths(),
      deathProbDistribution1
    );
    const next = widowedResultsByDeathAge(context, buckets);
    const recommendation = widowedRecommendation(
      context,
      deathProbDistribution1
    );
    if (prevSelected) {
      next.setSelectedByLabels(prevSelected.rowLabel, prevSelected.colLabel);
    }

    deathAgeBuckets1 = buckets;
    deathAgeBuckets2 = [];
    resultsWidowedContext = context;
    resultsDiscountRatePercent = discountRatePercent;
    resultsDiscountRateIsUserSet = discountRateIsUserSet;
    optimalWidowedResult = recommendation;
    calculationResultsStore.set(next);
  }

  function cancelBackToMatrix() {
    if (backToMatrixTimer !== null) clearTimeout(backToMatrixTimer);
    backToMatrixTimer = null;
  }

  async function handleCellSelect(detail: CellSelectionDetail) {
    cancelBackToMatrix();
    calculationResults.setSelectedByLabels(detail.deathAge1, detail.deathAge2);
    calculationResultsStore.set(calculationResults);
    await tick();
    scenarioAnchorEl?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function handleSinglePointSelect(
    detail: { rowIndex: number } | null
  ) {
    cancelBackToMatrix();
    if (detail === null) {
      calculationResults.clearSelectedCell();
      calculationResultsStore.set(calculationResults);
      return;
    }
    calculationResults.setSelectedCell(detail.rowIndex, 0);
    calculationResultsStore.set(calculationResults);
    await tick();
    scenarioAnchorEl?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function handleBackToMatrix() {
    widgetAnchorEl?.scrollIntoView({ behavior: "smooth", block: "start" });
    // Clear the selection after the smooth scroll has had time to start, so
    // the scenario card stays visible during the scroll-out and only unmounts
    // once the user has reached the matrix. Picking another scenario first
    // cancels this.
    cancelBackToMatrix();
    backToMatrixTimer = setTimeout(() => {
      backToMatrixTimer = null;
      calculationResults.clearSelectedCell();
      calculationResultsStore.set(calculationResults);
    }, 450);
  }
</script>

<svelte:head>
  <title>{pageTitle}</title>
  <meta name="description" content={pageDescription} />
  <link rel="canonical" href={pageUrl} />

  <!-- Open Graph / Social Meta Tags -->
  {@html renderWebsiteSocialMeta({
    url: pageUrl,
    title: pageTitle,
    description: pageDescription,
    image: pageImage,
    imageAlt: pageImageAlt,
  })}

  <!-- Structured Data -->
  {@html webAppSchema.render()}
  {@html strategyActionJsonLd}
</svelte:head>

<Header active="Strategy" />

<main>
  <div class="limited-width">
    {#if stage === "mode"}
      <header
        class="page-hero"
        transition:slide={{ duration: 320, easing: cubicOut }}
      >
        <h1 class="page-hero__title">
          Find your <span class="accent">optimal</span> filing strategy
        </h1>
        <p class="page-hero__lede">
          See the Social Security filing strategy that maximizes your expected
          benefits across every plausible life span. <em>Optimal</em> means
          the largest total, adjusted by a discount rate so a dollar today is
          worth more than a dollar in the future.
        </p>
      </header>
    {/if}

    {#if stage === "mode"}
      <section
        class="stage-section"
        transition:slide={{ duration: 320, easing: cubicOut }}
      >
        <ModePicker onselect={handleModeSelect} />
      </section>
    {/if}

    {#if stage === "form"}
      <section
        class="stage-section"
        transition:slide={{ duration: 320, easing: cubicOut }}
      >
        {#key startOvers}
          {#if isWidowed}
            <WidowedInputs
              {recipients}
              bind:piaValues
              bind:birthdateInputs
              bind:widowedInput
              continueDisabled={!formIsValid}
              errorMessage={formErrorMessage}
              onUpdate={handleRecipientUpdate}
              onValidityChange={(isValid) => (recipientInputsValid = isValid)}
              oncontinue={handleContinue}
              onstartover={handleStartOver}
            />
          {:else}
            <RecipientInputs
              {recipients}
              {isSingle}
              bind:piaValues
              bind:birthdateInputs
              bind:alreadyFiled
              continueDisabled={!formIsValid}
              errorMessage={formErrorMessage}
              onUpdate={handleRecipientUpdate}
              onValidityChange={(isValid) => (recipientInputsValid = isValid)}
              oncontinue={handleContinue}
              onstartover={handleStartOver}
              onswitchtowidowed={isSingle ? handleSwitchToWidowed : undefined}
            />
          {/if}
        {/key}
      </section>
    {/if}

    {#if stage === "results"}
      <section
        class="stage-section"
        transition:slide={{ duration: 320, easing: cubicOut }}
      >
        <LockedSummary
          {recipients}
          {mode}
          lateSpouse={resultsWidowedContext?.lateSpouse ?? null}
          {shareUrl}
          onedit={handleEdit}
        />
      </section>
    {/if}
  </div>

  <!-- Outside the width limit above, so its band can run the width of the
       window. No transition: a slide would animate this tall block away
       under the form, and a link that opens on the form (from the
       calculator or a share link) would open on that collapse. -->
  {#if showIntro}
    <div class="intro-bleed">
      <StrategyIntro onselect={handleIntroModeSelect} />
    </div>
  {/if}

  {#if stage === "results"}
    {#if hasChoiceLeft}
    <div class="tunable-sentinel" bind:this={tunableSentinelEl}></div>
    <!-- Placeholder reserves the element's natural expanded height in flow
         while the sticky is detached (position: fixed) in stuck/compact
         mode, so the document height never changes. -->
    <div
      class="tunable-placeholder"
      style:height={tunableIsStuck ? `${tunableExpandedHeight}px` : "0"}
    ></div>
    <div
      class="tunable-sticky-outer"
      class:is-stuck={tunableIsStuck}
      class:is-hidden={tunableIsStuck && tunablePastWidget}
      bind:this={tunableWrapperEl}
    >
      <div class="limited-width tunable-sticky-inner">
        <TunableAssumptions
          {recipients}
          isSingle={mode !== "couple"}
          isStuck={tunableIsStuck}
          bind:discountRatePercent
          bind:discountRateIsUserSet
          onRecipientUpdate={handleRecipientUpdate}
          onDiscountRateValidityChange={(isValid) =>
            (discountRateValid = isValid)}
        />
      </div>
    </div>
    {/if}

    <section class="calculation-section">
      {#if staleMessage}
        <div class="limited-width">
          <p class="stale-banner" role="alert">{staleMessage}</p>
        </div>
      {/if}
      {#if calculationResults.status() === CalculationStatus.Complete}
        <div class="limited-width" class:is-stale={staleMessage}>
          {#if isWidowed}
            {#if optimalWidowedResult}
              <WidowedHeadline recommendation={optimalWidowedResult} />
            {/if}
          {:else}
            <OptimalStrategyHeadline
              {isSingle}
              singleResult={optimalSingleResult}
              coupleResult={optimalCoupleResult}
              {recipients}
              noChoiceReasons={resultsNoChoice}
              currentDate={resultsMonth}
              alreadyFiled={resultsAlreadyFiled}
              onAlreadyFiledHint={isSingle ? undefined : handleEdit}
            />
          {/if}
        </div>
        <div
          class="widget-anchor"
          bind:this={widgetAnchorEl}
        >
          {#if isWidowed}
            {#if !hasChoiceLeft}
              <div class="limited-width">
                <NoFilingDecisionPanel variant="widowed" />
              </div>
            {:else}
              <StrategyPlotSingle
                recipient={recipients[0]}
                {calculationResults}
                deathProbDistribution={deathProbDistribution1}
                bind:displayAsAges
                onselectpoint={handleSinglePointSelect}
                series={WIDOWED_PLOT_SERIES}
                minFilingAgeMonths={60 * 12}
                widowed
              />
            {/if}
          {:else if isSingle && !hasFilingChoice[0]}
            <div class="limited-width">
              <NoFilingDecisionPanel />
            </div>
          {:else if isSingle}
            <StrategyPlotSingle
              recipient={recipients[0]}
              {calculationResults}
              deathProbDistribution={deathProbDistribution1}
              bind:displayAsAges
              onselectpoint={handleSinglePointSelect}
            />
          {:else}
            <StrategyMatrixDisplay
              {recipients}
              {calculationResults}
              {deathProbDistribution1}
              {deathProbDistribution2}
              noChoiceReasons={resultsNoChoice}
              bind:displayAsAges
              onselectcell={handleCellSelect}
            />
          {/if}
        </div>
        <div
          class="widget-end-sentinel"
          bind:this={widgetEndSentinelEl}
        ></div>
      {/if}
    </section>
    <section
      class="limited-width scenario-anchor"
      bind:this={scenarioAnchorEl}
    >
      <!-- A selection restored from an earlier run would otherwise reopen a
           scenario under results with nothing left to choose. -->
      {#if hasChoiceLeft}
      {#if calculationResults.getSelectedCellData() && mode === "couple"}
        {#key calculationResults.getSelectedCellData()}
          <ScenarioDetail
            {recipients}
            result={calculationResults.getSelectedCellData()}
            discountRate={resultsDiscountRatePercent / 100}
            alreadyFiled={resultsAlreadyFiled}
            noChoiceReasons={resultsNoChoice}
            bind:displayAsAges
            onBack={handleBackToMatrix}
          />
        {/key}
      {/if}
      {#if calculationResults.getSelectedCellData() && isSingle}
        {#key calculationResults.getSelectedCellData()}
          <ScenarioDetailSingle
            recipient={recipients[0]}
            result={calculationResults.getSelectedCellData()}
            discountRate={resultsDiscountRatePercent / 100}
            bind:displayAsAges
            onBack={handleBackToMatrix}
          />
        {/key}
      {/if}
      {#if isWidowed && resultsWidowedContext}
        {@const selected = calculationResults.getSelectedCellData()}
        {#if selected && isWidowedResult(selected)}
          {#key selected}
            <ScenarioDetailWidowed
              context={resultsWidowedContext}
              result={selected}
              bind:displayAsAges
              onBack={handleBackToMatrix}
            />
          {/key}
        {/if}
      {/if}
      {/if}
    </section>
  {/if}
</main>

<style>
  main {
    margin: 0 0;
    padding: 0;
    font-family: "Lato", -apple-system, BlinkMacSystemFont, sans-serif;
  }

  .limited-width {
    max-width: 1200px;
    margin: 0 auto;
    padding: 0.5rem;
  }

  .stale-banner {
    margin: 0.75rem auto;
    padding: 0.7rem 0.95rem;
    background: var(--color-amber-panel);
    border: 1px solid light-dark(#e8cf9a, #4b3e21);
    color: light-dark(#7a5606, #dfb774);
    border-radius: 6px;
    font-size: 0.9rem;
  }

  /* Dim figures that no longer match the inputs on screen, so they are not
     read as the answer to what the user just changed. */
  .limited-width.is-stale {
    opacity: 0.55;
  }

  .page-hero {
    padding: 2.75rem 0.25rem 2.25rem;
    margin: 0;
    text-align: center;
  }

  .page-hero__title {
    color: var(--color-ink);
    font-family: inherit;
    font-size: 2.5rem;
    font-weight: 900;
    line-height: 1.1;
    letter-spacing: -0.01em;
    margin: 0 0 1rem;
  }

  .page-hero__title .accent {
    color: var(--color-navy-text);
  }

  .page-hero__lede {
    color: var(--color-text-soft);
    font-family: inherit;
    font-size: 1.125rem;
    line-height: 1.55;
    max-width: 62ch;
    margin: 0 auto;
  }

  .page-hero__lede em {
    font-style: normal;
    font-weight: 700;
    color: var(--color-text);
  }

  @media (max-width: 640px) {
    .page-hero {
      padding: 1.75rem 0.25rem 1.25rem;
    }

    .page-hero__title {
      font-size: 1.875rem;
    }

    .page-hero__lede {
      font-size: 1rem;
    }
  }

  .stage-section {
    margin-bottom: 0;
  }

  .tunable-sentinel {
    position: relative;
    height: 1px;
    width: 100%;
    margin-bottom: -1px;
    pointer-events: none;
  }

  .tunable-placeholder {
    flex: none;
    width: 100%;
  }

  .tunable-sticky-outer {
    background: light-dark(rgba(255, 255, 255, 0.95), rgb(23 23 23 / 0.95));
    -webkit-backdrop-filter: blur(8px);
    backdrop-filter: blur(8px);
    transition:
      box-shadow 0.15s ease,
      opacity 0.18s ease,
      transform 0.18s ease;
  }

  .tunable-sticky-outer.is-stuck {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    z-index: 10;
    box-shadow: 0 1px 6px rgba(0, 0, 0, 0.08);
  }

  /* Once the user has scrolled past the matrix/chart, the sliders no longer
     act on what's on screen — fade the bar out (but keep its placeholder so
     the page doesn't jump when the user scrolls back up). */
  .tunable-sticky-outer.is-stuck.is-hidden {
    opacity: 0;
    transform: translateY(-100%);
    pointer-events: none;
  }

  .widget-end-sentinel {
    height: 1px;
    width: 100%;
    margin-top: -1px;
    pointer-events: none;
  }

  .tunable-sticky-inner {
    padding-top: 0.75rem;
    padding-bottom: 0.75rem;
  }

  .calculation-section {
    margin-top: 2rem;
  }

  /* Scroll-margin keeps the matrix and the scenario card clear of the sticky
     tunable bar when the user clicks a cell or hits "Back to matrix". */
  .widget-anchor,
  .scenario-anchor {
    scroll-margin-top: 96px;
  }

  @media (max-width: 768px) {
    main {
      max-width: 100%;
      padding: 1rem;
    }

    /* The intro's band reaches the edges of the window and the end of the
       page, so it takes back the padding above. */
    .intro-bleed {
      margin: 0 -1rem -1rem;
    }
  }
</style>
