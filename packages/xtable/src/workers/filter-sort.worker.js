import { filterSortIndices } from '../utils/columnar-store';

/**
 * 执行列式筛选排序请求，并按请求标识回传行索引或错误消息
 * @param {MessageEvent<{
 *   id: number,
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
 * }>} event - 包含查询参数及请求标识的消息事件，字段值由业务数据决定
 */
self.onmessage = function onWorkerMessage({ data: msg }) {
  const { id, length, columns, controlledEntries, sorts, filterModeMap } = msg;

  try {
    const result = filterSortIndices({
      length,
      columns,
      controlledEntries,
      sorts,
      filterModeMap,
    });

    self.postMessage({ id, result });
  } catch (err) {
    self.postMessage({
      id,
      error: {
        message: err?.message ? String(err.message) : String(err),
        name: err?.name ? String(err.name) : 'Error',
        stack: err?.stack ? String(err.stack) : undefined,
      },
    });
  }
};
