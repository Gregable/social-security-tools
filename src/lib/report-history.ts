/**
 * Browser history bookkeeping for the calculator's report.
 *
 * The report and the data entry screen share one URL. Showing a report pushes
 * a history entry so that Back returns to data entry, and the sidebar pushes
 * one more entry for each section link. Every entry a report pushes carries
 * that report's token in its state (`App.PageState`), which lets the page
 * tell "still on an entry of this report" from "Back went past the report".
 *
 * A token is used, not a fixed flag, because history entries outlive the
 * report that pushed them: after a reload or after starting over, an old
 * entry must not be mistaken for the report now on screen.
 *
 * The token also identifies a report that Back has left. The page remembers
 * that report's token (`currentReportToken`), and when Forward lands on an
 * entry carrying it (`reportTokenOf`), shows the report again and makes the
 * token current (`resumeReport`).
 *
 * This module holds no user data and touches neither the DOM nor the
 * browser's history; callers pass the state to SvelteKit's shallow `goto`.
 */

let currentToken: string | null = null;
let reportCount = 0;

/**
 * A token no other report shares: the count separates reports within one
 * page load, and the time and random part separate page loads. It only has
 * to be distinct, not secret, so it avoids `crypto.randomUUID`, which
 * browsers provide only on secure origins (not on a dev server reached as
 * http://hostname).
 */
function newToken(): string {
  reportCount += 1;
  const time = Date.now().toString(36);
  const random = Math.random().toString(36).slice(2);
  return `${time}-${random}-${reportCount}`;
}

/** Starts a new report: returns a fresh token and remembers it. */
export function beginReport(): string {
  currentToken = newToken();
  return currentToken;
}

/** The token of the report now showing, or null on the data entry screen. */
export function currentReportToken(): string | null {
  return currentToken;
}

/** Forgets the current report, for when data entry is showing again. */
export function endReport(): void {
  currentToken = null;
}

/**
 * Makes an earlier report current again, for when Forward returns to a
 * report that Back had left.
 */
export function resumeReport(token: string): void {
  currentToken = token;
}

/**
 * State for a history entry that belongs to the current report. With no
 * report showing, the state carries no token.
 */
export function reportHistoryState(extra: App.PageState = {}): App.PageState {
  if (currentToken === null) return { ...extra };
  return { ...extra, calculatorReport: currentToken };
}

/** The token of the report that pushed an entry with this state, if any. */
export function reportTokenOf(state: App.PageState): string | null {
  return state.calculatorReport ?? null;
}
