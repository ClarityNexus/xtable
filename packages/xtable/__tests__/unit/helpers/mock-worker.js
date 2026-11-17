import { filterSortIndices } from '../../../src/utils/columnar-store';

export const structuredCloneLike = (value) => JSON.parse(JSON.stringify(value));

export const mockWorkerStats = { created: 0, lastPayload: null };

export class MockWorker {
  constructor() {
    mockWorkerStats.created += 1;

    this.onmessage = null;

    this.onerror = null;
  }

  postMessage(msg) {
    mockWorkerStats.lastPayload = msg;

    const cloned = structuredCloneLike(msg);

    // 微任务回包：测试侧用 drainWorker（flush 微任务）等待，避免固定 sleep
    queueMicrotask(() => {
      const { id, length, columns, controlledEntries, sorts, filterModeMap } =
        cloned;

      try {
        const result = filterSortIndices({
          length,
          columns,
          controlledEntries,
          sorts,
          filterModeMap,
        });

        this.onmessage?.({ data: { id, result } });
      } catch (err) {
        this.onmessage?.({ data: { id, error: err.message } });
      }
    });
  }

  terminate() {}

  addEventListener() {}

  removeEventListener() {}
}

export const installMockWorker = () => {
  globalThis.Worker = MockWorker;
};
