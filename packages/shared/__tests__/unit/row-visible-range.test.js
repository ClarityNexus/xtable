import { FenwickTree } from '../../src/utils/fenwick-tree';
import { createRowVisibleRange } from '../../src/hooks/use-virtual-scroll/create-row-visible-range';

describe('directional row overscan', () => {
  it('extends the visible window farther in the scroll direction', () => {
    const n = 100;
    const height = 40;
    const heights = Array.from({ length: n }, () => height);
    const rowFT = new FenwickTree(n);
    rowFT.rebuild(heights);

    let pads = { before: 2, after: 2 };
    const range = createRowVisibleRange({
      getRowCount: () => n,
      getRowFT: () => rowFT,
      getBufferPads: () => ({
        before: pads.before * height,
        after: pads.after * height,
      }),
      resolveBufferRowPads: () => pads,
      getEstimateStrategy: () => 'fixed',
      isEstimateRefined: () => false,
      hasVariableHeights: () => false,
      getDefaultRowHeight: () => height,
    });

    const symmetric = range.calcVisibleRowRange(400, 200);
    range.clearVisibleRange();
    pads = { before: 2, after: 4 };
    const forward = range.calcVisibleRowRange(400, 200);

    expect(forward.start).toBe(symmetric.start);
    expect(forward.end).toBeGreaterThan(symmetric.end);
  });
});
