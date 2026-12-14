import { ref, reactive } from 'vue';
import { COLUMN_INDEX } from '@claritynexus/shared';
import {
  FIXED_DIR,
  IS_SPECIAL_TYPE,
  VIRTUAL_SPACER,
} from '../../src/constants/column';
import { createSpanIndex } from '../../src/utils/span';
import {
  useSpanIndex,
  SPAN_INDEX_WARN_CELLS,
  warnSpanIndexCost,
  resetSpanIndexCostWarn,
} from '../../src/hooks/use-span-index';
import { useSpanWindow } from '../../src/hooks/use-span-window';

describe('span interval window', () => {
  /** @type {import('vitest').MockInstance} */
  let warnSpy;

  beforeEach(() => {
    resetSpanIndexCostWarn();
    warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    warnSpy.mockRestore();
    resetSpanIndexCostWarn();
  });

  it('indexes owners without allocating covered cells or reevaluating on scroll', () => {
    const rows = ref(Array.from({ length: 1000 }, (_, id) => ({ id })));
    const columns = ref(
      Array.from({ length: 100 }, (_, i) => ({
        key: `c${i}`,
        [COLUMN_INDEX]: i,
      })),
    );
    const spanMethod = vi.fn(() => [1000, 100]);
    const props = reactive({ spanMethod });
    const listStartY = ref(500);
    const visibleRows = ref(rows.value.slice(500, 510));
    const visibleColumns = ref(columns.value.slice(50, 60));
    const rowEpoch = ref(0);
    const window = useSpanWindow({
      props,
      rows,
      columns,
      visibleRows,
      visibleColumns,
      listStartY,
      rowEpoch,
    });
    expect(window.value.get(500 * 10)).toMatchObject({
      row: 0,
      column: 0,
      rowspan: 10,
      colspan: 10,
    });
    expect(window.value.size).toBe(100);
    expect(spanMethod).toHaveBeenCalledTimes(1);
    listStartY.value = 900;
    visibleRows.value = rows.value.slice(900, 910);
    expect(window.value.get(900 * 10).ownerRow).toBe(rows.value[0]);
    expect(spanMethod).toHaveBeenCalledTimes(1);
    rowEpoch.value += 1;
    expect(window.value.size).toBe(100);
    expect(spanMethod).toHaveBeenCalledTimes(2);
  });

  it('splits at fixed areas and spacers without swallowing special columns', () => {
    const rows = ref([{ id: 0 }, { id: 1 }]);
    const columns = ref(
      Array.from({ length: 8 }, (_, i) => ({ key: `c${i}` })),
    );
    columns.value[0][FIXED_DIR] = 'left';
    columns.value[7][FIXED_DIR] = 'right';
    const visibleColumns = ref([
      columns.value[0],
      { [VIRTUAL_SPACER]: true },
      ...columns.value.slice(4),
    ]);
    const window = useSpanWindow({
      props: { spanMethod: () => [2, 8] },
      rows,
      columns,
      visibleRows: rows,
      visibleColumns,
      listStartY: ref(0),
      rowEpoch: ref(0),
    });
    expect(window.value.get(0).colspan).toBe(1);
    expect(window.value.get(2).colspan).toBe(3);
    expect(window.value.get(5).colspan).toBe(1);
    expect(window.value.has(1)).toBe(false);
    columns.value[1][IS_SPECIAL_TYPE] = true;
    const index = createSpanIndex(rows.value, columns.value, () => [2, 8]);
    expect(index.query(1, 2)[0].endColumn).toBe(1);
  });

  it('clamps page boundaries and retains standalone zero cells', () => {
    const index = createSpanIndex(
      [{}, {}, {}],
      [{ rowSpan: (_, i) => (i === 0 ? 10 : 0) }, { colSpan: 0 }],
      null,
    );
    expect(index.query(2, 3)).toEqual([
      { row: 0, column: 0, endRow: 3, endColumn: 1 },
    ]);
    expect(index.query(3, 4)).toEqual([]);
    expect(index.hidden).toEqual(new Set([1, 3, 5]));
  });

  it('terminates row merges before independent expanded detail rows', () => {
    const rows = [{ id: 0 }, { id: 1 }, { id: 2 }, { id: 3 }];
    const index = createSpanIndex(
      rows,
      [{}],
      () => [4, 1],
      (row) => row.id === 1,
    );
    expect(index.query(0, 4)).toEqual([
      { row: 0, column: 0, endRow: 2, endColumn: 1 },
      { row: 2, column: 0, endRow: 4, endColumn: 1 },
    ]);
  });

  it('warns once in DEV when page cells exceed the span-index threshold', () => {
    const rows = Math.ceil(Math.sqrt(SPAN_INDEX_WARN_CELLS));
    const cols = Math.ceil(SPAN_INDEX_WARN_CELLS / rows) + 1;

    expect(warnSpanIndexCost(rows, cols)).toBe(true);
    expect(warnSpanIndexCost(rows, cols)).toBe(false);
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy.mock.calls[0][0]).toMatch(/合并索引对当前页整表重建/);

    resetSpanIndexCostWarn();
    warnSpy.mockClear();
    const pageRows = ref(Array.from({ length: rows }, (_, id) => ({ id })));
    const columns = ref(
      Array.from({ length: cols }, (_, i) => ({ key: `c${i}` })),
    );
    const index = useSpanIndex({
      props: { spanMethod: () => [1, 1] },
      rows: pageRows,
      columns,
      rowEpoch: ref(0),
    });
    expect(index.value).not.toBeNull();
    expect(warnSpy).toHaveBeenCalledTimes(1);
  });
});
