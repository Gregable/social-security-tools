import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  beginReport,
  endReport,
  isCurrentReportState,
  REPORT_STATE_KEY,
  reportHistoryState,
  reportTokenOf,
  resumeReport,
} from '$lib/report-history';

describe('report history state', () => {
  afterEach(() => {
    endReport();
  });

  it('gives each report its own token', () => {
    const first = beginReport();
    const second = beginReport();
    expect(first).not.toBe(second);
  });

  it('works on a plain http origin, where crypto.randomUUID does not exist', () => {
    // Browsers only provide randomUUID on secure origins. A dev server
    // reached by hostname (http://owl:5181) is not one.
    vi.stubGlobal('crypto', {});
    try {
      const first = beginReport();
      const second = beginReport();
      expect(first).not.toBe(second);
      expect(isCurrentReportState(reportHistoryState())).toBe(true);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('builds state that carries the token and any extra fields', () => {
    const token = beginReport();
    expect(reportHistoryState()).toEqual({ [REPORT_STATE_KEY]: token });
    expect(reportHistoryState({ id: 'section-1' })).toEqual({
      [REPORT_STATE_KEY]: token,
      id: 'section-1',
    });
  });

  it('recognizes state pushed by the current report', () => {
    beginReport();
    expect(isCurrentReportState(reportHistoryState())).toBe(true);
    expect(isCurrentReportState(reportHistoryState({ id: 'section-1' }))).toBe(
      true
    );
  });

  it('rejects state that the current report did not push', () => {
    beginReport();
    expect(isCurrentReportState(null)).toBe(false);
    expect(isCurrentReportState(undefined)).toBe(false);
    expect(isCurrentReportState('report')).toBe(false);
    expect(isCurrentReportState({})).toBe(false);
    expect(isCurrentReportState({ id: 'section-1' })).toBe(false);
  });

  it('rejects state from an earlier report', () => {
    beginReport();
    const earlier = reportHistoryState();
    beginReport();
    expect(isCurrentReportState(earlier)).toBe(false);
  });

  it('rejects every state once the report has ended', () => {
    beginReport();
    const state = reportHistoryState();
    endReport();
    expect(isCurrentReportState(state)).toBe(false);
    expect(isCurrentReportState({ [REPORT_STATE_KEY]: null })).toBe(false);
  });

  it('reads the token out of a report state', () => {
    const token = beginReport();
    expect(reportTokenOf(reportHistoryState({ id: 'section-1' }))).toBe(token);
    expect(reportTokenOf(null)).toBeNull();
    expect(reportTokenOf('report')).toBeNull();
    expect(reportTokenOf({ id: 'section-1' })).toBeNull();
    expect(reportTokenOf({ [REPORT_STATE_KEY]: 42 })).toBeNull();
  });

  it('resumes an earlier report, making its states current again', () => {
    const token = beginReport();
    const state = reportHistoryState();
    endReport();
    resumeReport(token);
    expect(isCurrentReportState(state)).toBe(true);
    expect(reportHistoryState()).toEqual(state);
  });

  it('builds state with no token when no report is showing', () => {
    expect(reportHistoryState({ id: 'section-1' })).toEqual({
      id: 'section-1',
    });
  });
});
