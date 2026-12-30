import { reactive, watch } from 'vue';
import { useColumnConfig } from '../../src/hooks/use-column-config';
import { useFilter } from '../../src/hooks/use-filter';
import { filterRecordSignature } from '../../src/utils/filter';
import { useSort } from '../../src/hooks/use-sort';
import { flush } from './helpers/async';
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
