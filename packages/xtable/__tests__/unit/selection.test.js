import { ref, reactive, computed, effectScope } from 'vue';
import { useTableState } from '../../src/hooks/use-table-state';
import { useRowIndex } from '../../src/hooks/use-row-index';
import { useSelection } from '../../src/hooks/use-selection';
import { flush } from './helpers/async';
import {
  makeRows,
  selColumns,
  mountTable,
  autoCleanupDom,
} from './helpers/mount-table';

describe('useSelection 选中操作', () => {
  function setup({ columns, rows, propsOverrides = {} }) {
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
      ...propsOverrides,
    });

    const tableColumns = ref(columns);

    const emit = vi.fn();

    const scope = effectScope();

    let state;

    let api;

    scope.run(() => {
      state = useTableState({
        props,
        emit,
        tableColumns,
      });

      const rowIndex = useRowIndex({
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

    function isChecked(row) {
      return api.mergedCheckedKeySet.value.has(String(row.id));
    }

    return { props, emit, scope, state, api, rows, isChecked };
  }

  const flatRows = () => [{ id: '1' }, { id: '2' }, { id: '3' }];

  const selColumn = () => [{ type: 'selection', key: 'sel' }];

  it('toggleAllSelection(true) 全选：所有行选中、emit select-all / selection-change', async () => {
    const rows = flatRows();

    const { api, emit, isChecked, scope } = setup({
      columns: selColumn(),
      rows,
    });

    api.toggleAllSelection(true);

    await flush();

    expect(rows.every((r) => isChecked(r))).toBe(true);
    expect(api.mergedCheckedKeySet.value.size).toBe(3);
    expect(api.isAllChecked.value).toBe(true);
    expect(api.isIndeterminate.value).toBe(false);
    expect(emit).toHaveBeenCalledWith('select-all', expect.any(Array));
    expect(emit).toHaveBeenCalledWith('selection-change', expect.any(Array));

    scope.stop();
  });

  it('toggleAllSelection(false) 取消全选（doUncheckAll）', async () => {
    const rows = flatRows();

    const { api, isChecked, scope } = setup({ columns: selColumn(), rows });

    api.toggleAllSelection(true);
    await flush();
    api.toggleAllSelection(false);
    await flush();

    expect(rows.every((r) => !isChecked(r))).toBe(true);
    expect(api.mergedCheckedKeySet.value.size).toBe(0);
    expect(api.isAllChecked.value).toBe(false);

    scope.stop();
  });

  it('部分选中时 isIndeterminate 为半选态', async () => {
    const rows = flatRows();

    const { api, scope } = setup({ columns: selColumn(), rows });

    api.onRowCheck(rows[0], { selected: true });
    await flush();

    expect(api.isAllChecked.value).toBe(false);
    expect(api.isIndeterminate.value).toBe(true);

    scope.stop();
  });

  it('onRowCheck 单行选中 / 取消，emit select(selection, row)', async () => {
    const rows = flatRows();

    const { api, emit, isChecked, scope } = setup({
      columns: selColumn(),
      rows,
    });

    api.onRowCheck(rows[1], { selected: true });
    await flush();

    expect(isChecked(rows[1])).toBe(true);
    expect(api.mergedCheckedKeySet.value.size).toBe(1);
    expect(emit).toHaveBeenCalledWith('select', expect.any(Array), rows[1]);

    api.onRowCheck(rows[1], { selected: false });
    await flush();

    expect(isChecked(rows[1])).toBe(false);
    expect(api.mergedCheckedKeySet.value.size).toBe(0);

    scope.stop();
  });

  it('Shift 批量勾选：锚点到目标行之间全部选中', async () => {
    const rows = flatRows();

    const { api, isChecked, scope } = setup({ columns: selColumn(), rows });

    // 先排空 setup 中 setDataSource 触发的 dataSource.data watcher（其回调会重置 Shift 锚点）
    await flush();

    // 第一次点击设置锚点
    api.onRowCheck(rows[0], { selected: true });
    await flush();

    // Shift + 点击第 3 行 → 0..2 全部选中
    api.onRowCheck(rows[2], { selected: true, event: { shiftKey: true } });
    await flush();

    expect(rows.map((r) => isChecked(r))).toEqual([true, true, true]);
    expect(api.mergedCheckedKeySet.value.size).toBe(3);

    scope.stop();
  });

  it('selectable 过滤：全选只勾选可选行', async () => {
    const rows = flatRows();

    const columns = [
      { type: 'selection', key: 'sel', selectable: (row) => row.id !== '2' },
    ];

    const { api, isChecked, scope } = setup({ columns, rows });

    api.toggleAllSelection(true);

    await flush();

    expect(rows.map((r) => isChecked(r))).toEqual([true, false, true]);
    expect(api.mergedCheckedKeySet.value.size).toBe(2);

    scope.stop();
  });

  it('受控 checkedRowKeys 不写回非受控内部 keys', async () => {
    const rows = flatRows();
    const { api, props, scope } = setup({
      columns: selColumn(),
      rows,
      propsOverrides: { checkedRowKeys: [] },
    });

    await flush();
    api.onRowCheck(rows[0], { selected: true });
    await flush();
    expect(api.mergedCheckedKeySet.value.size).toBe(0);

    props.checkedRowKeys = null;
    await flush();
    expect(api.mergedCheckedKeySet.value.size).toBe(0);

    scope.stop();
  });

  it('Shift 范围按 selectableRows 视图序而非源数据序', async () => {
    const source = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    // 视图序 b → c → a（模拟排序后）；源序 Shift a..c 会漏掉中间，视图序应全选
    const viewOrder = computed(() => [source[1], source[2], source[0]]);
    const emit = vi.fn();
    const props = reactive({
      rowKey: 'id',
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
    const tableColumns = ref(selColumn());
    const scope = effectScope();
    let api;

    scope.run(() => {
      const state = useTableState({ props, emit, tableColumns });
      const rowIndex = useRowIndex({
        dataSource: state.dataSource,
        props,
        childrenKey: state.childrenKey,
        selectableFn: state.selectableFn,
      });

      state.setDataSource({ data: source });
      api = useSelection({
        props,
        emit,
        dataSource: state.dataSource,
        selectionColumn: state.selectionColumn,
        selectableFn: state.selectableFn,
        selectableRows: viewOrder,
        childrenKey: state.childrenKey,
        checkStrictly: state.checkStrictly,
        rowIndex,
      });
    });

    await flush();
    api.onRowCheck(source[1], { selected: true });
    await flush();
    api.onRowCheck(source[0], {
      selected: true,
      event: { shiftKey: true },
    });
    await flush();

    expect(api.mergedCheckedKeySet.value.has('a')).toBe(true);
    expect(api.mergedCheckedKeySet.value.has('b')).toBe(true);
    expect(api.mergedCheckedKeySet.value.has('c')).toBe(true);
    expect(api.mergedCheckedKeySet.value.size).toBe(3);

    scope.stop();
  });

  it('checkStrictly:true 全选覆盖所有层级（父子不关联模式的深遍历）', async () => {
    const rows = [
      { id: 'p1', children: [{ id: 'c1' }, { id: 'c2' }] },
      { id: 'p2' },
    ];

    const { api, scope } = setup({
      columns: selColumn(),
      rows,
      propsOverrides: { treeProps: { checkStrictly: true } },
    });

    api.toggleAllSelection(true);

    await flush();

    const keySet = api.mergedCheckedKeySet.value;

    // checkStrictly 全选：所有层级节点均应在 key set 中
    expect(keySet.has('p1')).toBe(true);
    expect(keySet.has('c1')).toBe(true);
    expect(keySet.has('c2')).toBe(true);
    expect(keySet.has('p2')).toBe(true);
    expect(keySet.size).toBe(4);

    scope.stop();
  });

  it('checkStrictly:true 勾选父节点不级联子节点', async () => {
    const rows = [{ id: 'p1', children: [{ id: 'c1' }] }];

    const { api, scope } = setup({
      columns: selColumn(),
      rows,
      propsOverrides: { treeProps: { checkStrictly: true } },
    });

    api.onRowCheck(rows[0], { selected: true });
    await flush();

    const keySet = api.mergedCheckedKeySet.value;

    // checkStrictly 父子独立：勾选父节点不影响子节点
    expect(keySet.has('p1')).toBe(true);
    expect(keySet.has('c1')).toBe(false);

    scope.stop();
  });

  it('checkStrictly:false 勾选父节点级联子节点', async () => {
    const rows = [{ id: 'p1', children: [{ id: 'c1' }, { id: 'c2' }] }];

    const { api, scope } = setup({ columns: selColumn(), rows });

    api.onRowCheck(rows[0], { selected: true });
    await flush();

    const keySet = api.mergedCheckedKeySet.value;

    // 级联模式：勾选父节点，子节点也应在 key set 中
    expect(keySet.has('c1')).toBe(true);
    expect(keySet.has('c2')).toBe(true);

    scope.stop();
  });

  it('clearSelection 清空所有选中', async () => {
    const rows = flatRows();

    const { api, isChecked, scope } = setup({
      columns: selColumn(),
      rows,
    });

    api.toggleAllSelection(true);

    await flush();

    expect(api.mergedCheckedKeySet.value.size).toBe(3);

    api.clearSelection();

    await flush();

    expect(api.mergedCheckedKeySet.value.size).toBe(0);
    expect(rows.every((r) => !isChecked(r))).toBe(true);

    scope.stop();
  });
});

describe('useTableState reserveSelection（数据更新后保留选中）', () => {
  function setup({ columns, propsOverrides = {} }) {
    const props = reactive({
      rowKey: 'id',
      treeProps: {
        children: 'children',
        hasChildren: 'hasChildren',
        checkStrictly: false,
      },
      ...propsOverrides,
    });

    const tableColumns = ref(columns);

    const emit = vi.fn();

    const scope = effectScope();

    let state;
    let api;

    scope.run(() => {
      state = useTableState({ props, emit, tableColumns });

      const rowIndex = useRowIndex({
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

    state.setDataSource({ data: [] });

    return { props, emit, scope, state, api };
  }

  it('virtualized + reserveSelection:true 时，setDataSource 换数据后按 key Set 保留选中', () => {
    const { state, api, scope } = setup({
      columns: [{ type: 'selection', key: 'sel', reserveSelection: true }],
      propsOverrides: { virtualized: true },
    });

    const rowsA = [
      { id: 'a1', name: 'A' },
      { id: 'a2', name: 'B' },
    ];

    state.setDataSource({ data: rowsA });
    // 选中 a1
    api.onRowCheck(rowsA[0], { selected: true });

    expect(api.mergedCheckedKeySet.value.has('a1')).toBe(true);
    expect(api.mergedCheckedKeySet.value.has('a2')).toBe(false);

    // 模拟翻页 / 刷新：同 key 的新行对象
    const rowsB = [
      { id: 'a1', name: 'A2' },
      { id: 'a3', name: 'C' },
    ];

    state.setDataSource({ data: rowsB });

    // key Set 保持不变，a1 仍选中
    expect(api.mergedCheckedKeySet.value.has('a1')).toBe(true);
    expect(api.mergedCheckedKeySet.value.has('a3')).toBe(false);

    scope.stop();
  });

  it('未开启 reserveSelection 时，换数据后 key Set 保持（非受控模式不自动清除）', () => {
    const { state, api, scope } = setup({
      columns: [{ type: 'selection', key: 'sel' }],
      propsOverrides: { virtualized: true },
    });

    const rowsA = [{ id: 'a1' }];

    state.setDataSource({ data: rowsA });
    api.onRowCheck(rowsA[0], { selected: true });

    const rowsB = [{ id: 'a1' }];

    state.setDataSource({ data: rowsB });

    // 非受控模式下 uncontrolledCheckedRowKeys 不因 setDataSource 而清除
    expect(api.mergedCheckedKeySet.value.has('a1')).toBe(true);

    scope.stop();
  });

  it('非虚拟滚动模式下 reserveSelection 同样通过 key Set 工作', () => {
    const { state, api, scope } = setup({
      columns: [{ type: 'selection', key: 'sel', reserveSelection: true }],
      propsOverrides: { virtualized: false, virtualScrollY: false },
    });

    const rowsA = [{ id: 'a1' }];

    state.setDataSource({ data: rowsA });
    api.onRowCheck(rowsA[0], { selected: true });

    const rowsB = [{ id: 'a1' }];

    state.setDataSource({ data: rowsB });

    expect(api.mergedCheckedKeySet.value.has('a1')).toBe(true);

    scope.stop();
  });
});

describe('多选组件级行为（小数据量主线程路径）', () => {
  autoCleanupDom();

  const rowCheckbox = (wrapper, rowIndex) =>
    wrapper.findAll('tbody tr')[rowIndex].findAll('td')[0].find('input');

  it('rowSelection=true 时点击行任意单元格勾选该行', async () => {
    const wrapper = mountTable({
      data: makeRows(3),
      columns: selColumns,
      rowSelection: true,
    });

    await flush();

    const nameTd = wrapper.findAll('tbody tr')[0].findAll('td')[1];

    await nameTd.trigger('click');
    await flush();

    const selects = wrapper.emitted('select');

    expect(selects).toHaveLength(1);
    expect(selects[0][0]).toHaveLength(1);
    expect(selects[0][0][0]).toMatchObject({ id: 'r0' });
    expect(wrapper.emitted('selection-change')).toHaveLength(1);

    wrapper.unmount();
  });

  it('再次点击已选中行取消勾选', async () => {
    const wrapper = mountTable({
      data: makeRows(3),
      columns: selColumns,
      rowSelection: true,
    });

    await flush();

    const nameTd = wrapper.findAll('tbody tr')[0].findAll('td')[1];

    await nameTd.trigger('click');
    await flush();
    await nameTd.trigger('click');
    await flush();

    expect(rowCheckbox(wrapper, 0).element.checked).toBe(false);
    expect(wrapper.emitted('select')).toHaveLength(2);

    wrapper.unmount();
  });

  it('直接点击 checkbox 勾选行（change 事件路径）', async () => {
    const wrapper = mountTable({
      data: makeRows(3),
      columns: selColumns,
      rowSelection: true,
    });

    await flush();

    const input = rowCheckbox(wrapper, 1);

    input.element.checked = true;
    await input.trigger('change');
    await flush();

    expect(rowCheckbox(wrapper, 1).element.checked).toBe(true);
    expect(wrapper.emitted('select')[0][0][0]).toMatchObject({ id: 'r1' });

    wrapper.unmount();
  });

  it('表头全选 checkbox 勾选当前页所有行', async () => {
    const wrapper = mountTable({
      data: makeRows(3),
      columns: selColumns,
      rowSelection: true,
    });

    await flush();

    const headerInput = wrapper.find('thead input.md-checkbox-stub');

    headerInput.element.checked = true;
    await headerInput.trigger('change');
    await flush();

    const boxes = wrapper.findAll('tbody input.md-checkbox-stub');

    expect(boxes).toHaveLength(3);
    expect(boxes.every((b) => b.element.checked)).toBe(true);
    expect(wrapper.emitted('select-all')).toHaveLength(1);
    expect(wrapper.emitted('select-all')[0][0]).toHaveLength(3);

    wrapper.unmount();
  });

  it('排序后视图行序与 getFilteredAndSortedData 一致且可全选', async () => {
    const data = [
      { id: 'a', name: '3' },
      { id: 'b', name: '1' },
      { id: 'c', name: '2' },
    ];
    const wrapper = mountTable({
      data,
      columns: [
        { type: 'selection', key: 'sel' },
        { prop: 'name', sortable: true },
      ],
      sortOrders: { name: 'ascending' },
    });

    await flush();

    expect(wrapper.vm.getFilteredAndSortedData().map((row) => row.id)).toEqual([
      'b',
      'c',
      'a',
    ]);

    const headerInput = wrapper.find('thead input.md-checkbox-stub');

    headerInput.element.checked = true;
    await headerInput.trigger('change');
    await flush();

    expect(
      wrapper.vm.getSelectionRows().map((row) => row.id).sort(),
    ).toEqual(['a', 'b', 'c']);
    wrapper.unmount();
  });

  it('rowSelection=true 且无 selection 列时注入 radio 列，点击行切换单选', async () => {
    const wrapper = mountTable({
      data: makeRows(3),
      columns: [{ prop: 'name', label: '名称', key: 'name' }],
      rowSelection: true,
    });

    await flush();

    const radios = wrapper.findAll('tbody input.md-radio-stub');

    expect(radios).toHaveLength(3);

    const nameTd = wrapper.findAll('tbody tr')[1].findAll('td')[1];

    await nameTd.trigger('click');
    await flush();

    const radiosAfter = wrapper.findAll('tbody input.md-radio-stub');

    expect(radiosAfter[1].element.checked).toBe(true);
    expect(radiosAfter[0].element.checked).toBe(false);
    expect(wrapper.findAll('tbody tr')[1].attributes('aria-selected')).toBe(
      'true',
    );
    expect(wrapper.findAll('tbody tr')[0].attributes('aria-selected')).toBe(
      'false',
    );

    await wrapper.findAll('tbody tr')[0].findAll('td')[1].trigger('click');
    await flush();

    expect(wrapper.findAll('tbody tr')[0].attributes('aria-selected')).toBe(
      'true',
    );
    expect(wrapper.findAll('tbody tr')[1].attributes('aria-selected')).toBe(
      'false',
    );

    wrapper.unmount();
  });
});
