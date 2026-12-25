import { reactive } from 'vue';
import { useFilter } from '../../src/hooks/use-filter';
import { useSort } from '../../src/hooks/use-sort';
import { __execWorkerFilter as mockExecWorkerFilter } from '../../src/hooks/use-filter-worker';
import { createHookScope } from './helpers/hook-scope';

// 注入可控的 execWorkerFilter（测试环境无真实 Worker），以验证 canUseWorker 阻断逻辑
// 工厂内创建的 vi.fn 稳定且跨 useFilterWorker() 调用共享，经 __execWorkerFilter 暴露给断言
// 注意：必须使用 vi.mock（vitest 仅对 vi.mock 做提升，jest.mock 别名不会被提升到 import 之前）
vi.mock('../../src/hooks/use-filter-worker', () => {
  const execWorkerFilter = vi.fn(async () => []);

  return {
    useFilterWorker: () => ({ execWorkerFilter, releaseWorker: vi.fn() }),
    WORKER_THRESHOLD: 5000,
    __execWorkerFilter: execWorkerFilter,
  };
});

const drain = () =>
  new Promise((resolve) => {
    setTimeout(resolve, 0);
  });

const bigRows = Array.from({ length: 5000 }, (_, i) => ({
  id: i,
  qty: i % 10,
}));

function setup({ controlledEntries = [], columns = [], multiSort = null }) {
  const dataSource = reactive({ data: bigRows });

  const controlledFilterMap = new Map(controlledEntries);

  const filterMap = new Map();

  const execFilter = vi.fn((data) => ({ result: data.slice() }));

  const workerFallback = vi.fn();

  const scope = createHookScope();

  let api;

  scope.run(() => {
    api = useSort({
      props: { remote: false, workerFallback },
      emit: vi.fn(),
      dataSource,
      execFilter,
      filterMap,
      controlledFilterMap,
      getColumnByField: (prop) => columns.find((c) => c.prop === prop),
    });

    if (multiSort) api.multiSortState.value = multiSort;
  });

  return { api, execFilter, workerFallback, scope };
}

describe('useSort Worker 降级与 canUseWorker 收紧（②）', () => {
  // 降级用例会故意触发开发环境 Worker 阻断警告，统一屏蔽以免污染单测输出
  let warnSpy;

  beforeEach(() => {
    mockExecWorkerFilter.mockClear();
    warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    warnSpy.mockRestore();
  });

  it('无筛选排序条件时同步提交视图，不发送空 Worker 查询', () => {
    const { api, execFilter, workerFallback, scope } = setup({});

    expect(api.runFilterSortPipeline()).toBeUndefined();
    expect(api.filteredData.value).toHaveLength(5000);
    expect(execFilter).toHaveBeenCalledTimes(1);
    expect(mockExecWorkerFilter).not.toHaveBeenCalled();
    expect(workerFallback).not.toHaveBeenCalled();
    scope.stop();
  });

  it('清除排序后同步恢复原顺序，旧 Worker 回包不能覆盖视图', async () => {
    let finish;
    mockExecWorkerFilter.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    const { api, execFilter, scope } = setup({
      columns: [{ prop: 'qty', sortable: true }],
    });

    api.commitSortChange({
      column: { prop: 'qty' },
      prop: 'qty',
      order: 'ascending',
    });
    // Worker payload 在微任务中准备，需让出后再断言已派发
    await drain();
    expect(mockExecWorkerFilter).toHaveBeenCalledTimes(1);
    expect(api.clearAllSort()).toBeUndefined();
    const restored = api.filteredData.value;
    expect(restored.map((row) => row.id)).toEqual(bigRows.map((row) => row.id));
    finish([4, 3, 2]);
    await drain();
    expect(api.filteredData.value).toBe(restored);
    expect(execFilter).toHaveBeenCalledTimes(1);
    expect(mockExecWorkerFilter).toHaveBeenCalledTimes(1);
    scope.stop();
  });

  it('无任何函数式配置时 offload 到 Worker，不触发 workerFallback', async () => {
    const { api, execFilter, workerFallback, scope } = setup({
      controlledEntries: [['qty', [1]]],
      columns: [{ prop: 'qty', sortable: true }],
    });

    api.runFilterSortPipeline();
    await drain();

    expect(mockExecWorkerFilter).toHaveBeenCalledTimes(1);
    expect(execFilter).not.toHaveBeenCalled();
    expect(workerFallback).not.toHaveBeenCalled();

    scope.stop();
  });

  it('remote 低阈值也不提交本地 Worker 任务或执行筛选，切换后使旧任务失效', async () => {
    const scope = createHookScope();
    const props = reactive({
      remote: true,
      workerThreshold: 1,
      sortOrders: { qty: 'ascending' },
    });
    const data = [{ qty: 3 }, { qty: 1 }, { qty: 2 }];
    const emit = vi.fn();
    const workerFallback = vi.fn();
    props.workerFallback = workerFallback;
    const predicate = vi.fn(() => false);
    let api;
    scope.run(() => {
      const filter = useFilter({
        props,
        emit,
        getColumnByField: () => ({ prop: 'qty' }),
      });
      filter.setFilterOptionValues('qty', [1]);
      api = useSort({
        props,
        emit,
        dataSource: { data },
        ...filter,
        getColumnByField: () => ({ prop: 'qty', sortable: true }),
      });
      api.runFilterSortPipeline();
      filter.setLocalFilter('qty', predicate);
      api.runFilterSortPipeline(false);
      filter.removeLocalFilter('qty');
    });
    expect(api.filteredData.value).toBe(data);
    expect(mockExecWorkerFilter).not.toHaveBeenCalled();
    expect(predicate).not.toHaveBeenCalled();
    expect(workerFallback).not.toHaveBeenCalled();
    expect(emit).toHaveBeenCalledTimes(1);

    let finish;
    mockExecWorkerFilter.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    props.remote = false;
    await drain();
    expect(mockExecWorkerFilter).toHaveBeenCalledTimes(1);
    props.remote = true;
    await drain();
    expect(api.filteredData.value).toBe(data);
    finish([1]);
    await drain();
    expect(api.filteredData.value).toBe(data);
    expect(mockExecWorkerFilter).toHaveBeenCalledTimes(1);
    scope.stop();
  });

  it('受控列带函数式 filter 时阻断 Worker，降级并通知 workerFallback', async () => {
    const { api, execFilter, workerFallback, scope } = setup({
      controlledEntries: [['qty', [1]]],
      columns: [
        { prop: 'qty', sortable: true, filter: (v, row) => row.qty === v },
      ],
    });

    api.runFilterSortPipeline();
    await drain();

    expect(mockExecWorkerFilter).not.toHaveBeenCalled();
    expect(execFilter).toHaveBeenCalledTimes(1);
    expect(workerFallback).toHaveBeenCalledWith(
      expect.objectContaining({
        rowCount: 5000,
        reasons: expect.arrayContaining(['受控列函数式 filter/filterMethod']),
      }),
    );

    scope.stop();
  });

  it('受控列带函数式 filterMethod 时同样阻断 Worker', async () => {
    const { api, workerFallback, scope } = setup({
      controlledEntries: [['qty', [1]]],
      columns: [
        {
          prop: 'qty',
          sortable: true,
          filterMethod: (v, row) => row.qty === v,
        },
      ],
    });

    api.runFilterSortPipeline();
    await drain();

    expect(mockExecWorkerFilter).not.toHaveBeenCalled();
    expect(workerFallback).toHaveBeenCalledWith(
      expect.objectContaining({
        reasons: expect.arrayContaining(['受控列函数式 filter/filterMethod']),
      }),
    );

    scope.stop();
  });

  it('多列排序带函数式 sortBy 时阻断 Worker，降级并通知 workerFallback', async () => {
    const { api, workerFallback, scope } = setup({
      columns: [{ prop: 'qty', sortable: true }],
      multiSort: [
        {
          prop: 'qty',
          order: 'ascending',
          importance: 1,
          sortBy: (row) => row.qty,
        },
      ],
    });

    api.runFilterSortPipeline();
    await drain();

    expect(mockExecWorkerFilter).not.toHaveBeenCalled();
    expect(workerFallback).toHaveBeenCalledWith(
      expect.objectContaining({
        reasons: expect.arrayContaining([
          '函数式或数组排序配置（compare/sortMethod/sortBy）',
        ]),
      }),
    );

    scope.stop();
  });

  it('单列数组 sortBy 阻断 Worker，降级并通知 workerFallback', async () => {
    const { api, execFilter, workerFallback, scope } = setup({
      columns: [{ prop: 'qty', sortable: true, sortBy: ['qty', 'id'] }],
    });

    api.singleSortState.value = { prop: 'qty', order: 'ascending' };
    api.runFilterSortPipeline();
    await drain();

    expect(mockExecWorkerFilter).not.toHaveBeenCalled();
    expect(execFilter).toHaveBeenCalled();
    expect(workerFallback).toHaveBeenCalledWith(
      expect.objectContaining({
        reasons: expect.arrayContaining([
          '函数式或数组排序配置（compare/sortMethod/sortBy）',
        ]),
      }),
    );

    scope.stop();
  });

  it('将受控列的 filterMode 序列化传入 Worker（避免 and 列在 Worker 中误用 or）', async () => {
    const { api, scope } = setup({
      controlledEntries: [['qty', [1, 2]]],
      columns: [{ prop: 'qty', sortable: true, filterMode: 'and' }],
    });

    api.runFilterSortPipeline();
    await drain();

    expect(mockExecWorkerFilter).toHaveBeenCalledWith(
      expect.objectContaining({
        filterModeMap: { qty: 'and' },
        length: 5000,
      }),
    );

    const payload = mockExecWorkerFilter.mock.calls[0][0];

    expect(payload.data).toBeUndefined();
    expect(Object.keys(payload.columns)).toEqual(['qty']);
    expect(payload.columns.qty).toHaveLength(5000);

    scope.stop();
  });

  it('单列内置排序走列式 Worker，不在主线程过滤', async () => {
    const { api, execFilter, workerFallback, scope } = setup({
      columns: [{ prop: 'qty', sortable: true }],
    });

    api.commitSortChange({
      column: { prop: 'qty', sortable: true },
      prop: 'qty',
      order: 'descending',
    });
    await drain();

    expect(execFilter).not.toHaveBeenCalled();
    expect(workerFallback).not.toHaveBeenCalled();
    expect(mockExecWorkerFilter).toHaveBeenCalledWith(
      expect.objectContaining({
        length: 5000,
        sorts: [
          {
            prop: 'qty',
            order: 'descending',
            importance: 0,
            sortBy: undefined,
          },
        ],
      }),
    );
    expect(mockExecWorkerFilter.mock.calls[0][0].columns.id).toBeUndefined();

    scope.stop();
  });

  it('单列 sortMethod 留在主线程并通知 workerFallback', async () => {
    const { api, execFilter, workerFallback, scope } = setup({
      columns: [{ prop: 'qty', sortable: true, sortMethod: () => 0 }],
    });

    api.singleSortState.value = { prop: 'qty', order: 'ascending' };
    await drain();

    expect(mockExecWorkerFilter).not.toHaveBeenCalled();
    expect(execFilter).toHaveBeenCalledTimes(1);
    expect(workerFallback).toHaveBeenCalledWith(
      expect.objectContaining({
        reasons: expect.arrayContaining([
          '函数式或数组排序配置（compare/sortMethod/sortBy）',
        ]),
      }),
    );

    scope.stop();
  });
});
