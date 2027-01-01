import { reactive } from 'vue';
import { useSort } from '../../src/hooks/use-sort';
import { WORKER_THRESHOLD } from '../../src/constants/worker';
import { drainWorker } from './helpers/async';
import { createHookScope } from './helpers/hook-scope';
import { mockWorkerStats, installMockWorker } from './helpers/mock-worker';

beforeAll(() => {
  installMockWorker();
});

describe('Worker stale response concurrency', () => {
  it('accepts a later pipeline completion after an earlier overlapping run', async () => {
    const rows = Array.from({ length: WORKER_THRESHOLD }, (_, i) => ({
      id: i,
      qty: i % 10,
    }));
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
        controlledFilterMap: new Map(),
        getColumnByField: () => undefined,
      });
      api.multiSortState.value = [
        { prop: 'id', order: 'descending', importance: 1 },
      ];
    });

    const createdBefore = mockWorkerStats.created;
    api.runFilterSortPipeline(false);
    api.runFilterSortPipeline(false);
    await drainWorker();

    expect(mockWorkerStats.created).toBeGreaterThan(createdBefore);
    expect(api.filteredData.value).toHaveLength(WORKER_THRESHOLD);
    expect(api.filteredData.value[0]).toBe(
      dataSource.data[WORKER_THRESHOLD - 1],
    );
    expect(api.filteredData.value[WORKER_THRESHOLD - 1]).toBe(
      dataSource.data[0],
    );

    scope.stop();
  });
});
