import { describe, expect, it } from 'vitest';
import {
  createCalculationResults,
  createCoupleCalculationResults,
} from '../../helpers/strategy-mocks';

/**
 * A recompute carries the open scenario over to its new results by label,
 * since the rows can shift when an assumption changes.
 */
describe('carrying a selection over to new results', () => {
  it('works for a couple', () => {
    const before = createCoupleCalculationResults();
    before.setSelectedCell(4, 7);
    const labels = before.getSelectedLabels();
    if (labels === null) throw new Error('nothing selected');

    const after = createCoupleCalculationResults();
    expect(after.setSelectedByLabels(labels.rowLabel, labels.colLabel)).toBe(
      true
    );
    expect(after.getSelectedCell()).toEqual({ row: 4, col: 7 });
  });

  it('works for one person, whose results have no second death age', () => {
    const before = createCalculationResults({ monthlyGranularity: false });
    before.setSelectedCell(9, 0);
    const labels = before.getSelectedLabels();
    if (labels === null) throw new Error('nothing selected');

    const after = createCalculationResults({
      monthlyGranularity: false,
      startAge: 65,
    });
    expect(after.setSelectedByLabels(labels.rowLabel, labels.colLabel)).toBe(
      true
    );
    expect(after.getSelectedCell()).toEqual({ row: 6, col: 0 });
  });

  it("does not put one person's selection into a couple's results", () => {
    const couple = createCoupleCalculationResults();
    expect(couple.setSelectedByLabels('63', null)).toBe(false);
    expect(couple.getSelectedCell()).toBeNull();
  });
});
