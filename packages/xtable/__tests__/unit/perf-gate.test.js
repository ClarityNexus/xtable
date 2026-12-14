import { ref, reactive, effectScope } from 'vue';
import { vi } from 'vitest';
import { isRowMarkedEditable } from '@claritynexus/shared';
import { useRowIndex } from '../../src/hooks/use-row-index';
import { useTableState } from '../../src/hooks/use-table-state';
import { useSelection } from '../../src/hooks/use-selection';
import { flush } from './helpers/async';
import { makeRows, mountTable, autoCleanupDom } from './helpers/mount-table';

describe('性能门禁（编辑/追加/滚动/勾选）', () => {
  autoCleanupDom();

  it('平铺尾部追加 1000 行：posByKey 增量且无全量丢弃旧 flatRows', async () => {
    const seed = makeRows(100);
    const dataSource = reactive({ data: seed });
    const scope = effectScope();
    let index;

    scope.run(() => {
      index = useRowIndex({
        dataSource,
        props: { rowKey: 'id' },
        childrenKey: ref('children'),
        selectableFn: ref(null),
      });
    });

    await flush();

    const flatBefore = index.index.value.flatRows;

    dataSource.data = [...seed, ...makeRows(1000, 'x')];
    await flush();

    expect(index.index.value.flatRows).toBe(flatBefore);
    expect(index.index.value.pos.size).toBe(1100);
    expect(index.index.value.pos.get('x999')).toBe(1099);

    scope.stop();
  });

  it('表格编辑 50 次后数据仍可读且无抛错', async () => {
    const wrapper = mountTable({
      data: makeRows(200),
      columns: [{ prop: 'name' }, { prop: 'id' }],
      height: 240,
      virtualized: true,
      editable: 'ALL',
    });

    await flush();

    for (let i = 0; i < 50; i += 1) {
      const row = wrapper.vm.dataSource.data[0];

      wrapper.vm.updateRow(row, { name: `edit-${i}` });
    }

    await flush();
    expect(wrapper.vm.dataSource.data[0].name).toBe('edit-49');
    expect(wrapper.vm.dataSource.data[0].$v_editable).toBeUndefined();
    wrapper.unmount();
  });

  it('宽树勾选单叶：半选祖先数等于深度且不膨胀', async () => {
    const depth = 6;
    const width = 80;
    let leaf = { id: 'leaf' };
    let node = leaf;

    for (let d = depth - 1; d >= 0; d -= 1) {
      const siblings = Array.from({ length: width }, (_, i) => ({
        id: `s-${d}-${i}`,
      }));

      node = {
        id: `n-${d}`,
        children: [...siblings, node],
      };
    }

    const rows = [node];
    const props = reactive({
      rowKey: 'id',
      virtualized: false,
      virtualScrollY: false,
      checkedRowKeys: null,
      defaultCheckedRowKeys: null,
      selectOnIndeterminate: true,
      selectable: null,
      loading: false,
      treeProps: {
        children: 'children',
        hasChildren: 'hasChildren',
        checkStrictly: false,
      },
    });
    const tableColumns = ref([{ type: 'selection', key: 'sel' }]);
    const emit = vi.fn();
    const scope = effectScope();
    let state;
    let api;
    let rowIndex;

    scope.run(() => {
      state = useTableState({ props, emit, tableColumns });
      rowIndex = useRowIndex({
        dataSource: state.dataSource,
        props,
        childrenKey: state.childrenKey,
        selectableFn: state.selectableFn,
      });
      api = useSelection({
        props,
        emit,
        dataSource: state.dataSource,
        selectionColumn: state.selectionColumn,
        selectableFn: state.selectableFn,
        selectableRows: state.selectableRows,
        childrenKey: state.childrenKey,
        checkStrictly: state.checkStrictly,
        rowIndex,
      });
    });

    state.setDataSource({ data: rows });
    await flush();

    expect(rowIndex.index.value.byKey.has('leaf')).toBe(true);
    api.onRowCheck(leaf, { selected: true });
    await flush();

    const indeterminate = api.mergedIndeterminateKeySet.value;

    expect(api.mergedCheckedKeySet.value.has('leaf')).toBe(true);
    expect(indeterminate.size).toBe(depth);
    expect(indeterminate.has('n-0')).toBe(true);
    expect(indeterminate.has('n-5')).toBe(true);
    expect(indeterminate.has('s-0-0')).toBe(false);

    scope.stop();
  });

  it('平铺千行全选：勾选集合规模正确且耗时有界', async () => {
    const rows = makeRows(1000);
    const props = reactive({
      rowKey: 'id',
      virtualized: false,
      virtualScrollY: false,
      checkedRowKeys: null,
      defaultCheckedRowKeys: null,
      selectOnIndeterminate: true,
      selectable: null,
      loading: false,
      treeProps: null,
    });
    const tableColumns = ref([{ type: 'selection', key: 'sel' }]);
    const emit = vi.fn();
    const scope = effectScope();
    let state;
    let api;
    let rowIndex;

    scope.run(() => {
      state = useTableState({ props, emit, tableColumns });
      rowIndex = useRowIndex({
        dataSource: state.dataSource,
        props,
        childrenKey: state.childrenKey,
        selectableFn: state.selectableFn,
      });
      api = useSelection({
        props,
        emit,
        dataSource: state.dataSource,
        selectionColumn: state.selectionColumn,
        selectableFn: state.selectableFn,
        selectableRows: state.selectableRows,
        childrenKey: state.childrenKey,
        checkStrictly: state.checkStrictly,
        rowIndex,
      });
    });

    state.setDataSource({ data: rows });
    await flush();

    const started = performance.now();

    api.toggleAllSelection(true);
    await flush();

    expect(performance.now() - started).toBeLessThan(400);
    expect(api.mergedCheckedKeySet.value.size).toBe(1000);

    api.toggleAllSelection(false);
    await flush();
    expect(api.mergedCheckedKeySet.value.size).toBe(0);

    scope.stop();
  });

  it('行编辑标记走旁路表，不写 $v_editable', async () => {
    const wrapper = mountTable({
      data: makeRows(3),
      columns: [{ prop: 'name' }],
      editable: 'CLICK',
    });

    await flush();
    await wrapper.findAll('tbody tr')[0].find('td').trigger('click');
    await flush();

    const editableRow = wrapper.find('.clarity-xtable--row-editable');

    expect(editableRow.exists()).toBe(true);

    const current = wrapper.vm.dataSource.data.find(
      (row) => String(row.id) === editableRow.attributes('data-v-row-key'),
    );

    expect(current.$v_editable).toBeUndefined();
    expect(isRowMarkedEditable(current)).toBe(true);
    wrapper.unmount();
  });
});
