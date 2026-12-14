import { defineComponent, computed, h } from 'vue';
import { mount } from '@vue/test-utils';
import { createRangeRowFill } from '@claritynexus/plugin-range/internal/hooks/create-range-row-fill';
import { useTableState } from '../../src/hooks/use-table-state';

describe('Range opt-in structural fill', () => {
  let wrapper;

  afterEach(() => wrapper?.unmount());

  function fixture(extra = {}) {
    const props = {
      data: [
        { id: 'a', x: 1 },
        { id: 'b', x: 2 },
      ],
      rowKey: 'id',
      pager: false,
      total: 0,
      treeProps: {
        children: 'children',
        hasChildren: 'hasChildren',
        checkStrictly: false,
      },
      editable: 'ALL',
      keepSource: true,
      rangeFill: {
        createRows: {
          maxRows: 3,
          createRow: ({ rowIndex }) => ({ id: `new-${rowIndex}`, x: 0 }),
        },
      },
      ...extra,
    };
    const emit = vi.fn();
    let state;
    wrapper = mount(
      defineComponent({
        setup() {
          state = useTableState({ props, emit, tableColumns: { value: [] } });
          return () => h('div');
        },
      }),
    );
    const pagedData = computed(() => state.dataSource.data);
    const viewState = {};
    const fill = createRangeRowFill({
      props,
      pagedData,
      getSourceRows: () => state.dataSource.data,
      getViewState: () => viewState,
      runRowFillBatch: state.runInsertRowsBatch,
    });
    return { props, state, emit, fill, viewState };
  }

  const target = { rowStart: 0, rowEnd: 3, columnStart: 0, columnEnd: 0 };

  it('plans without insertion and commits structure and cells as one history entry', () => {
    const { state, fill } = fixture();
    state.updateDataSource('x', 0, 10);
    const planned = fill.plan(target, 'down');
    expect(planned.rows).toHaveLength(4);
    expect(state.dataSource.data).toHaveLength(2);
    fill.run(planned, (rows) => {
      rows.forEach((row, index) => state.replaceRowValue(row, 'x', index + 20));
      return true;
    });
    expect(state.dataSource.data.map((row) => row.x)).toEqual([20, 21, 22, 23]);
    expect(state.undo()).toBe(true);
    expect(state.dataSource.data.map((row) => row.x)).toEqual([10, 2]);
    expect(state.undo()).toBe(true);
    expect(state.dataSource.data[0].x).toBe(1);
    expect(state.redo()).toBe(true);
    expect(state.redo()).toBe(true);
    expect(state.dataSource.data.map((row) => row.id)).toEqual([
      'a',
      'b',
      'new-2',
      'new-3',
    ]);
    expect(state.dataSource.data.map((row) => row.x)).toEqual([20, 21, 22, 23]);
  });

  it('rolls back accepted cells, inserted rows, total and comparison snapshots on failure', () => {
    const { state, fill } = fixture();
    state.updateDataSource('x', 0, 10);
    const total = state.dataSource.total;
    const comparison = new Map(state.comparisonRowMap.value);
    expect(() =>
      fill.run(fill.plan(target, 'down'), (rows) => {
        state.replaceRowValue(rows[0], 'x', 20);
        state.replaceRowValue(rows[2], 'x', 30);
        throw new Error('write failed');
      }),
    ).toThrow('write failed');
    expect(state.dataSource.data.map((row) => row.x)).toEqual([10, 2]);
    expect(state.dataSource.total).toBe(total);
    expect(state.comparisonRowMap.value).toEqual(comparison);
    expect(state.undo()).toBe(true);
    expect(state.dataSource.data[0].x).toBe(1);
  });

  it('rejects async writes and identity edits without leaving structural history', () => {
    const { state, fill } = fixture();
    expect(() =>
      fill.run(fill.plan(target, 'down'), () => Promise.resolve(true)),
    ).toThrow('synchronous');
    expect(() =>
      fill.run(fill.plan(target, 'down'), (rows) =>
        state.replaceRowValue(rows[2], 'id', 'changed'),
      ),
    ).toThrow('row keys');
    expect(state.dataSource.data).toHaveLength(2);
    expect(state.undo()).toBe(false);
  });

  it('restores source rows when a row identity listener fails before field history records', () => {
    const { state, fill } = fixture();
    state.bindRowIdentityListener(() => {
      throw new Error('identity failed');
    });
    expect(() =>
      fill.run(fill.plan(target, 'down'), (rows) =>
        state.replaceRowValue(rows[0], 'x', 99),
      ),
    ).toThrow('identity failed');
    expect(state.dataSource.data.map((row) => row.x)).toEqual([1, 2]);
    expect(state.undo()).toBe(false);
  });

  it('keeps failed structural undo retryable rather than removing unrelated appended rows', () => {
    const { state, fill } = fixture();
    fill.run(fill.plan(target, 'down'), (rows) => {
      state.replaceRowValue(rows[0], 'x', 20);
      return true;
    });
    state.dataSource.data.push({ id: 'unrelated', x: 99 });
    expect(() => state.undo()).toThrow('structure has changed');
    expect(state.dataSource.data[0].x).toBe(20);
    expect(state.dataSource.data.at(-1).id).toBe('unrelated');
    state.dataSource.data.pop();
    expect(state.undo()).toBe(true);
    expect(state.dataSource.data.map((row) => row.x)).toEqual([1, 2]);
  });

  it.each([
    { pager: true },
    { lazy: true },
    { treeIndex: true },
    { data: [{ id: 'tree', x: 1, children: [{ id: 'child', x: 2 }] }] },
    { remote: true },
    { infiniteScroll: true },
    { total: 100 },
  ])('rejects unsupported host configuration %j before insertion', (config) => {
    const { state, fill } = fixture(config);
    const previous = state.dataSource.data.slice();
    expect(() => fill.plan(target, 'down')).toThrow('local flat view');
    expect(state.dataSource.data).toEqual(previous);
  });

  it.each(['sorting', 'filtering', 'overlay'])(
    'rejects active %s even if visible identities match',
    (key) => {
      const { fill, viewState } = fixture();
      viewState[key] = true;
      expect(() => fill.plan(target, 'down')).toThrow('local flat view');
    },
  );

  it('rejects missing, duplicate and async factory keys, excessive bounds and stale plans', () => {
    const { props, fill, state } = fixture();
    props.rangeFill.createRows.createRow = () => ({ x: 0 });
    expect(() => fill.plan(target, 'down')).toThrow('stable row keys');
    props.rangeFill.createRows.createRow = () => ({ id: 'a' });
    expect(() => fill.plan(target, 'down')).toThrow('stable row keys');
    props.rangeFill.createRows.createRow = () => Promise.resolve({ id: 'c' });
    expect(() => fill.plan(target, 'down')).toThrow('synchronous');
    props.rangeFill.createRows.createRow = ({ rowIndex }) => ({ id: rowIndex });
    props.rangeFill.createRows.maxRows = 1;
    expect(() => fill.plan(target, 'down')).toThrow('bound');
    props.rangeFill.createRows.maxRows = 3;
    const planned = fill.plan(target, 'down');
    state.touchData();
    expect(() => fill.run(planned, () => true)).toThrow('view changed');
    expect(state.dataSource.data).toHaveLength(2);
  });

  it('preserves disabled defaults and supports function row keys with zero keys', () => {
    const { props, fill, state } = fixture({ rowKey: (row) => row.id });
    props.rangeFill.createRows = false;
    expect(fill.plan(target, 'down')).toBeNull();
    props.rangeFill.createRows = {
      maxRows: 3,
      createRow: ({ rowIndex }) => ({ id: rowIndex - 2 }),
    };
    fill.run(fill.plan(target, 'down'), (rows) => {
      state.replaceRowValue(rows[2], 'x', 5);
      return true;
    });
    expect(state.dataSource.data.map((row) => row.id)).toEqual([
      'a',
      'b',
      0,
      1,
    ]);
    expect(state.undo()).toBe(true);
    expect(state.redo()).toBe(true);
    expect(state.dataSource.data.map((row) => row.id)).toEqual([
      'a',
      'b',
      0,
      1,
    ]);
  });

  it('accepts only its own single-use plans and never calls the writer for invalid plans', () => {
    const { fill, state } = fixture();
    const planned = fill.plan(target, 'down');
    const write = vi.fn((rows) => {
      state.replaceRowValue(rows[2], 'x', 5);
      return true;
    });
    expect(() => fill.run({ ...planned }, write)).toThrow('plan is invalid');
    expect(write).not.toHaveBeenCalled();
    fill.run(planned, write);
    expect(() => fill.run(planned, write)).toThrow('plan is invalid');
    expect(write).toHaveBeenCalledOnce();
    expect(state.undo()).toBe(true);
    expect(state.undo()).toBe(false);
  });

  it.each(['config', 'disable', 'sorting'])(
    'rejects a plan when %s changes before commit',
    (change) => {
      const { fill, props, state, viewState } = fixture();
      const planned = fill.plan(target, 'down');
      const write = vi.fn();
      if (change === 'config')
        props.rangeFill.createRows = { ...props.rangeFill.createRows };
      if (change === 'disable') props.rangeFill.createRows.enabled = false;
      if (change === 'sorting') viewState.sorting = true;
      expect(() => fill.run(planned, write)).toThrow(
        change === 'sorting' ? 'local flat view' : 'view changed',
      );
      expect(write).not.toHaveBeenCalled();
      expect(state.dataSource.data.map((row) => row.id)).toEqual(['a', 'b']);
      expect(state.undo()).toBe(false);
    },
  );

  it('does not append empty rows for rejected or no-op writes', () => {
    const { fill, state } = fixture();
    expect(() => fill.run(fill.plan(target, 'down'), () => false)).toThrow(
      'not committed',
    );
    expect(() => fill.run(fill.plan(target, 'down'), () => true)).toThrow(
      'did not change',
    );
    expect(state.dataSource.data).toHaveLength(2);
    expect(state.undo()).toBe(false);
  });

  it('rejects factories that replace their source view and nonfinite row keys', () => {
    const { fill, state, props } = fixture();
    props.rangeFill.createRows.createRow = () => ({ id: Infinity });
    expect(() => fill.plan(target, 'down')).toThrow('stable row keys');
    props.rangeFill.createRows.createRow = ({ rowIndex }) => {
      state.touchData();
      return { id: rowIndex };
    };
    expect(() => fill.plan(target, 'down')).toThrow('factory changed');
    expect(state.dataSource.data).toHaveLength(2);
  });
});
