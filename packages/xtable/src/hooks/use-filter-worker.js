import { onAppStateChange } from '@claritynexus/shared';
import { getDefaultFilterWorkerPool } from './create-filter-worker-pool';

/**
 * 为当前表格提供按需获取租约的 Worker 执行器及所有者隔离的释放能力
 * @param {{
 *   acquire: (owner?: object) => void,
 *   release: (owner?: object) => void,
 *   exec: (payload: object, owner?: object) => Promise<object>,
 *   isAvailable: () => boolean,
 *   abortInFlight: (owner?: object) => void
 * }} [pool] - 筛选排序 Worker 池，默认使用共享池
 * @returns {{
 *   execWorkerFilter: (payload: object) => Promise<object>,
 *   releaseWorker: () => void
 * }|{
 *   execWorkerFilter: null,
 *   releaseWorker?: undefined
 * }} 请求执行及释放接口，不支持 Worker 时执行器为 null
 */
export function useFilterWorker(pool = getDefaultFilterWorkerPool()) {
  // --- 状态 ---
  // 仅探测、不创建：环境不支持时 execWorkerFilter 为 null（调用方据此走主线程）
  if (!pool.isAvailable()) {
    return { execWorkerFilter: null };
  }

  let acquired = false;

  const owner = {};

  /**
   * 首次请求时获取租约，再以当前所有者身份执行筛选排序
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
   * }} params - 列式筛选排序请求参数，字段值由业务决定
   * @returns {Promise<Array<number>>} Worker 计算的原始行索引，获取租约失败时拒绝
   */
  function execWorkerFilter(params) {
    if (!acquired) {
      if (!pool.acquire()) {
        return Promise.reject(new Error('Worker not available'));
      }

      acquired = true;
    }

    return pool.exec(params, owner);
  }

  /**
   * 取消当前表格的在途请求并释放已获取的 Worker 租约
   */
  function releaseWorker() {
    if (!acquired) return;

    acquired = false;
    pool.abortInFlight('Worker owner released', owner);
    pool.release();
  }

  // 微前端切换到后台时，主动 abort 飞行中的 Worker 请求
  // setTimeout 守卫在后台场景被浏览器节流（最小间隔可达 1s+），afterhidden 提供准确时机
  onAppStateChange((state) => {
    if (state === 'afterhidden' && acquired) {
      pool.abortInFlight(undefined, owner);
    }
  });

  return { execWorkerFilter, releaseWorker };
}
