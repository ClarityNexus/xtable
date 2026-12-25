import { reactive, toRaw } from 'vue';
import { useSort } from '../../src/hooks/use-sort';
import { WORKER_THRESHOLD } from '../../src/constants/worker';
import { resolveKeyRowMap } from '../../src/utils/tree';
import { toRowKeyString } from '../../src/utils/row';
import { drainWorker } from './helpers/async';
import { createHookScope } from './helpers/hook-scope';
import { mockWorkerStats, installMockWorker } from './helpers/mock-worker';
import { makeRows } from './helpers/mount-table';

beforeAll(() => {
  // 必须在首次 useSort（→ useFilterWorker → 默认池懒创建）之前注入
  installMockWorker();
});

// ─── 单元级：Worker 阈值与行引用统一 ─────────────────────────────────────────

describe('Worker 阈值与行引用统一（索引回包协议）', () => {
  function setupSort(
    rows,
    { controlledEntries = [], multiSort = null, columns = [] } = {},
  ) {
    const dataSource = reactive({ data: rows });

    const scope = createHookScope();

    let api;

    scope.run(() => {
      api = useSort({
        props: { remote: false },
        emit: vi.fn(),
        dataSource,
        execFilter: (data) => ({ result: data.slice() }),
        filterMap: new Map(),
        controlledFilterMap: new Map(controlledEntries),
        getColumnByField: (prop) =>
          columns.find((column) => column.prop === prop),
      });

      if (multiSort) api.multiSortState.value = multiSort;
    });

    return { api, dataSource, scope };
  }

  it(`阈值常量应为 5000（Worker offload 条件：行数 ≥ ${WORKER_THRESHOLD}）`, () => {
    expect(WORKER_THRESHOLD).toBe(5000);
  });

  it('2000 行（< 阈值）走主线程：filteredData 行与 dataSource.data 行同引用', async () => {
    const rows = makeRows(2000);

    const { api, dataSource, scope } = setupSort(rows);

    const createdBefore = mockWorkerStats.created;

    api.runFilterSortPipeline(false);
    await drainWorker();

    expect(mockWorkerStats.created).toBe(createdBefore); // 未创建 Worker
    expect(api.filteredData.value).toHaveLength(2000);
    expect(api.filteredData.value[0]).toBe(dataSource.data[0]);
    expect(api.filteredData.value[1999]).toBe(dataSource.data[1999]);

    scope.stop();
  });

  it('5000 行无查询条件仍走主线程，不创建或发送 Worker 查询并保留原行引用', async () => {
    const rows = makeRows(5000);

    const { api, dataSource, scope } = setupSort(rows);

    const createdBefore = mockWorkerStats.created;
    const payloadBefore = mockWorkerStats.lastPayload;

    expect(api.runFilterSortPipeline(false)).toBeUndefined();
    await drainWorker();

    expect(mockWorkerStats.created).toBe(createdBefore);
    expect(mockWorkerStats.lastPayload).toBe(payloadBefore);
    expect(api.filteredData.value).toHaveLength(5000);
    // 索引协议：回包为索引，映射回的就是原始行对象本身，引用统一
    expect(api.filteredData.value[0]).toBe(dataSource.data[0]);
    expect(api.filteredData.value[4999]).toBe(dataSource.data[4999]);

    scope.stop();
  });

  it('Worker 路径过滤 + 排序：索引按排序后顺序映射回原始行引用', async () => {
    const rows = Array.from({ length: 5000 }, (_, i) => ({
      id: i,
      qty: i % 10,
    }));

    const { api, dataSource, scope } = setupSort(rows, {
      controlledEntries: [['qty', [1]]],
      multiSort: [{ prop: 'id', order: 'descending', importance: 1 }],
    });

    const payloadBefore = mockWorkerStats.lastPayload;
    api.runFilterSortPipeline(false);
    await drainWorker();

    expect(mockWorkerStats.lastPayload).not.toBe(payloadBefore);
    expect(mockWorkerStats.lastPayload.length).toBe(WORKER_THRESHOLD);
    expect(mockWorkerStats.lastPayload.controlledEntries).toEqual([
      ['qty', [1]],
    ]);
    expect(mockWorkerStats.lastPayload.sorts).toEqual([
      { prop: 'id', order: 'descending', importance: 1 },
    ]);
    // 字符串包含匹配：String(qty) 含 '1' → qty === 1 → i % 10 === 1，共 500 行
    // id 降序 → 首行 i=4991、末行 i=1；映射回的必须是原始行引用
    expect(api.filteredData.value).toHaveLength(500);
    expect(api.filteredData.value[0]).toBe(dataSource.data[4991]);
    expect(api.filteredData.value[499]).toBe(dataSource.data[1]);

    scope.stop();
  });

  it('5000 行时 rowKeyMap 解析行与渲染行为同一对象（引用统一）', async () => {
    const rows = makeRows(5000);

    const { api, dataSource, scope } = setupSort(rows);

    api.runFilterSortPipeline(false);
    await drainWorker();

    // main.jsx rowKeyMap 的构建方式：基于 dataSource.data（原始行）
    const rowKeyMap = resolveKeyRowMap(dataSource.data, 'children', 'id');

    const key = toRowKeyString(dataSource.data[0], 'id');

    const resolved = rowKeyMap.get(key);

    // 事件委托解析到的行与渲染层读取的行是同一对象（引用统一）
    const rendered = api.filteredData.value[0];

    expect(rendered).toBe(resolved);

    scope.stop();
  });

  it('5000 行单列排序只传排序列，并按索引映射回原行', async () => {
    const rows = Array.from({ length: 5000 }, (_, i) => ({
      id: i,
      qty: i,
      blob: 'unused',
    }));

    const { api, dataSource, scope } = setupSort(rows, {
      columns: [{ prop: 'qty', sortable: true }],
    });

    api.commitSortChange({
      column: { prop: 'qty', sortable: true },
      prop: 'qty',
      order: 'descending',
    });
    await drainWorker();

    expect(mockWorkerStats.lastPayload.data).toBeUndefined();
    expect(Object.keys(mockWorkerStats.lastPayload.columns)).toEqual(['qty']);
    expect(api.filteredData.value[0]).toBe(dataSource.data[4999]);
    expect(api.filteredData.value[0].blob).toBe('unused');
    expect(api.filteredData.value[4999]).toBe(dataSource.data[0]);

    scope.stop();
  });
});
