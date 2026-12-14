import {
  shallowRef,
  reactive,
  computed,
  watch,
  effectScope,
  nextTick,
  isReactive,
} from 'vue';
import { useTableState } from '../../src/hooks/use-table-state';
import { isRowMarkedEditable } from '@claritynexus/shared';

describe('table state data source', () => {
  it.each([
    [{ rowSpan: 2 }, true, true],
    [{ colSpan: 2 }, true, true],
    [{ rowSpan: () => 1 }, true, true],
    [{ colSpan: () => 1 }, true, true],
    [{ rowSpan: 1, colSpan: 0 }, true, true],
  ])('retains both virtual axes for nested leaf %j', (column, y, x) => {
    const scope = effectScope();
    try {
      const props = reactive({ data: [], virtualized: true });
      const tableColumns = shallowRef([
        { children: [{ prop: 'name', ...column }] },
      ]);
      const state = scope.run(() =>
        useTableState({ props, emit: vi.fn(), tableColumns }),
      );
      expect(state.isVirtualScrollY.value).toBe(y);
      expect(state.isVirtualScrollX.value).toBe(x);
      props.spanMethod = () => [1, 1];
      expect(state.isVirtualScrollY.value).toBe(true);
      expect(state.isVirtualScrollX.value).toBe(true);
      props.spanMethod = null;
      tableColumns.value = [{ prop: 'name' }];
      expect(state.isVirtualScrollY.value).toBe(true);
      expect(state.isVirtualScrollX.value).toBe(true);
      props.virtualized = false;
      expect(state.isVirtualScrollY.value).toBe(false);
      expect(state.isVirtualScrollX.value).toBe(false);
    } finally {
      scope.stop();
    }
  });

  it('retargets current and previous raw rows after edits without clearing active editing', () => {
    const scope = effectScope();
    try {
      const state = scope.run(() =>
        useTableState({
          props: {
            data: [
              { id: 'a', name: 'A' },
              { id: 'b', name: 'B' },
            ],
            rowKey: 'id',
            editable: 'CLICK',
          },
          emit: vi.fn(),
          tableColumns: shallowRef([]),
        }),
      );
      state.setCurrentEditingRow(state.dataSource.data[0]);
      state.replaceRowValue(state.dataSource.data[0], 'name', '');
      expect(state.currentRow.value).toBe(state.dataSource.data[0]);
      state.setCurrentEditingRow(state.dataSource.data[0]);
      expect(isRowMarkedEditable(state.dataSource.data[0])).toBe(true);
      state.setCurrentEditingRow(state.dataSource.data[1]);
      expect(state.oldRow.value).toBe(state.dataSource.data[0]);
      expect(isRowMarkedEditable(state.dataSource.data[0])).toBe(false);
      state.setCurrentEditingRow(state.dataSource.data[0]);
      expect(isRowMarkedEditable(state.dataSource.data[0])).toBe(true);
      expect(isRowMarkedEditable(state.dataSource.data[1])).toBe(false);
    } finally {
      scope.stop();
    }
  });
  it('keeps rows shallow and refreshes consumers after in-place mutations', async () => {
    const scope = effectScope();
    const emit = vi.fn();
    const row = { id: 'a', name: 'A', children: [{ id: 'child' }] };
    let state;
    let names;

    try {
      scope.run(() => {
        state = useTableState({
          props: { data: [row], rowKey: 'id' },
          emit,
          tableColumns: shallowRef([]),
        });
        names = computed(() => state.dataSource.data.map((item) => item.name));
      });

      expect(isReactive(state.dataSource)).toBe(true);
      expect(isReactive(state.dataSource.data)).toBe(false);
      expect(state.dataSource.data[0]).toBe(row);
      expect(isReactive(row.children)).toBe(false);
      expect(names.value).toEqual(['A']);
      emit.mockClear();

      row.name = 'Updated';
      state.dataSource.data.push({ id: 'b', name: 'B' });
      await nextTick();
      expect(names.value).toEqual(['A']);
      expect(emit).not.toHaveBeenCalled();

      const previous = state.dataSource.data;
      state.touchData();
      await nextTick();
      expect(state.dataSource.data).not.toBe(previous);
      expect(state.dataSource.data[0]).toBe(row);
      expect(names.value).toEqual(['Updated', 'B']);
      expect(emit).toHaveBeenCalledOnce();
      expect(emit).toHaveBeenCalledWith('data-change', state.dataSource.data);
    } finally {
      scope.stop();
    }
  });

  it('tracks direct array replacement and total updates independently', async () => {
    const scope = effectScope();
    const emit = vi.fn();
    const totalChanged = vi.fn();
    let state;

    try {
      scope.run(() => {
        state = useTableState({
          props: { data: [], rowKey: 'id' },
          emit,
          tableColumns: shallowRef([]),
        });
        watch(() => state.dataSource.total, totalChanged);
      });
      emit.mockClear();

      state.setDataSource({ total: 10 });
      await nextTick();
      expect(totalChanged).toHaveBeenCalledOnce();
      expect(totalChanged.mock.calls[0].slice(0, 2)).toEqual([10, 0]);
      expect(emit).not.toHaveBeenCalled();

      const rows = [{ id: 'a' }];
      state.dataSource.data = rows;
      await nextTick();
      expect(state.dataSource.data).toBe(rows);
      expect(emit).toHaveBeenCalledOnce();
      expect(emit).toHaveBeenCalledWith('data-change', rows);
      expect(state.dataSource.total).toBe(10);

      state.resetDataSource();
      await nextTick();
      expect(state.dataSource.data).toEqual([]);
      expect(state.dataSource.total).toBe(0);
      expect(totalChanged).toHaveBeenCalledTimes(2);
    } finally {
      scope.stop();
    }
  });
});
