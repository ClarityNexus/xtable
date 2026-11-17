import { createFilterWorkerPool } from '../../src/hooks/create-filter-worker-pool';
import { useFilterWorker } from '../../src/hooks/use-filter-worker';

let created = [];

class MockWorker {
  constructor(url, opts) {
    this.url = url;
    this.opts = opts;
    this.terminated = false;
    this.messages = [];
    this.onmessage = null;
    this.onerror = null;
    created.push(this);
  }

  postMessage(msg) {
    this.messages.push(msg);
  }

  terminate() {
    this.terminated = true;
  }

  respond(id, result) {
    this.onmessage?.({ data: { id, result } });
  }

  fail(message) {
    this.onerror?.({ message });
  }
}

const execParams = {
  length: 0,
  columns: {},
  controlledEntries: [],
  sorts: [],
  filterModeMap: {},
};

function makePool(overrides) {
  return createFilterWorkerPool({ WorkerImpl: MockWorker, ...overrides });
}

describe('createFilterWorkerPool 生命周期与竞态（⑧ refCount 修复）', () => {
  it('rejects unavailable execution without scheduling a timeout', async () => {
    const pool = makePool();
    await expect(pool.exec(execParams)).rejects.toThrow('Worker not available');
    expect(created).toHaveLength(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('routes out-of-order responses and ignores duplicate and unknown replies', async () => {
    const pool = makePool();
    pool.acquire();
    const first = pool.exec(execParams);
    const second = pool.exec(execParams);
    const [a, b] = created[0].messages;
    expect(a).toEqual({ id: expect.any(Number), ...execParams });
    expect(a.id).not.toBe(b.id);
    created[0].respond(999, ['unknown']);
    created[0].respond(b.id, [2]);
    created[0].respond(b.id, ['duplicate']);
    created[0].respond(a.id, [1]);
    await expect(first).resolves.toEqual([1]);
    await expect(second).resolves.toEqual([2]);
    expect(vi.getTimerCount()).toBe(0);
    pool.release();
    await Promise.resolve();
  });

  it('aborts only the released owner while keeping other owners and the worker usable', async () => {
    const pool = makePool();
    const first = useFilterWorker(pool);
    const second = useFilterWorker(pool);
    const a = first.execWorkerFilter(execParams);
    const b = second.execWorkerFilter(execParams);
    first.releaseWorker();
    first.releaseWorker();
    await expect(a).rejects.toThrow('Worker owner released');
    expect(created[0].terminated).toBe(false);
    created[0].respond(created[0].messages[0].id, ['stale']);
    created[0].respond(created[0].messages[1].id, [2]);
    await expect(b).resolves.toEqual([2]);
    second.releaseWorker();
    await Promise.resolve();
    expect(created[0].terminated).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('clears failed postMessage and error replies without poisoning later requests', async () => {
    const pool = makePool();
    const worker = pool.acquire();
    const post = vi.spyOn(worker, 'postMessage').mockImplementationOnce(() => {
      throw new Error('clone failed');
    });
    await expect(pool.exec(execParams)).rejects.toThrow('clone failed');
    expect(vi.getTimerCount()).toBe(0);
    const bad = pool.exec(execParams);
    worker.onmessage({
      data: { id: worker.messages[0].id, error: 'query failed' },
    });
    await expect(bad).rejects.toThrow('query failed');
    const good = pool.exec(execParams);
    worker.respond(worker.messages[1].id, [1]);
    await expect(good).resolves.toEqual([1]);
    expect(vi.getTimerCount()).toBe(0);
    post.mockRestore();
    pool.release();
    await Promise.resolve();
  });

  it('rebuilds after a crash without increasing leases and ignores old worker events', async () => {
    const pool = makePool();
    const { execWorkerFilter, releaseWorker } = useFilterWorker(pool);
    const first = execWorkerFilter(execParams);
    const old = created[0];
    old.fail('crashed');
    await expect(first).rejects.toThrow('crashed');
    const second = execWorkerFilter(execParams);
    const worker = created[1];
    old.fail('late crash');
    old.respond(worker.messages[0].id, ['wrong']);
    worker.respond(worker.messages[0].id, [2]);
    await expect(second).resolves.toEqual([2]);
    releaseWorker();
    await Promise.resolve();
    expect(worker.terminated).toBe(true);
  });
  beforeEach(() => {
    created = [];
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('refCount 归零且仍有在途请求时：立即 reject 并 terminate（不挂起到超时、不泄漏）', async () => {
    const pool = makePool({ requestTimeoutMs: 30000 });

    pool.acquire();
    const pending = pool.exec(execParams);

    // 组件卸载：refCount 1 → 0，调度延迟 terminate
    pool.release();

    // 仅推进 0ms（延迟 terminate 触发点），远早于 30000ms 超时
    vi.advanceTimersByTime(0);

    await expect(pending).rejects.toThrow(/released/i);
    expect(created[0].terminated).toBe(true);
  });

  it('同帧内先 release 再 acquire（卸载即重挂）：放弃 terminate，复用同一 Worker', () => {
    const pool = makePool();

    pool.acquire();
    pool.release();
    // 延迟 terminate 尚未触发，新实例立即 acquire
    const reused = pool.acquire();

    vi.advanceTimersByTime(0);

    expect(reused).toBe(created[0]);
    expect(created[0].terminated).toBe(false);
    expect(created).toHaveLength(1);
  });

  it('正常回包：resolve 结果并从在途表清除', async () => {
    const pool = makePool();

    pool.acquire();
    const pending = pool.exec(execParams);

    const { id } = created[0].messages[0];

    created[0].respond(id, [{ x: 1 }]);

    await expect(pending).resolves.toEqual([{ x: 1 }]);
  });

  it('单请求超时：到达 requestTimeoutMs 后 reject', async () => {
    const pool = makePool({ requestTimeoutMs: 1000 });

    pool.acquire();
    const pending = pool.exec(execParams);

    vi.advanceTimersByTime(1000);

    await expect(pending).rejects.toThrow(/timeout/i);
  });

  it('Worker onerror：reject 在途请求、terminate 并置空实例以允许重建', async () => {
    const pool = makePool();

    pool.acquire();
    const pending = pool.exec(execParams);

    created[0].fail('boom');

    await expect(pending).rejects.toThrow(/Worker error: boom/);
    expect(created[0].terminated).toBe(true);

    // 实例已置空，再次 acquire 应重建新 Worker
    pool.acquire();
    expect(created).toHaveLength(2);
  });

  it('环境不支持 Worker（WorkerImpl 为 null）：acquire 返回 null', () => {
    const pool = createFilterWorkerPool({ WorkerImpl: null });

    expect(pool.acquire()).toBeNull();
  });

  it('默认全局构造器使用模块 Worker，保留显式 URL 注入', async () => {
    vi.stubGlobal('Worker', MockWorker);

    try {
      const pool = createFilterWorkerPool();

      const worker = pool.acquire();

      expect(worker.url.pathname).toContain('/workers/filter-sort.worker.js');
      expect(worker.opts).toEqual({ type: 'module' });
      pool.release();
      await Promise.resolve();

      const workerUrl = vi.fn(() => new URL('https://example.test/custom.js'));

      const injected = createFilterWorkerPool({ workerUrl });

      expect(injected.acquire().url.href).toBe(
        'https://example.test/custom.js',
      );
      expect(workerUrl).toHaveBeenCalledTimes(1);
      injected.release();
      await Promise.resolve();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('多次 acquire 共享同一实例并累加引用计数，需等量 release 才 terminate', async () => {
    const pool = makePool();

    pool.acquire();
    pool.acquire();
    expect(created).toHaveLength(1);

    pool.release(); // refCount 2 → 1
    vi.advanceTimersByTime(0);
    expect(created[0].terminated).toBe(false);

    pool.release(); // refCount 1 → 0，terminate 排进微任务
    await Promise.resolve();
    expect(created[0].terminated).toBe(true);
  });
});

describe('useFilterWorker 惰性化（4.6：首次 offload 才创建 Worker）', () => {
  beforeEach(() => {
    created = [];
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('setup 仅探测不创建；首次 exec 才 acquire 创建 Worker', async () => {
    const pool = makePool();

    const { execWorkerFilter, releaseWorker } = useFilterWorker(pool);

    // setup 完成但未创建任何 Worker
    expect(created).toHaveLength(0);

    const pending = execWorkerFilter(execParams);

    // 首次 offload 触发创建
    expect(created).toHaveLength(1);

    const { id } = created[0].messages[0];

    created[0].respond(id, [{ x: 1 }]);

    await expect(pending).resolves.toEqual([{ x: 1 }]);

    releaseWorker();
    await Promise.resolve();
    expect(created[0].terminated).toBe(true);
  });

  it('多次 exec 只创建一次（acquire 幂等）', async () => {
    const pool = makePool();

    const { execWorkerFilter } = useFilterWorker(pool);

    const p1 = execWorkerFilter(execParams);

    const p2 = execWorkerFilter(execParams);

    expect(created).toHaveLength(1);

    created[0].respond(created[0].messages[0].id, []);
    created[0].respond(created[0].messages[1].id, []);

    await expect(p1).resolves.toEqual([]);
    await expect(p2).resolves.toEqual([]);
  });

  it('从未 exec（小数据量）：release 不 terminate，全程零 Worker 成本', () => {
    const pool = makePool();

    const { releaseWorker } = useFilterWorker(pool);

    expect(created).toHaveLength(0);

    releaseWorker(); // 未 acquire，无操作
    vi.advanceTimersByTime(0);

    expect(created).toHaveLength(0); // 始终未创建 Worker
  });

  it('环境不支持（isAvailable false）：execWorkerFilter 为 null', () => {
    const pool = createFilterWorkerPool({ WorkerImpl: null });

    const { execWorkerFilter } = useFilterWorker(pool);

    expect(execWorkerFilter).toBeNull();
  });

  it('isAvailable 为纯探测：支持时 true 且不创建实例', () => {
    const pool = makePool();

    expect(pool.isAvailable()).toBe(true);
    expect(created).toHaveLength(0);

    expect(createFilterWorkerPool({ WorkerImpl: null }).isAvailable()).toBe(
      false,
    );
  });
});
