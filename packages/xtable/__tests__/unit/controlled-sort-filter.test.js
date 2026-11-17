import { reactive, watch } from 'vue';
import { useColumnConfig } from '../../src/hooks/use-column-config';
import { useFilter } from '../../src/hooks/use-filter';
import { filterRecordSignature } from '../../src/utils/filter';
import { useSort } from '../../src/hooks/use-sort';
import { flush } from './helpers/async';
import { mountTable, autoCleanupDom } from './helpers/mount-table';
import { createHookScope } from './helpers/hook-scope';

const rows = [
  { id: '1', qty: 3, category: 'fruit' },
  { id: '2', qty: 1, category: 'veg' },
  { id: '3', qty: 2, category: 'fruit' },
];

const columns = [
  { prop: 'qty', key: 'quantity', label: '数量', sortable: true },
  { prop: 'category', key: 'category', label: '分类' },
];

describe('受控排序筛选首屏', () => {
  autoCleanupDom();

  it.each([
    [{ sortOrders: { qty: 'ascending' } }, ['2', '3', '1']],
    [{ filterOptionValue: { category: 'fruit' } }, ['1', '3']],
    [{ filterOptionValues: { category: ['fruit'] } }, ['1', '3']],
    [
      {
        sortOrders: { quantity: 'ascending' },
        filterOptionValue: { category: 'fruit' },
      },
      ['3', '1'],
    ],
    [
      {
        sortOrders: { quantity: 'descending' },
        filterOptionValues: { category: ['fruit'] },
      },
      ['1', '3'],
    ],
    [
      {
        filterOptionValue: { category: 'veg' },
        filterOptionValues: { category: ['fruit'] },
      },
      ['1', '3'],
    ],
    [
      { sortOrders: { category: 'ascending', quantity: 'ascending' } },
      ['3', '1', '2'],
    ],
    [
      {
        remote: true,
        sortOrders: { quantity: 'ascending' },
        filterOptionValues: { category: ['fruit'] },
      },
      ['1', '2', '3'],
    ],
  ])('初始配置 %j 直接生成首屏结果', async (controlled, ids) => {
    const wrapper = mountTable({ data: rows, columns, ...controlled });

    expect(wrapper.vm.getFilteredAndSortedData().map((row) => row.id)).toEqual(
      ids,
    );

    await flush();
    expect(
      wrapper
        .findAll('tbody tr[data-v-row-key]')
        .map((row) => row.attributes('data-v-row-key')),
    ).toEqual(ids);

    expect(wrapper.emitted('sort-change')).toBeUndefined();
    expect(wrapper.emitted('filter-change')).toBeUndefined();
    wrapper.unmount();
  });

  it.each(['filterOptionValue', 'filterOptionValues'])(
    '%s 与排序的后续变更、清空及数据替换继续生效',
    async (filterProp) => {
      const valueOf = (value) =>
        filterProp === 'filterOptionValues' ? [value] : value;

      const wrapper = mountTable({
        data: rows,
        columns,
        sortOrders: { quantity: 'ascending' },
        [filterProp]: { category: valueOf('fruit') },
      });

      await wrapper.setProps({
        sortOrders: { quantity: 'descending' },
        [filterProp]: { category: valueOf('veg') },
      });
      expect(
        wrapper.vm.getFilteredAndSortedData().map((row) => row.id),
      ).toEqual(['2']);

      await wrapper.setProps({ [filterProp]: { category: null } });
      expect(
        wrapper.vm.getFilteredAndSortedData().map((row) => row.id),
      ).toEqual(['1', '3', '2']);

      await wrapper.setProps({ data: [{ id: '4', qty: 0 }, ...rows] });
      expect(
        wrapper.vm.getFilteredAndSortedData().map((row) => row.id),
      ).toEqual(['1', '3', '2', '4']);

      await wrapper.setProps({ sortOrders: null });
      expect(
        wrapper.vm.getFilteredAndSortedData().map((row) => row.id),
      ).toEqual(['4', '1', '2', '3']);
      wrapper.unmount();
    },
  );

  it('列级初始 sortOrder 使用真实字段排序', () => {
    const wrapper = mountTable({
      data: rows,
      columns: [{ ...columns[0], sortOrder: 'ascending' }],
    });

    expect(wrapper.vm.getFilteredAndSortedData().map((row) => row.qty)).toEqual(
      [1, 2, 3],
    );
    wrapper.unmount();
  });

  it('固定筛选值下替换列筛选函数与模式会重算并恢复视图', async () => {
    const wrapper = mountTable({
      data: rows,
      columns: [{ ...columns[1], filter: () => true }],
      filterOptionValues: { category: ['fruit', 'veg'] },
    });
    try {
      expect(wrapper.vm.getFilteredAndSortedData()).toHaveLength(3);
      await wrapper.setProps({
        columns: [{ ...columns[1], filterMode: 'and' }],
      });
      expect(wrapper.vm.getFilteredAndSortedData()).toEqual([]);
      await wrapper.setProps({
        columns: [{ ...columns[1], filterMode: 'or' }],
      });
      expect(
        wrapper.vm.getFilteredAndSortedData().map((row) => row.id),
      ).toEqual(['1', '2', '3']);
      await wrapper.setProps({
        columns: [
          { ...columns[1], filterMethod: (_value, row) => row.id === '2' },
        ],
      });
      expect(
        wrapper.vm.getFilteredAndSortedData().map((row) => row.id),
      ).toEqual(['2']);
      await wrapper.setProps({ columns: [columns[1]] });
      expect(wrapper.vm.getFilteredAndSortedData()).toHaveLength(3);
    } finally {
      wrapper.unmount();
    }
  });

  it('移除表格受控排序后恢复列级排序', async () => {
    const wrapper = mountTable({
      data: rows,
      columns: [{ ...columns[0], sortOrder: 'descending' }],
      sortOrders: { quantity: 'ascending' },
    });

    expect(wrapper.vm.getFilteredAndSortedData().map((row) => row.qty)).toEqual(
      [1, 2, 3],
    );
    await wrapper.setProps({ sortOrders: null });
    expect(wrapper.vm.getFilteredAndSortedData().map((row) => row.qty)).toEqual(
      [3, 2, 1],
    );
    wrapper.unmount();
  });

  it.each([null, {}])('单值筛选整体替换为 %j 时清除旧条件', async (empty) => {
    const wrapper = mountTable({
      data: rows,
      columns,
      filterOptionValue: { category: 'fruit', qty: 3 },
    });

    await wrapper.setProps({ filterOptionValue: { category: 'veg' } });
    expect(wrapper.vm.getFilteredAndSortedData().map((row) => row.id)).toEqual([
      '2',
    ]);
    await wrapper.setProps({ filterOptionValue: empty });
    expect(wrapper.vm.getFilteredAndSortedData().map((row) => row.id)).toEqual([
      '1',
      '2',
      '3',
    ]);
    wrapper.unmount();
  });

  it('双属性持续由多值记录优先，移除后恢复最新单值记录', async () => {
    const wrapper = mountTable({
      data: rows,
      columns,
      filterOptionValue: { category: 'veg' },
      filterOptionValues: { category: ['fruit'] },
    });

    await wrapper.setProps({ filterOptionValue: { qty: 1 } });
    expect(wrapper.vm.getFilteredAndSortedData().map((row) => row.id)).toEqual([
      '1',
      '3',
    ]);
    await wrapper.setProps({ filterOptionValues: {} });
    expect(wrapper.vm.getFilteredAndSortedData().map((row) => row.id)).toEqual([
      '1',
      '2',
      '3',
    ]);
    await wrapper.setProps({ filterOptionValues: null });
    expect(wrapper.vm.getFilteredAndSortedData().map((row) => row.id)).toEqual([
      '2',
    ]);
    await wrapper.setProps({ filterOptionValue: null });
    expect(wrapper.vm.getFilteredAndSortedData().map((row) => row.id)).toEqual([
      '1',
      '2',
      '3',
    ]);
    wrapper.unmount();
  });

  it.each([true, false])(
    '初始 remote=%s，模式往返切换重新应用最新受控条件',
    async (remote) => {
      const wrapper = mountTable({
        data: rows,
        columns,
        remote,
        sortOrders: { quantity: 'ascending' },
        filterOptionValues: { category: ['fruit'] },
      });

      await wrapper.setProps({ remote: true });
      expect(
        wrapper.vm.getFilteredAndSortedData().map((row) => row.id),
      ).toEqual(['1', '2', '3']);
      await wrapper.setProps({ sortOrders: { quantity: 'descending' } });
      await wrapper.setProps({ remote: false });
      expect(
        wrapper.vm.getFilteredAndSortedData().map((row) => row.id),
      ).toEqual(['1', '3']);
      await wrapper.setProps({ remote: true });
      expect(
        wrapper.vm.getFilteredAndSortedData().map((row) => row.id),
      ).toEqual(['1', '2', '3']);
      wrapper.unmount();
    },
  );

  it.each([false, true])(
    '列替换刷新比较器与 key 字段绑定，多列=%s',
    async (multiple) => {
      const wrapper = mountTable({
        data: rows,
        columns,
        sortOrders: multiple
          ? { quantity: 'ascending', category: 'ascending' }
          : { quantity: 'ascending' },
      });

      await wrapper.setProps({
        columns: [{ ...columns[0], sorter: (a, b) => b - a }, columns[1]],
      });
      expect(
        wrapper.vm.getFilteredAndSortedData().map((row) => row.id),
      ).toEqual(['1', '3', '2']);

      await wrapper.setProps({
        columns: [
          { ...columns[0], key: 'old-quantity' },
          { ...columns[1], key: 'quantity', sortable: true },
        ],
      });
      expect(
        wrapper.vm.getFilteredAndSortedData().map((row) => row.id),
      ).toEqual(['1', '3', '2']);
      wrapper.unmount();
    },
  );

  it('无受控排序时仅切换 remote 也刷新筛选并保留实例排序', async () => {
    const wrapper = mountTable({
      data: rows,
      columns,
      remote: true,
      filterOptionValue: { category: 'fruit' },
    });

    await wrapper.setProps({ remote: false });
    expect(wrapper.vm.getFilteredAndSortedData().map((row) => row.id)).toEqual([
      '1',
      '3',
    ]);
    wrapper.vm.sort('qty', 'ascending');
    await wrapper.setProps({ remote: true });
    expect(wrapper.vm.getFilteredAndSortedData().map((row) => row.id)).toEqual([
      '1',
      '2',
      '3',
    ]);
    await wrapper.setProps({ remote: false });
    expect(wrapper.vm.getFilteredAndSortedData().map((row) => row.id)).toEqual([
      '3',
      '1',
    ]);
    wrapper.unmount();
  });
});

describe('受控状态初始化依赖及副作用', () => {
  it('初始受控排序后同轮 clearSort 不吞掉下一次真实排序', async () => {
    const scope = createHookScope();
    let sort;
    const execFilter = vi.fn((data) => ({ result: data }));
    scope.run(() => {
      sort = useSort({
        props: { sortOrders: { qty: 'ascending' } },
        emit: vi.fn(),
        dataSource: { data: rows },
        execFilter,
        filterMap: new Map(),
        controlledFilterMap: new Map(),
        getColumnByField: () => columns[0],
      });
      sort.clearAllSort();
    });

    await flush();
    expect(execFilter).toHaveBeenCalledTimes(1);
    sort.singleSortState.value = { prop: 'qty', order: 'descending' };
    await flush();
    expect(execFilter).toHaveBeenCalledTimes(2);
    expect(sort.filteredData.value.map((row) => row.qty)).toEqual([3, 2, 1]);
    scope.stop();
  });

  it('初始化只计算一次，双筛选属性同轮更新只重算一次', async () => {
    const scope = createHookScope();
    const props = reactive({
      columns,
      data: rows,
      sortOrders: { quantity: 'ascending' },
      filterOptionValue: { category: 'veg' },
      filterOptionValues: { category: ['fruit'] },
    });
    const dataSource = reactive({ data: rows });
    let sort;
    let execFilter;

    scope.run(() => {
      const config = useColumnConfig({ props });
      const filter = useFilter({
        props,
        emit: vi.fn(),
        getColumnByField: config.getColumnByField,
      });

      execFilter = vi.fn(filter.execFilter);
      sort = useSort({
        props,
        emit: vi.fn(),
        dataSource,
        ...config,
        ...filter,
        execFilter,
      });

      expect(execFilter).not.toHaveBeenCalled();
      watch(
        () => dataSource.data,
        () => sort.runFilterSortPipeline(false),
        {
          immediate: true,
        },
      );
      watch(
        [
          () => filterRecordSignature(props.filterOptionValue),
          () => filterRecordSignature(props.filterOptionValues),
        ],
        () => sort.runFilterSortPipeline(false),
      );
    });

    expect(sort.filteredData.value.map((row) => row.id)).toEqual(['3', '1']);
    await flush();
    expect(execFilter).toHaveBeenCalledTimes(1);

    props.filterOptionValue = { category: 'fruit' };
    props.filterOptionValues = { category: ['veg'] };
    await flush();
    expect(execFilter).toHaveBeenCalledTimes(2);
    expect(sort.filteredData.value.map((row) => row.id)).toEqual(['2']);

    props.sortOrders.quantity = 'descending';
    await flush();
    expect(execFilter).toHaveBeenCalledTimes(3);

    sort.singleSortState.value = { prop: 'qty', order: 'ascending' };
    await flush();
    expect(execFilter).toHaveBeenCalledTimes(4);
    scope.stop();
  });

  it('字段匹配优先于同名列键，列键保留比较器配置', () => {
    const scope = createHookScope();
    scope.run(() => {
      const config = useColumnConfig({
        props: {
          columns: [
            { prop: 'other', key: 'qty' },
            { prop: 'qty', key: 'quantity', sorter: (a, b) => b - a },
          ],
        },
      });
      const column = config.getColumnByField('quantity');

      expect(config.getColumnByField('qty')).toBe(column);
      const sort = useSort({
        props: { sortOrders: { quantity: 'ascending' } },
        emit: vi.fn(),
        dataSource: { data: rows },
        execFilter: (data) => ({ result: data }),
        filterMap: new Map(),
        controlledFilterMap: new Map(),
        ...config,
      });

      sort.runFilterSortPipeline(false);
      expect(sort.filteredData.value.map((row) => row.qty)).toEqual([3, 2, 1]);
    });
    scope.stop();
  });
});
