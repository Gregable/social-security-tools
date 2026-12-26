/**
 * Expected NPV across all possible death ages.
 *
 * ## Problem
 *
 * For each candidate filing age (or filing-age pair for couples), compute the
 * probability-weighted expected net present value (NPV) of Social Security
 * benefits, where the weighting is over the distribution of possible death
 * ages. Recipients pick the filing age with the highest expected NPV.
 *
 *   E[NPV](filing) = Σ_d P(death at d) * NPV(filing, death=d)
 *
 * For couples, deaths are assumed independent:
 *
 *   E[NPV](f_e, f_d) = Σ_{d_e} Σ_{d_d} P(d_e) * P(d_d) * NPV(f_e, f_d, d_e, d_d)
 *
 * ## Two implementations
 *
 * This file exposes two couple functions that compute the same answer:
 *
 *   expectedNPVCouple           — EXACT reference (slow path). Brute-force
 *                                 double sum over all (d_e, d_d) pairs,
 *                                 delegating each NPV to strategySumCentsCouple.
 *                                 Kept for golden-test generation and as the
 *                                 ground truth for the optimized version.
 *
 *   expectedNPVCoupleOptimized  — FAST path used by the UI. Uses a
 *                                 suffix-sum decomposition of the annuity
 *                                 formula to collapse the inner O(D²) loop
 *                                 into O(D) work per earner death. Validated
 *                                 against the exact version via 1,000 golden
 *                                 test cases (see expected-npv-couple-goldens.test.ts).
 *
 * For typical UI inputs (F≈96 filing ages, D≈60 death ages), the exact
 * version does ~33M NPV computations per evaluation (~500ms); the optimized
 * version does ~550K (~70ms).
 *
 * The single-recipient case is much smaller (just O(F×D)) so only the simple
 * form is provided.
 */

import { eligibleForSpousalBenefit } from '#lib/benefit-calculator.ts';
import {
  benefitCentsAtAge,
  benefitDimesAtAge,
  floorToDollarCents,
} from '#lib/benefit-rounding.ts';
import { fullCreditsEpoch } from '#lib/delayed-credits.ts';
import type { DeathProbability } from '#lib/life-tables.ts';
import { type MonthDate, MonthDuration } from '#lib/month-time.ts';
import type { Recipient } from '#lib/recipient.ts';
import { type AlreadyFiled, NOT_FILED } from './already-filed';
import {
  filingYearCents,
  filingYearDimes,
  recipientFacts,
  spousalCentsForPair,
  survivorCentsCalc,
} from './couple-fast-primitives';
import { classifyEarnerDependent } from './earner-dependent.js';
import {
  calculateMonthlyDiscountRate,
  filingAgeRange,
  strategySumCentsCouple,
  strategySumCentsSingle,
} from './strategy-calc.js';

// ═════════════════════════════════════════════════════════════════════════
// SINGLE RECIPIENT
// ═════════════════════════════════════════════════════════════════════════

export interface FilingAgeResult {
  readonly filingAge: MonthDuration;
  readonly expectedNPVCents: number;
}

/**
 * Computes the probability-weighted expected NPV for every candidate filing
 * age for a single recipient.
 *
 * For each filing age, iterates over all death ages in the probability
 * distribution, computing NPV via the existing strategySumCentsSingle and
 * weighting by P(death at that age).
 *
 * @returns Array of {filingAge, expectedNPVCents} sorted descending by
 *          expectedNPVCents. The first element is the optimal filing age.
 */
export function expectedNPVSingle(
  recipient: Recipient,
  currentDate: MonthDate,
  discountRate: number,
  deathProbDist: DeathProbability[]
): FilingAgeResult[] {
  if (deathProbDist.length === 0) return [];

  const range = filingAgeRange(recipient, currentDate);
  const startFilingMonths = range.earliest.asMonths();
  const endFilingMonths = range.latest.asMonths();

  const results: FilingAgeResult[] = [];

  for (let f = startFilingMonths; f <= endFilingMonths; f++) {
    const filingAge = new MonthDuration(f);
    let expectedNPVCents = 0;

    for (const { age: deathAge, probability } of deathProbDist) {
      if (probability === 0) continue;

      // Convert death age (yearly) to a MonthDate
      // Use mid-year (6 months) as the representative death month
      const deathAgeDuration = MonthDuration.initFromYearsMonths({
        years: deathAge,
        months: 6,
      });
      const finalDate = recipient.birthdate.dateAtLayAge(deathAgeDuration);

      // If death occurs before filing, NPV is 0 for this scenario
      const filingDate = recipient.birthdate.dateAtSsaAge(filingAge);
      if (finalDate.lessThan(filingDate)) continue;

      const npvCents = strategySumCentsSingle(
        recipient,
        finalDate,
        currentDate,
        discountRate,
        filingAge
      );

      expectedNPVCents += probability * npvCents;
    }

    results.push({ filingAge, expectedNPVCents });
  }

  results.sort((a, b) => b.expectedNPVCents - a.expectedNPVCents);
  return results;
}

export interface CoupleFilingAgeResult {
  readonly filingAges: [MonthDuration, MonthDuration];
  readonly expectedNPVCents: number;
}

// ═════════════════════════════════════════════════════════════════════════
// COUPLE — FAST PATH (optimized)
// ═════════════════════════════════════════════════════════════════════════
//
// expectedNPVCoupleOptimized below replicates strategySumPeriodsCouple in
// strategy-calc.ts on raw `number` values (cents, epoch months). The
// per-benefit helpers it shares with optimal-strategy-fast.ts live in
// couple-fast-primitives.ts.

/** One spouse's modelled deaths, with sums that cover any range of them. */
interface DeathSums {
  /** cumP[j] = Σ_{i>=j} P(i), the chance of death i or a later one. */
  readonly cumP: Float64Array;
  /** cumPdkF2[j] = Σ_{i>=j} P(i) * dkF[end[i] + 2 - curEpoch] */
  readonly cumPdkF2: Float64Array;
  /** cumPEnd[j] = Σ_{i>=j} P(i) * end[i], for a discount rate of 0. */
  readonly cumPEnd: Float64Array;
}

/**
 * end[i] is epochs[i], but never before last month. The first modelled death
 * is six months into the age reached this calendar year, which late in the
 * year can be months ago. Nothing is payable from now on in that case, just as
 * for a death last month, whose period here has a length of zero.
 */
function deathSums(
  epochs: Int32Array,
  probabilities: Float64Array,
  dkF: Float64Array,
  curEpoch: number
): DeathSums {
  const count = epochs.length;
  const cumP = new Float64Array(count + 1);
  const cumPdkF2 = new Float64Array(count + 1);
  const cumPEnd = new Float64Array(count + 1);
  for (let i = count - 1; i >= 0; i--) {
    const end = Math.max(epochs[i], curEpoch - 1);
    cumP[i] = cumP[i + 1] + probabilities[i];
    cumPdkF2[i] = cumPdkF2[i + 1] + probabilities[i] * dkF[end + 2 - curEpoch];
    cumPEnd[i] = cumPEnd[i + 1] + probabilities[i] * end;
  }
  return { cumP, cumPdkF2, cumPEnd };
}

/** The first index with a death in `epoch` or later, by binary search. */
function firstDeathFrom(epochs: Int32Array, epoch: number): number {
  let lo = 0;
  let hi = epochs.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (epochs[mid] < epoch) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/**
 * Optimized expectedNPVCouple — produces identical results to the exact
 * version but in ~1/8 the time for typical UI inputs.
 *
 * ## Key optimizations
 *
 * 1. Raw numbers in the hot loop. Filing dates, death dates, and benefit
 *    amounts are stored as epoch-months (Int32) and cents (Float64) rather
 *    than Money / MonthDate objects. No allocations inside the loop.
 *
 * 2. Pre-tabulated PV and discount factors. `pvF[n]` and `dkF[k]` are
 *    computed once up front (O(maxMonths)) and read by index, replacing
 *    millions of `Math.pow` calls with array lookups.
 *
 * 3. Suffix-sum decomposition (the main algorithmic win). The exact version
 *    is O(F² × D²) because for every filing pair (f_e, f_d) it iterates
 *    every (d_e, d_d) death pair. We reduce this to O(F² × D) using:
 *
 *        pvF[n] * dkF[k]  =  (dkF[k] - dkF[k+n]) / r
 *
 *    This identity means a probability-weighted sum of NPVs with varying
 *    period lengths collapses to a difference of two pre-computed suffix
 *    sums over the dep-death distribution. We no longer loop over dep
 *    deaths inside the earner-death loop.
 *
 * 4. Earner personal NPV factored out. Since it depends only on the earner's
 *    death (not the dep's), it moves outside the conceptual inner sum
 *    (using the fact that Σ P(d_d) = 1). What the earner gains by moving to
 *    a survivor benefit when the dep dies first is added separately, with
 *    the same suffix sums over the earner's deaths.
 *
 * ## Result layout
 *
 * Results are sorted descending by NPV. `filingAges` is indexed in the
 * original recipient order (not earner/dependent order) — `filingAges[0]`
 * is for `recipients[0]`. Validated against the exact version by 1,000
 * golden test cases in `expected-npv-couple-goldens.test.ts`.
 *
 * @param {AlreadyFiled} alreadyFiled - Per recipient, the month benefits
 *                                      actually started, or null; a filed
 *                                      recipient contributes exactly one
 *                                      filing age.
 */
export function expectedNPVCoupleOptimized(
  recipients: [Recipient, Recipient],
  currentDate: MonthDate,
  discountRate: number,
  deathProbDists: [DeathProbability[], DeathProbability[]],
  alreadyFiled: AlreadyFiled = NOT_FILED
): CoupleFilingAgeResult[] {
  if (deathProbDists[0].length === 0 || deathProbDists[1].length === 0)
    return [];

  // ── Classify earner/dependent ──
  const { earner, dependent, earnerIndex, dependentIndex } =
    classifyEarnerDependent(recipients);

  // ── Recipient constants ──
  const earnerFacts = recipientFacts(earner);
  const {
    piaCents: ePiaCents,
    nra: eNra,
    delayedRetirementIncrease: eDri,
    ssaBirth: eSsaBirth,
    nraEpoch: eNraEpoch,
  } = earnerFacts;
  const dependentFacts = recipientFacts(dependent);
  const {
    piaCents: dPiaCents,
    nra: dNra,
    delayedRetirementIncrease: dDri,
    ssaBirth: dSsaBirth,
    nraEpoch: dNraEpoch,
  } = dependentFacts;

  const depZeroPia = dPiaCents === 0;
  const spEligible = eligibleForSpousalBenefit(dependent, earner);

  const mRate = calculateMonthlyDiscountRate(discountRate);
  // The suffix-sum decomposition divides by mRate. In practice mRate is
  // either exactly 0 (handled separately) or >~1e-4 (1% annual rate).
  // Tiny positive values would cause catastrophic cancellation. NaN slips
  // past `!== 0 && < 1e-9` silently, so check finiteness explicitly.
  if (!Number.isFinite(mRate)) {
    throw new Error(`monthlyDiscountRate must be finite; got ${mRate}`);
  }
  if (mRate !== 0 && mRate < 1e-9) {
    throw new Error(
      `monthlyDiscountRate must be either exactly 0 or >= 1e-9; got ${mRate}`
    );
  }
  const curEpoch = currentDate.monthsSinceEpoch();
  const curP1 = curEpoch + 1;

  // ── Death data (mapped to earner/dependent roles) ──
  const eDeathProbs = deathProbDists[earnerIndex];
  const dDeathProbs = deathProbDists[dependentIndex];
  const nED = eDeathProbs.length;
  const nDD = dDeathProbs.length;

  const edE = new Int32Array(nED);
  const edP = new Float64Array(nED);
  let maxDeath = 0;
  for (let i = 0; i < nED; i++) {
    edE[i] = earner.birthdate
      .dateAtLayAge(
        MonthDuration.initFromYearsMonths({
          years: eDeathProbs[i].age,
          months: 6,
        })
      )
      .monthsSinceEpoch();
    edP[i] = eDeathProbs[i].probability;
    if (edE[i] > maxDeath) maxDeath = edE[i];
  }

  const ddE = new Int32Array(nDD);
  const ddP = new Float64Array(nDD);
  for (let i = 0; i < nDD; i++) {
    ddE[i] = dependent.birthdate
      .dateAtLayAge(
        MonthDuration.initFromYearsMonths({
          years: dDeathProbs[i].age,
          months: 6,
        })
      )
      .monthsSinceEpoch();
    ddP[i] = dDeathProbs[i].probability;
    if (ddE[i] > maxDeath) maxDeath = ddE[i];
  }

  // ── Filing ranges ──
  // A recipient with no filing choice left has a single remaining option, so
  // their range collapses to one entry rather than going empty.
  const eRange = filingAgeRange(earner, currentDate, alreadyFiled[earnerIndex]);
  const dRange = filingAgeRange(
    dependent,
    currentDate,
    alreadyFiled[dependentIndex]
  );
  const eStart = eRange.earliest.asMonths();
  const dStart = dRange.earliest.asMonths();
  const eEnd = eRange.latest.asMonths();
  const dEnd = dRange.latest.asMonths();

  // dkF[kSp] is indexed up to (maxFiling + 1 - curEpoch). The pvF/dkF tables
  // are sized from maxDeath. Ensure death distribution extends past any
  // filing epoch (normally holds: SSA life tables run to age 120, and no
  // filing age exceeds max(70, current age)).
  const eMaxFilingEpoch = eSsaBirth + eEnd;
  const dMaxFilingEpoch = dSsaBirth + dEnd;
  const maxFilingEpoch =
    eMaxFilingEpoch > dMaxFilingEpoch ? eMaxFilingEpoch : dMaxFilingEpoch;
  if (maxDeath < maxFilingEpoch) {
    throw new Error(
      `death distribution max epoch (${maxDeath}) must reach at least max ` +
        `filing epoch (${maxFilingEpoch}); life table may be truncated`
    );
  }
  const nEF = eEnd - eStart + 1;
  const nDF = dEnd - dStart + 1;

  // ── Pre-compute benefit amounts per filing age ──
  const eFY = new Float64Array(nEF);
  const ePJ = new Float64Array(nEF);
  for (let i = 0; i < nEF; i++) {
    const age = eStart + i;
    ePJ[i] = benefitCentsAtAge(ePiaCents, eNra, eDri, age);
    eFY[i] = filingYearCents(ePiaCents, eNra, eDri, age, eSsaBirth, eNraEpoch);
  }

  // The dependent's own benefit at the dime (dFYDimes, dPJDimes), which the
  // spousal amount is computed from, and as paid, truncated to the dollar
  // (dFY, dPJ).
  const dFYDimes = new Float64Array(nDF);
  const dPJDimes = new Float64Array(nDF);
  const dFY = new Float64Array(nDF);
  const dPJ = new Float64Array(nDF);
  for (let i = 0; i < nDF; i++) {
    const age = dStart + i;
    dPJDimes[i] = benefitDimesAtAge(dPiaCents, dNra, dDri, age);
    dFYDimes[i] = filingYearDimes(
      dPiaCents,
      dNra,
      dDri,
      age,
      dSsaBirth,
      dNraEpoch
    );
    dPJ[i] = floorToDollarCents(dPJDimes[i]);
    dFY[i] = floorToDollarCents(dFYDimes[i]);
  }

  // ── Pre-tabulate PV and discount factors ──
  const tableSize = maxDeath + 3 - curEpoch;
  const pvF = new Float64Array(tableSize);
  const dkF = new Float64Array(tableSize);
  if (mRate === 0) {
    for (let i = 0; i < tableSize; i++) {
      pvF[i] = i;
      dkF[i] = 1;
    }
  } else {
    pvF[0] = 0;
    dkF[0] = 1;
    const inv = 1 / (1 + mRate);
    let pw = 1;
    for (let i = 1; i < tableSize; i++) {
      pw *= inv;
      pvF[i] = (1 - pw) / mRate;
      dkF[i] = pw;
    }
  }

  // ── Suffix sums over each death distribution (enables O(1) inner loop) ──
  const eDeaths = deathSums(edE, edP, dkF, curEpoch);
  const dDeaths = deathSums(ddE, ddP, dkF, curEpoch);
  const cumP = dDeaths.cumP;

  // ── Pre-compute dep personal NPV table + probability-weighted suffix sums ──
  const depNPVTable = depZeroPia ? null : new Float64Array(nDF * nDD);
  const depNPVSuffixSum = depZeroPia ? null : new Float64Array(nDF * (nDD + 1));
  if (depNPVTable && depNPVSuffixSum) {
    for (let fdI = 0; fdI < nDF; fdI++) {
      const fdAge = dStart + fdI;
      const depFileEpoch = dSsaBirth + fdAge;
      const depFilingYearCents = dFY[fdI];
      const depFullCents = dPJ[fdI];
      const depCreditsEpoch = fullCreditsEpoch(
        depFileEpoch,
        dependentFacts.age70Epoch
      );
      const tableBase = fdI * nDD;
      const suffixBase = fdI * (nDD + 1);
      for (let di = 0; di < nDD; di++) {
        const dDeath = ddE[di];
        let npv = 0;
        if (dDeath >= depFileEpoch) {
          const dp1End =
            depCreditsEpoch - 1 < dDeath ? depCreditsEpoch - 1 : dDeath;
          if (depFilingYearCents !== 0) {
            const fp = depFileEpoch + 1;
            const lp = dp1End + 1;
            const es = curP1 > fp ? curP1 : fp;
            if (es <= lp)
              npv += depFilingYearCents * pvF[lp - es + 1] * dkF[es - curEpoch];
          }
          if (dDeath >= depCreditsEpoch && depFullCents !== 0) {
            const fp = depCreditsEpoch + 1;
            const lp = dDeath + 1;
            const es = curP1 > fp ? curP1 : fp;
            if (es <= lp)
              npv += depFullCents * pvF[lp - es + 1] * dkF[es - curEpoch];
          }
        }
        depNPVTable[tableBase + di] = npv;
      }
      // Build suffix sum: depNPVSuffixSum[j] = Σ_{i>=j} P(i) * depNPV[i]
      depNPVSuffixSum[suffixBase + nDD] = 0;
      for (let i = nDD - 1; i >= 0; i--) {
        depNPVSuffixSum[suffixBase + i] =
          depNPVSuffixSum[suffixBase + i + 1] +
          ddP[i] * depNPVTable[tableBase + i];
      }
    }
  }

  // Compute Σ_{jLo <= i < jHi} P(i) * (NPV of `amt` a month from `start` until
  // death i) in O(1) using pre-computed suffix sums. Every death in the range
  // must be in `start` or later.
  //
  // Derivation: k is the number of months to the first payment, and the
  // period has length n_i = end[i] + 2 - (curEpoch + k). Using the identity
  // pvF[n] * dkF[k] = (dkF[k] - dkF[k+n]) / r, the NPV per death becomes
  // amt * (dkF[k] - dkF[end[i] + 2 - curEpoch]) / r, and the
  // probability-weighted sum reduces to a subtraction of suffix-sum slices.
  function sumUntilDeath(
    deaths: DeathSums,
    amt: number,
    start: number,
    jLo: number,
    jHi: number
  ): number {
    if (amt === 0 || jLo >= jHi) return 0;
    const k = (curP1 > start + 1 ? curP1 : start + 1) - curEpoch;
    const pSlice = deaths.cumP[jLo] - deaths.cumP[jHi];
    if (mRate > 0) {
      const pdkSlice = deaths.cumPdkF2[jLo] - deaths.cumPdkF2[jHi];
      return (amt / mRate) * (dkF[k] * pSlice - pdkSlice);
    }
    // mRate === 0 degenerate case: pvF[n] = n, dkF = 1, so each NPV is
    // amt * n_i = amt * (end[i] + 2 - curEpoch - k). Sum distributes
    // into Σ P * end and Σ P, both available as suffix sums.
    const pddSlice = deaths.cumPEnd[jLo] - deaths.cumPEnd[jHi];
    return amt * (pddSlice + (2 - curEpoch - k) * pSlice);
  }

  // Spousal NPV of `amt` a month from `start` until either death, for one
  // earner death and weighted over the dep's. `jStart` is the first dep death
  // in `start` or later. `svStart` and `jEq` are as in the main loop: deaths
  // before jEq end the benefit themselves, and for the rest it ends the month
  // before svStart.
  function spousalNPV(
    amt: number,
    start: number,
    jStart: number,
    svStart: number,
    jEq: number
  ): number {
    if (amt === 0 || svStart <= start) return 0;
    const es = curP1 > start + 1 ? curP1 : start + 1;
    const untilEarnerDeath =
      es <= svStart ? amt * pvF[svStart - es + 1] * dkF[es - curEpoch] : 0;
    return (
      sumUntilDeath(dDeaths, amt, start, jStart, jEq) +
      untilEarnerDeath * cumP[jEq]
    );
  }

  // What the earner gains from the survivor benefit, over their own, when the
  // dep dies first: weighted over both distributions, for one filing pair.
  function earnerSurvivorGain(
    eFile: number,
    ownFilingYear: number,
    ownFinal: number,
    dFile: number,
    dFullDimes: number
  ): number {
    // No survivor benefit is larger than this, whenever the dep dies.
    const most = floorToDollarCents(Math.max(dPiaCents, dFullDimes));
    if (most <= ownFinal) return 0;

    const eCredits = fullCreditsEpoch(eFile, earnerFacts.age70Epoch);
    const jCredits = firstDeathFrom(edE, eCredits);
    let gain = 0;
    for (let di = 0; di < nDD; di++) {
      if (ddP[di] === 0) continue;
      const start = ddE[di] + 1 > eFile ? ddE[di] + 1 : eFile;
      const j = firstDeathFrom(edE, start + 1);
      if (j === nED) break;
      const amount = survivorCentsCalc(
        dependentFacts,
        dFile,
        ddE[di],
        earnerFacts,
        start
      );
      if (amount <= ownFinal) continue;
      // Their own benefit would have risen when their last delayed credits
      // arrived, if that is still to come.
      const ownAtStart = start < eCredits ? ownFilingYear : ownFinal;
      gain +=
        ddP[di] *
        (sumUntilDeath(eDeaths, amount - ownAtStart, start, j, nED) -
          sumUntilDeath(
            eDeaths,
            ownFinal - ownAtStart,
            eCredits,
            j > jCredits ? j : jCredits,
            nED
          ));
    }
    return gain;
  }

  // ═══════════════════════════════════════════════════════════════════════
  // Main loop — iterate filing-age pairs, collapse dep-death dimension
  // ═══════════════════════════════════════════════════════════════════════
  //
  // For each filing pair (f0, f1), we compute E[NPV] weighted across all
  // (d_e, d_d) death pairs. Per earner death d_e, the dep-death sum
  // decomposes into three possible contributions based on how d_d relates
  // to svStart = max(earnerDeath + 1, depFiling):
  //
  //   Group      Condition                             Components
  //   ───────────────────────────────────────────────────────────────────
  //   ABOVE      dd > svStart AND survivor applies     fixedDep + survivor
  //              (dep outlives earner, takes survivor   benefit)
  //   ABOVE'     dd > svStart AND survivor not apply   depTable
  //              (dep outlives but personal > survivor)
  //   BELOW      dd <= svStart                         depTable
  //              (dep dies first)
  //
  // fixedDep is constant for a given (filing pair, earner death) and depTable
  // is pre-computed. The survivor NPV folds the d_d loop into O(1) with the
  // suffix sums, and so does the spousal NPV, which is the same in every group
  // (see spousalNPV).
  //
  // We iterate f0/f1 (not fe/fd) so the push order matches the exact
  // reference — this gives identical tie-breaking under stable sort when
  // multiple filing pairs produce identical NPVs.
  const results: CoupleFilingAgeResult[] = [];
  const sf0 = earnerIndex === 0 ? eStart : dStart;
  const sf1 = earnerIndex === 0 ? dStart : eStart;
  const ef0 = earnerIndex === 0 ? eEnd : dEnd;
  const ef1 = earnerIndex === 0 ? dEnd : eEnd;

  for (let f0 = sf0; f0 <= ef0; f0++) {
    for (let f1 = sf1; f1 <= ef1; f1++) {
      const fe = earnerIndex === 0 ? f0 : f1;
      const fd = earnerIndex === 0 ? f1 : f0;
      const feI = fe - eStart;
      const fdI = fd - dStart;

      const eFile = eSsaBirth + fe;
      const efy = eFY[feI];
      const epj = ePJ[feI];
      const eCredits = fullCreditsEpoch(eFile, earnerFacts.age70Epoch);

      let dFile = dSsaBirth + fd;
      if (depZeroPia && dFile < eFile) dFile = eFile;

      const dfy = depZeroPia ? 0 : dFY[fdI];
      const dpj = depZeroPia ? 0 : dPJ[fdI];
      const dCredits = fullCreditsEpoch(dFile, dependentFacts.age70Epoch);

      // The spousal amount, and how much it falls when the dep's last delayed
      // credits arrive and raise their own benefit. Paying `spAmt` throughout
      // and `spFall` less from then on leaves two sums of the same kind.
      let spAmt = 0;
      let spFall = 0;
      const spStart = eFile > dFile ? eFile : dFile;
      const spLater = spStart > dCredits ? spStart : dCredits;
      if (spEligible) {
        const spousalCents = (ownDimes: number): number =>
          spousalCentsForPair(
            dPiaCents,
            ePiaCents,
            dFile,
            dNraEpoch,
            spStart,
            ownDimes
          );
        spAmt = spousalCents(dFYDimes[fdI]);
        spFall = spAmt - spousalCents(dPJDimes[fdI]);
      }

      const jSp = firstDeathFrom(ddE, spStart);
      const jSpLater = firstDeathFrom(ddE, spLater);

      const depFinalPersonal = dpj;
      const depNPVSuffixBase = fdI * (nDD + 1);
      const totalDepNPV = depNPVSuffixSum
        ? depNPVSuffixSum[depNPVSuffixBase]
        : 0;
      let expNPV = earnerSurvivorGain(eFile, efy, epj, dFile, dPJDimes[fdI]);

      for (let ei = 0; ei < nED; ei++) {
        const pe = edP[ei];
        if (pe === 0) continue;
        const eDeath = edE[ei];

        // Earner personal NPV -- independent of dep death, factor out
        let eNPV = 0;
        if (eDeath >= eFile) {
          const p1End = eCredits - 1 < eDeath ? eCredits - 1 : eDeath;
          if (efy !== 0) {
            const fp = eFile + 1;
            const lp = p1End + 1;
            const es = curP1 > fp ? curP1 : fp;
            if (es <= lp) eNPV += efy * pvF[lp - es + 1] * dkF[es - curEpoch];
          }
          if (eDeath >= eCredits && epj !== 0) {
            const fp = eCredits + 1;
            const lp = eDeath + 1;
            const es = curP1 > fp ? curP1 : fp;
            if (es <= lp) eNPV += epj * pvF[lp - es + 1] * dkF[es - curEpoch];
          }
        }
        expNPV += pe * eNPV;

        // Survivor pre-computation (per earner death)
        const svStart = eDeath + 1 > dFile ? eDeath + 1 : dFile;
        const svAmt = survivorCentsCalc(
          earnerFacts,
          eFile,
          eDeath,
          dependentFacts,
          svStart
        );
        const svExceeds = depFinalPersonal < svAmt;

        // j0: first dep death index > svStart (survivor eligible)
        // jEq: first dep death index >= svStart (spousal bounded by earner death)
        const j0 = firstDeathFrom(ddE, svStart + 1);
        const jEq = firstDeathFrom(ddE, svStart);

        expNPV +=
          pe *
          (spousalNPV(spAmt, spStart, jSp, svStart, jEq) -
            spousalNPV(spFall, spLater, jSpLater, svStart, jEq));

        if (svExceeds) {
          // Fixed dep personal NPV (ends at svStart-1)
          let fixedDepNPV = 0;
          const fixedEnd = svStart - 1;
          if (fixedEnd >= dFile) {
            const dp1End = dCredits - 1 < fixedEnd ? dCredits - 1 : fixedEnd;
            if (dfy !== 0) {
              const fp = dFile + 1;
              const lp = dp1End + 1;
              const es = curP1 > fp ? curP1 : fp;
              if (es <= lp)
                fixedDepNPV += dfy * pvF[lp - es + 1] * dkF[es - curEpoch];
            }
            if (fixedEnd >= dCredits && dpj !== 0) {
              const fp = dCredits + 1;
              const lp = fixedEnd + 1;
              const es = curP1 > fp ? curP1 : fp;
              if (es <= lp)
                fixedDepNPV += dpj * pvF[lp - es + 1] * dkF[es - curEpoch];
            }
          }

          // Above group (dd > svStart): survivor active
          const aboveFixed = fixedDepNPV * cumP[j0];
          const aboveSurv = sumUntilDeath(dDeaths, svAmt, svStart, j0, nDD);

          // Below group (dd <= svStart): no survivor
          const belowDep = depNPVSuffixSum
            ? depNPVSuffixSum[depNPVSuffixBase] -
              depNPVSuffixSum[depNPVSuffixBase + j0]
            : 0;

          expNPV += pe * (aboveFixed + aboveSurv + belowDep);
        } else {
          // No survivor switch for any dep death, so the dep's own benefit
          // always lasts until their death.
          expNPV += pe * totalDepNPV;
        }
      }

      results.push({
        filingAges: [new MonthDuration(f0), new MonthDuration(f1)],
        expectedNPVCents: expNPV,
      });
    }
  }

  results.sort((a, b) => b.expectedNPVCents - a.expectedNPVCents);
  return results;
}

// ═════════════════════════════════════════════════════════════════════════
// COUPLE — SLOW PATH (exact reference, brute-force double sum)
// ═════════════════════════════════════════════════════════════════════════

/**
 * Exact probability-weighted expected NPV for every candidate filing-age
 * pair. Brute-force iterates all (earnerDeath, depDeath) pairs, delegating
 * each NPV to strategySumCentsCouple (which uses precise monthly benefit
 * periods with Money / MonthDate objects).
 *
 * Kept for:
 *   - Golden test generation (see generate-goldens.test.ts)
 *   - Ground truth for validating `expectedNPVCoupleOptimized`
 *
 * Not used by the UI — it is ~8x slower than the optimized version.
 * For typical inputs (F≈96, D≈60), this function performs ~33M calls to
 * strategySumCentsCouple, each allocating multiple objects. That is the
 * cost we eliminate in the optimized path.
 *
 * Deaths are assumed independent (standard actuarial assumption).
 *
 * @param {AlreadyFiled} alreadyFiled - Per recipient, the month benefits
 *                                      actually started, or null; a filed
 *                                      recipient contributes exactly one
 *                                      filing age.
 * @returns Array of {filingAges, expectedNPVCents} sorted descending by
 *          expectedNPVCents. The first element is the optimal filing pair.
 */
export function expectedNPVCouple(
  recipients: [Recipient, Recipient],
  currentDate: MonthDate,
  discountRate: number,
  deathProbDists: [DeathProbability[], DeathProbability[]],
  alreadyFiled: AlreadyFiled = NOT_FILED
): CoupleFilingAgeResult[] {
  if (deathProbDists[0].length === 0 || deathProbDists[1].length === 0) {
    return [];
  }

  const range0 = filingAgeRange(recipients[0], currentDate, alreadyFiled[0]);
  const range1 = filingAgeRange(recipients[1], currentDate, alreadyFiled[1]);
  const startFiling0 = range0.earliest.asMonths();
  const startFiling1 = range1.earliest.asMonths();
  const endFiling0 = range0.latest.asMonths();
  const endFiling1 = range1.latest.asMonths();

  // Pre-compute death dates for each death age to avoid repeated allocation
  const deathDates: [MonthDate[], MonthDate[]] = [[], []];
  for (let i = 0; i < 2; i++) {
    for (const { age } of deathProbDists[i]) {
      deathDates[i].push(
        recipients[i].birthdate.dateAtLayAge(
          MonthDuration.initFromYearsMonths({ years: age, months: 6 })
        )
      );
    }
  }

  const results: CoupleFilingAgeResult[] = [];

  for (let f0 = startFiling0; f0 <= endFiling0; f0++) {
    const filingAge0 = new MonthDuration(f0);

    for (let f1 = startFiling1; f1 <= endFiling1; f1++) {
      const filingAge1 = new MonthDuration(f1);
      const strats: [MonthDuration, MonthDuration] = [filingAge0, filingAge1];

      let expectedNPVCents = 0;

      for (let ei = 0; ei < deathProbDists[0].length; ei++) {
        const pe = deathProbDists[0][ei].probability;
        if (pe === 0) continue;

        for (let di = 0; di < deathProbDists[1].length; di++) {
          const pd = deathProbDists[1][di].probability;
          if (pd === 0) continue;

          const npv = strategySumCentsCouple(
            recipients,
            [deathDates[0][ei], deathDates[1][di]],
            currentDate,
            discountRate,
            strats
          );

          expectedNPVCents += pe * pd * npv;
        }
      }

      results.push({
        filingAges: [filingAge0, filingAge1],
        expectedNPVCents,
      });
    }
  }

  results.sort((a, b) => b.expectedNPVCents - a.expectedNPVCents);
  return results;
}
