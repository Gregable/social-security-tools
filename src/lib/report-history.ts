/**
 * Browser history bookkeeping for the calculator's report.
 *
 * The report and the data entry screen share one URL. Showing a report pushes
 * a history entry so that Back returns to data entry, and the sidebar pushes
 * one more entry for each section link. Every entry a report pushes carries
 * that report's token, which lets the page tell "Back moved within the
 * report" from "Back left the report".
 *
 * A token is used, not a fixed flag, because history entries outlive the
 * report that pushed them: after a reload or after starting over, an old
 * entry must not be mistaken for the report now on screen.
 *
 * This module holds no user data and touches neither the DOM nor
 * `window.history`; callers pass the state to `history.pushState` themselves.
 */

/** Key under which a report's token is stored in `history.state`. */
export const REPORT_STATE_KEY = 'calculatorReport';

/** A `history.state` value pushed on behalf of a report. */
export type ReportHistoryState = Record<string, unknown>;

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
 * State for a history entry that belongs to the current report. With no
 * report showing, the state carries no token.
 */
export function reportHistoryState(
  extra: ReportHistoryState = {}
): ReportHistoryState {
  if (currentToken === null) return { ...extra };
  return { ...extra, [REPORT_STATE_KEY]: currentToken };
}

/**
 * Makes an earlier report current again, for when Forward returns to a
 * report that Back had left.
 */
export function resumeReport(token: string): void {
  currentToken = token;
}

/** The token of the report that pushed `state`, or null if none did. */
export function reportTokenOf(state: unknown): string | null {
  if (typeof state !== 'object' || state === null) return null;
  const token = (state as ReportHistoryState)[REPORT_STATE_KEY];
  return typeof token === 'string' ? token : null;
}

/** True when `state` was pushed by the report now showing. */
export function isCurrentReportState(state: unknown): boolean {
  return currentToken !== null && reportTokenOf(state) === currentToken;
}
