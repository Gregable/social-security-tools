import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  beginReport,
  currentReportToken,
  endReport,
  reportHistoryState,
  reportTokenOf,
  resumeReport,
} from '#lib/report-history.ts';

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
      expect(currentReportToken()).toBe(second);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('knows which report is showing', () => {
    expect(currentReportToken()).toBeNull();
    const token = beginReport();
    expect(currentReportToken()).toBe(token);
    endReport();
    expect(currentReportToken()).toBeNull();
  });

  it('builds state that carries the token and any extra fields', () => {
    const token = beginReport();
    expect(reportHistoryState()).toEqual({ calculatorReport: token });
    expect(reportHistoryState({ reportSection: 'section-1' })).toEqual({
      calculatorReport: token,
      reportSection: 'section-1',
    });
  });

  it('builds state with no token when no report is showing', () => {
    expect(reportHistoryState({ reportSection: 'section-1' })).toEqual({
      reportSection: 'section-1',
    });
  });

  it('reads the token out of an entry state', () => {
    const token = beginReport();
    expect(reportTokenOf(reportHistoryState())).toBe(token);
    expect(
      reportTokenOf(reportHistoryState({ reportSection: 'section-1' }))
    ).toBe(token);
  });

  it('finds no token in state that no report pushed', () => {
    beginReport();
    expect(reportTokenOf({})).toBeNull();
    expect(reportTokenOf({ reportSection: 'section-1' })).toBeNull();
  });

  it('tells an earlier report from the current one', () => {
    beginReport();
    const earlier = reportHistoryState();
    const current = beginReport();
    expect(reportTokenOf(earlier)).not.toBe(current);
  });

  it('resumes an earlier report, making its token current again', () => {
    const token = beginReport();
    const state = reportHistoryState();
    endReport();
    resumeReport(token);
    expect(currentReportToken()).toBe(token);
    expect(reportHistoryState()).toEqual(state);
  });
});
