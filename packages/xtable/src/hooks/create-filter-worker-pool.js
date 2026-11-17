import { toRaw } from 'vue';

/** Worker 请求标识递增后回绕的上限 */
const MESSAGE_ID_MAX = 2 ** 31 - 1;

/** Worker 请求默认超时时间，单位为毫秒 */
const WORKER_REQUEST_TIMEOUT_MS = 30000;

let defaultPool = null;

/**
 * 创建引用计数式筛选排序 Worker 池，管理请求超时、取消与崩溃重建
 * @param {object} [options] - Worker 创建选项，默认空对象
 * @param {(typeof Worker)|null} [options.WorkerImpl] - Worker 构造函数，环境不支持时为 null
 * @param {() => string|URL} [options.workerUrl] - Worker 地址生成函数
 * @param {number} [options.requestTimeoutMs] - 单次请求超时时间，默认 30000 毫秒
 * @returns {{
 *   acquire: (owner?: object) => void,
 *   release: (owner?: object) => void,
 *   exec: (payload: object, owner?: object) => Promise<object>,
 *   isAvailable: () => boolean,
 *   abortInFlight: (owner?: object) => void
 * }} Worker 租约与请求执行接口
 */
export function createFilterWorkerPool({
  WorkerImpl = typeof Worker !== 'undefined' ? Worker : null,
  workerUrl,
  requestTimeoutMs = WORKER_REQUEST_TIMEOUT_MS,
} = {}) {
  let workerInstance = null;

  let refCount = 0;

  const pendingCallbacks = new Map();

  let messageIdCounter = 0;

  // --- 方法 ---
  /**
   * 拒绝指定所有者或全部在途请求，并清理超时定时器
   * @param {string} errorMessage - 拒绝原因
   * @param {object|undefined} owner - 可选的请求所有者，仅比较对象身份，不读取字段
   */
  function rejectAllPending(errorMessage, owner) {
    pendingCallbacks.forEach((callback, id) => {
      if (owner && callback.owner !== owner) return;

      const { reject, timer } = callback;

      if (timer) clearTimeout(timer);

      pendingCallbacks.delete(id);

      reject(new Error(errorMessage));
    });
  }

  /**
   * 获取共享 Worker 租约，首次使用时创建实例及响应处理器
   * @returns {Worker|null} Worker 实例，创建失败或环境不支持时返回 null
   */
  function acquire() {
    if (workerInstance) {
      refCount += 1;

      return workerInstance;
    }

    if (!WorkerImpl) return null;

    try {
      // 默认构造必须保持字面量 Worker/URL，供 Vite 打包内部依赖
      if (
        workerUrl === undefined &&
        typeof Worker !== 'undefined' &&
        WorkerImpl === Worker
      ) {
        workerInstance = new Worker(
          new URL('../workers/filter-sort.worker.js', import.meta.url),
          { type: 'module' },
        );
      } else {
        const url = workerUrl
          ? workerUrl()
          : new URL('../workers/filter-sort.worker.js', import.meta.url);

        workerInstance = new WorkerImpl(url, { type: 'module' });
      }

      refCount += 1;

      const session = workerInstance;

      workerInstance.onmessage = ({ data: msg }) => {
        if (session !== workerInstance) return;

        const { id, result, error } = msg;

        const callback = pendingCallbacks.get(id);

        if (!callback) return;

        if (callback.timer) clearTimeout(callback.timer);

        pendingCallbacks.delete(id);

        if (error) {
          const err =
            error && typeof error === 'object'
              ? Object.assign(new Error(error.message || 'Worker error'), {
                  name: error.name || 'Error',
                  stack: error.stack,
                })
              : new Error(String(error));

          callback.reject(err);
        } else {
          callback.resolve(result);
        }
      };

      workerInstance.onerror = (event) => {
        if (session !== workerInstance) return;

        // Worker 异常：拒绝所有 pending 请求，然后销毁实例以允许重建
        rejectAllPending(`Worker error: ${event.message}`);
        workerInstance?.terminate();
        workerInstance = null;
      };
    } catch {
      workerInstance?.terminate();
      workerInstance = null;

      // 环境不支持 Worker（如 SSR、老旧浏览器）
      return null;
    }

    return workerInstance;
  }

  /**
   * 释放一个租约，引用数归零后在微任务中拒绝请求并销毁 Worker
   */
  function release() {
    if (refCount <= 0) return;

    refCount -= 1;

    if (refCount === 0) {
      queueMicrotask(() => {
        // 延迟期间被新实例拉升，放弃 terminate
        if (refCount > 0) return;

        // refCount 归零即无任何组件持有 Worker，残留的在途请求均属已卸载
        // 组件的孤儿请求——立即 reject（避免挂起到 requestTimeoutMs 才失败）并
        // terminate（避免 Worker 线程泄漏）
        rejectAllPending('Worker released (refCount reached 0)');
        workerInstance?.terminate();
        workerInstance = null;
      });
    }
  }

  /**
   * 发送去除 Vue 代理的列式筛选排序请求，并按标识匹配异步响应
   * @param {{
   *   length: number,
   *   columns: Record<string, Array<*>>,
   *   controlledEntries: Array<[string, Array<*>]>,
   *   sorts: Array<{
   *     prop: string,
   *     order: string|null,
   *     importance: number,
   *     sortBy: string|undefined
   *   }>,
   *   filterModeMap: Record<string, 'and'|'or'>
   * }} payload - 列数据、筛选条件、排序条件及数据长度，字段值由业务决定
   * @param {object} owner - 请求所有者，用于隔离取消范围，仅比较对象身份
   * @returns {Promise<Array<number>>} Worker 计算的原始行索引；不可用、超时或传输失败时拒绝
   */
  function exec(payload, owner) {
    return new Promise((resolve, reject) => {
      // 崩溃后保留已有租约，由下次请求重建会话，不重复增加 owner 引用
      if (!workerInstance && refCount > 0) {
        const owners = refCount;

        acquire();

        refCount = owners;
      }

      if (!workerInstance) {
        reject(new Error('Worker not available'));

        return;
      }

      const worker = workerInstance;

      // 溢出防护：超过安全整数范围时重置（避免 id 精度丢失）
      messageIdCounter =
        messageIdCounter >= MESSAGE_ID_MAX ? 1 : messageIdCounter + 1;

      const id = messageIdCounter;

      // 超时守卫：防止 Worker 长时间无响应导致 Promise 悬挂，持续占用闭包中的响应式引用
      const timer = setTimeout(() => {
        if (pendingCallbacks.has(id)) {
          pendingCallbacks.delete(id);
          reject(new Error(`Worker request timeout (id=${id})`));
        }
      }, requestTimeoutMs);

      pendingCallbacks.set(id, { resolve, reject, timer, owner });

      try {
        const raw = toRaw(payload) ?? {};

        const entries = toRaw(raw.controlledEntries) ?? [];

        worker.postMessage({
          id,
          length: raw.length,
          columns: toRaw(raw.columns),
          controlledEntries: entries.map(([key, vals]) => [key, toRaw(vals)]),
          sorts: toRaw(raw.sorts),
          filterModeMap: toRaw(raw.filterModeMap),
        });
      } catch (error) {
        clearTimeout(timer);
        pendingCallbacks.delete(id);
        reject(error);
      }
    });
  }

  /**
   * 探测是否配置了 Worker 构造能力，不实际创建实例
   * @returns {boolean} 是否存在 Worker 构造函数
   */
  function isAvailable() {
    return Boolean(WorkerImpl);
  }

  /**
   * 取消指定所有者或全部在途请求，不释放 Worker 租约
   * @param {string} reason - 取消原因，未提供时使用后台切换提示
   * @param {object|undefined} owner - 可选的请求所有者，仅比较对象身份，不读取字段
   */
  function abortInFlight(reason, owner) {
    rejectAllPending(reason ?? 'Worker requests aborted (app hidden)', owner);
  }

  return { acquire, release, exec, isAvailable, abortInFlight };
}

/**
 * 懒初始化并返回跨表格共享的默认 Worker 池
 * @returns {{
 *   acquire: (owner?: object) => void,
 *   release: (owner?: object) => void,
 *   exec: (payload: object, owner?: object) => Promise<object>,
 *   isAvailable: () => boolean,
 *   abortInFlight: (owner?: object) => void
 * }} 默认筛选排序 Worker 池
 */
export function getDefaultFilterWorkerPool() {
  if (!defaultPool) defaultPool = createFilterWorkerPool();

  return defaultPool;
}
