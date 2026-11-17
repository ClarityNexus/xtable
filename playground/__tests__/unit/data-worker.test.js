import { effectScope, ref, nextTick } from 'vue';
import { generateRows } from '../../src/utils/data-generator';
import { createDataTask } from '../../src/hooks/state/create-data-task';
import { useTableData } from '../../src/hooks/state/use-table-data';

class MockWorker {
  static instances = [];

  constructor() {
    this.requests = [];
    this.terminate = vi.fn();
    MockWorker.instances.push(this);
  }

  postMessage(request) {
    this.requests.push(request);
  }

  reply() {
    const { options, start, length } = this.requests.at(-1);
    this.onmessage({ data: { rows: generateRows(options, start, length) } });
  }
}

describe('playground data generation', () => {
  beforeEach(() => {
    MockWorker.instances = [];
    vi.stubGlobal('Worker', MockWorker);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('generates small data without a Worker and only includes requested extra fields', async () => {
    const task = createDataTask({ count: 50, extraFieldCount: 2 });
    const rows = await task.promise;
    expect(MockWorker.instances).toHaveLength(0);
    expect(rows).toHaveLength(50);
    expect(rows[0]._ext_1).toEqual(expect.any(Number));
    expect(rows[0]).not.toHaveProperty('_ext_2');
    expect(rows[0].inventoryTotal).toBe(
      rows[0].warehouseN + rows[0].warehouseS + rows[0].warehouseE,
    );
    expect(rows[0].qtyDiff).toBe(rows[0].salesQty - rows[0].planQty);
  });

  it('preserves deterministic pivot data and tree IDs across batch boundaries', () => {
    expect([
      ...generateRows({ mode: 'pivot' }, 0, 53),
      ...generateRows({ mode: 'pivot' }, 53, 43),
    ]).toEqual(generateRows({ mode: 'pivot' }, 0, 96));
    const tree = generateRows({ mode: 'tree' }, 2, 2);
    expect(tree.map((row) => row.id)).toEqual([9, 13]);
    expect(tree[0].children.map((row) => row.id)).toEqual([
      'child-10',
      'child-11',
      'child-12',
    ]);
    expect(generateRows({ mode: 'lazy' }, 2, 1)[0]).toMatchObject({
      id: 3,
      hasChildren: true,
      children: [],
    });
  });

  it('rejects a small task when the progress callback fails', async () => {
    const task = createDataTask({ count: 50 }, () => {
      throw new Error('progress failed');
    });
    await expect(task.promise).rejects.toThrow('progress failed');
    expect(MockWorker.instances).toHaveLength(0);
  });

  it('requests one batch at a time and terminates after completion', async () => {
    const progress = vi.fn();
    const task = createDataTask({ mode: 'pivot', count: 10001 }, progress);
    const worker = MockWorker.instances[0];
    expect(worker.requests).toHaveLength(1);
    worker.reply();
    expect(worker.requests).toHaveLength(2);
    worker.reply();
    worker.reply();
    const rows = await task.promise;
    expect(rows).toHaveLength(10001);
    expect(rows[10000].id).toBe(10001);
    expect(progress.mock.calls).toEqual([
      [5000, 10001],
      [10000, 10001],
      [10001, 10001],
    ]);
    expect(worker.terminate).toHaveBeenCalledOnce();
  });

  it('counts tree children when choosing the Worker threshold', async () => {
    const task = createDataTask({ mode: 'tree', count: 1250 });
    const worker = MockWorker.instances[0];
    worker.reply();
    expect(await task.promise).toHaveLength(1250);
    expect(worker.terminate).toHaveBeenCalledOnce();
  });

  it('rejects cancellation and ignores late replies', async () => {
    const progress = vi.fn();
    const task = createDataTask({ count: 10000 }, progress);
    const rejection = expect(task.promise).rejects.toMatchObject({
      name: 'AbortError',
    });
    task.cancel();
    MockWorker.instances[0].reply();
    await rejection;
    expect(progress).not.toHaveBeenCalled();
    expect(MockWorker.instances[0].terminate).toHaveBeenCalledOnce();
  });

  it('falls back in batches without regenerating completed data', async () => {
    vi.useFakeTimers();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const progress = vi.fn();
    const task = createDataTask({ mode: 'pivot', count: 10001 }, progress);
    const worker = MockWorker.instances[0];
    worker.reply();
    worker.onerror({ preventDefault: vi.fn(), message: 'load failed' });
    await vi.runAllTimersAsync();
    expect(await task.promise).toEqual(
      generateRows({ mode: 'pivot' }, 0, 10001),
    );
    expect(progress.mock.calls).toEqual([
      [5000, 10001],
      [10000, 10001],
      [10001, 10001],
    ]);
    expect(worker.terminate).toHaveBeenCalledOnce();
  });

  it('passes compact generation for high row×field weight', async () => {
    const task = createDataTask({ count: 10001, extraFieldCount: 20 });
    const worker = MockWorker.instances[0];
    while (!worker.terminate.mock.calls.length) worker.reply();
    const rows = await task.promise;
    expect(rows).toHaveLength(10001);
    expect(worker.requests[0].options.compact).toBe(true);
    expect(rows[0]).not.toHaveProperty('supplierPhone');
    expect(rows[0]).toHaveProperty('name');
    expect(rows[0].name).toContain('超长名称');
    expect(rows[0]).toHaveProperty('_ext_19');
  });

  it('cancels fallback timers when Worker is unavailable', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('Worker', undefined);
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const task = createDataTask({ count: 5000 });
    const rejection = expect(task.promise).rejects.toMatchObject({
      name: 'AbortError',
    });
    task.cancel();
    await rejection;
    expect(vi.getTimerCount()).toBe(0);
  });

  it.each(['error', 'invalid', 'progress'])(
    'cleans up a failed %s response',
    async (failure) => {
      const task = createDataTask({ count: 5000 }, () => {
        if (failure === 'progress') throw new Error('progress failed');
      });
      const rejection = expect(task.promise).rejects.toThrow();
      const worker = MockWorker.instances[0];
      if (failure === 'progress') worker.reply();
      else
        worker.onmessage({
          data:
            failure === 'error' ? { error: 'generation failed' } : { rows: [] },
        });
      await rejection;
      expect(worker.terminate).toHaveBeenCalledOnce();
    },
  );

  it('does not let obsolete results overwrite a new selection and releases workers on scope stop', async () => {
    const scope = effectScope();
    const state = scope.run(() => useTableData(ref(false)));
    await nextTick();
    expect(state.tableData.value).toHaveLength(50);
    state.dataSize.value = '10000';
    await nextTick();
    const oldWorker = MockWorker.instances[0];
    expect(state.generatingData.value).toBe(true);
    state.dataSize.value = '50';
    await nextTick();
    oldWorker.reply();
    expect(state.tableData.value).toHaveLength(50);
    expect(state.generatingData.value).toBe(false);
    state.dataSize.value = '10000';
    await nextTick();
    scope.stop();
    expect(MockWorker.instances[1].terminate).toHaveBeenCalledOnce();
  });
});
