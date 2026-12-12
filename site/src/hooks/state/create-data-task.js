import { generateRows } from '../../utils/data-generator';

const WORKER_THRESHOLD = 5000;

/**
 * 估算批次大小：控制单次结构化克隆体积，避免主线程长时间卡住
 * @param {string} mode - 数据模式
 * @param {number} extraFieldCount - 扩展字段数
 * @param {number} count - 目标顶层行数
 * @returns {number} 批次行数
 */
function resolveBatchSize(mode, extraFieldCount, count) {
  const weight = (mode === 'tree' ? 4 : 1) * (1 + extraFieldCount / 20);

  const base = Math.max(50, Math.floor(5000 / weight));

  if (count >= 500000) return Math.min(base, 400);

  if (count >= 100000) return Math.min(base, 1000);

  return base;
}

/**
 * 校验生成规模参数
 * @param {number} count - 目标顶层行数
 * @param {number} extraFieldCount - 扩展字段数
 */
function assertDataTaskOptions(count, extraFieldCount) {
  if (!Number.isSafeInteger(count) || count < 0)
    throw new RangeError('数据数量必须为非负安全整数');

  if (!Number.isSafeInteger(extraFieldCount) || extraFieldCount < 0)
    throw new RangeError('扩展字段数量必须为非负安全整数');
}

/**
 * 估算生成工作量（树形按父节点展开）
 * @param {number} count - 目标顶层行数
 * @param {string} mode - 数据模式
 * @returns {number} 估算行数
 */
function estimatedWorkload(count, mode) {
  return count * (mode === 'tree' ? 4 : 1);
}

/**
 * 创建数据生成 Worker 并绑定消息回调
 * @param {{
 *   onmessage: (event: MessageEvent) => void,
 *   onerror: (event: ErrorEvent) => void,
 *   onmessageerror: () => void
 * }} handlers - Worker 事件处理
 * @returns {Worker} 已绑定回调的 Worker
 */
function createDataWorker({ onmessage, onerror, onmessageerror }) {
  const worker = new Worker(
    new URL('../../workers/data-generator.worker.js', import.meta.url),
    { type: 'module' },
  );

  worker.onmessage = onmessage;
  worker.onerror = onerror;
  worker.onmessageerror = onmessageerror;

  return worker;
}

/**
 * 构建分批生成运行时：合并批次、进度回调、Worker 降级与取消
 * @param {{
 *   count: number,
 *   batchSize: number,
 *   taskOptions: object,
 *   onProgress: (completed: number, total: number) => void
 * }} config - 批次与进度配置
 * @returns {{
 *   promise: Promise<object[]>,
 *   fail: (error: Error) => void,
 *   fallback: (error: Error) => void,
 *   requestBatch: () => void,
 *   resolveSync: (result: object[]) => void,
 *   attachWorker: () => void,
 *   cancel: () => void
 * }} 运行时控制面
 */
function createBatchRuntime({ count, batchSize, taskOptions, onProgress }) {
  let rows = Number.isSafeInteger(count) && count > 0 ? new Array(count) : [];

  let completed = 0;

  let worker = null;

  let timer = null;

  let settled = false;

  let resolveTask;

  let rejectTask;

  const promise = new Promise((resolve, reject) => {
    resolveTask = resolve;
    rejectTask = reject;
  });

  /** 释放任务使用的工作线程与定时器 */
  function cleanup() {
    worker?.terminate();
    worker = null;
    clearTimeout(timer);
    timer = null;
  }

  /**
   * 结束失败或被取消的任务并释放未提交的数据
   * @param {Error} error - 失败原因
   */
  function fail(error) {
    if (settled) return;

    settled = true;
    cleanup();
    rows = [];
    const detail =
      completed > 0 && completed < count
        ? `（已生成 ${completed.toLocaleString('zh-CN')} / ${count.toLocaleString('zh-CN')}）`
        : '';

    const wrapped =
      error?.name === 'AbortError'
        ? error
        : new Error(`${error?.message || String(error)}${detail}`);

    if (wrapped !== error && error?.name) wrapped.name = error.name;

    rejectTask(wrapped);
  }

  /**
   * 合并批次并更新进度，仅在全部完成后交付数组
   * @param {object[]} batch - 当前批次数据
   * @returns {boolean} 是否仍可继续请求后续批次
   */
  function acceptBatch(batch) {
    if (settled) return false;

    if (
      !Array.isArray(batch) ||
      batch.length !== Math.min(batchSize, count - completed)
    ) {
      fail(new Error('数据生成批次长度无效'));

      return false;
    }

    for (let i = 0; i < batch.length; i += 1) rows[completed + i] = batch[i];
    completed += batch.length;
    onProgress(completed, count);
    if (completed === count) {
      settled = true;
      cleanup();
      resolveTask(rows);
      rows = [];

      return false;
    }

    return true;
  }

  /**
   * 工作线程不可用时保留已生成批次，分批继续生成
   * @param {Error} error - 工作线程失败原因
   */
  function fallback(error) {
    if (settled) return;

    cleanup();
    console.warn('数据生成 Worker 不可用，已降级为主线程分批生成', error);
  }

  /** 请求下一批，主线程降级时在批次间让出事件循环 */
  function requestBatch() {
    if (settled) return;

    const length = Math.min(batchSize, count - completed);

    if (length <= 0) return;

    if (worker) {
      try {
        worker.postMessage({ options: taskOptions, start: completed, length });

        return;
      } catch (error) {
        fallback(error);
      }
    }

    timer = setTimeout(() => {
      try {
        if (acceptBatch(generateRows(taskOptions, completed, length)))
          requestBatch();
      } catch (error) {
        fail(error);
      }
    }, 0);
  }

  /**
   * 小数据量同步交付
   * @param {object[]} result - 完整结果
   */
  function resolveSync(result) {
    onProgress(count, count);
    settled = true;
    resolveTask(result);
  }

  /** 挂载 Worker 并开始首批请求 */
  function attachWorker() {
    worker = createDataWorker({
      onmessage: ({ data }) => {
        try {
          if (data.error) {
            fail(new Error(data.error));

            return;
          }

          if (acceptBatch(data.rows)) requestBatch();
        } catch (error) {
          fail(error);
        }
      },
      onerror: (event) => {
        event.preventDefault();
        fallback(new Error(event.message || 'Worker 加载失败'));
        requestBatch();
      },
      onmessageerror: () => {
        fallback(new Error('Worker 消息读取失败'));
        requestBatch();
      },
    });
    requestBatch();
  }

  return {
    promise,
    fail,
    fallback,
    requestBatch,
    resolveSync,
    attachWorker,
    cancel: () => fail(new DOMException('数据生成已取消', 'AbortError')),
  };
}

/**
 * 创建可取消的数据生成任务；大数据分批回传，失败时分批降级主线程
 * @param {{count: number, mode?: string, extraFieldCount?: number}} options - 生成规模与模式
 * @param {(completed: number, total: number) => void} [onProgress] - 已生成与目标顶层行数
 * @returns {{promise: Promise<object[]>, cancel: () => void}} 任务结果与资源清理入口
 */
export function createDataTask(options, onProgress = () => {}) {
  const { count, mode = 'flat', extraFieldCount = 0 } = options;

  const compact = count >= 100000 || count * (1 + extraFieldCount) >= 200000;

  const taskOptions = { ...options, compact };

  const runtime = createBatchRuntime({
    count,
    batchSize: resolveBatchSize(mode, extraFieldCount, count),
    taskOptions,
    onProgress,
  });

  try {
    assertDataTaskOptions(count, extraFieldCount);

    if (estimatedWorkload(count, mode) < WORKER_THRESHOLD)
      runtime.resolveSync(generateRows(taskOptions, 0, count));
    else runtime.attachWorker();
  } catch (error) {
    if (
      error instanceof RangeError ||
      estimatedWorkload(count, mode) < WORKER_THRESHOLD
    )
      runtime.fail(error);
    else {
      runtime.fallback(error);
      runtime.requestBatch();
    }
  }

  return { promise: runtime.promise, cancel: runtime.cancel };
}
