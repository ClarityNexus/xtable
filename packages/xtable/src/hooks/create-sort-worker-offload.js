import { toRaw } from 'vue';
import { projectColumns } from '../utils/columnar-store';
import { toFilterChangePayload } from '../utils/filter';
import { sortByMultipleFields } from '../utils/sort';
import {
  resolveWorkerFilterModeMap,
  resolveWorkerSorts,
} from '../utils/sort-worker';

// --- 方法 ---
/**
 * 清空响应式多列排序状态
 * @param {import('vue').Ref<Array<{
 *   prop: string,
 *   order: string,
 *   importance: number,
 *   compare: ((a: object, b: object) => number)|null,
 *   sortMethod: ((a: object, b: object) => number)|undefined,
 *   sortBy: string|Array<string>|((row: object) => *)|undefined
 * }>>} multiSortState - 多列排序引用
 */
function clearMultiSort(multiSortState) {
  multiSortState.value = [];
}

/**
 * 去除行代理并仅投影筛选和排序需要的字段，减少 Worker 传输量
 * @param {Array} data - 原始行数据
 * @param {Array<[string, Array<*>]>} controlledEntries - 字段筛选二元组
 * @param {Array<{
 *   prop: string,
 *   order: string|null,
 *   importance: number,
 *   sortBy: string|undefined
 * }>} sorts - Worker 排序配置
 * @returns {{
 *   length: number,
 *   columns: Record<string, Array<*>>
 * }} 行数与字段列数组映射，列值保留业务字段的任意值
 */
function buildColumnarPayload(data, controlledEntries, sorts) {
  const fields = [];

  const seen = new Set();

  /**
   * 按首次出现顺序收集非空且未重复的字段
   * @param {string} field - 所需字段
   */
  const add = (field) => {
    if (!field || seen.has(field)) return;

    seen.add(field);
    fields.push(field);
  };

  for (let i = 0; i < controlledEntries.length; i += 1) {
    add(controlledEntries[i][0]);
  }

  for (let i = 0; i < sorts.length; i += 1) {
    const sort = sorts[i];

    add(
      typeof sort.sortBy === 'string' && sort.sortBy ? sort.sortBy : sort.prop,
    );
  }

  const rows = new Array(data.length);

  for (let i = 0; i < data.length; i += 1) {
    rows[i] = toRaw(data[i]);
  }

  return {
    length: data.length,
    columns: projectColumns(rows, fields),
  };
}

/**
 * 执行 Worker 查询并校验返回索引，失败时回退主线程且忽略过期结果
 * @param {object} options - Worker 执行、筛选排序状态、事件与版本查询依赖
 * @param {(payload: object) => Promise<object>} options.execWorkerFilter - Worker 请求执行函数
 * @param {Array<object>} options.data - 原始行数据
 * @param {Map<string, Array<*>>} options.controlledFilterMap - 受控筛选条件
 * @param {import('vue').Ref<Array<object>>} options.multiSortState - 多列排序状态
 * @param {{
 *   prop: string,
 *   order: string|null
 * }} options.singleSort - 单列排序状态
 * @param {(field: string) => (object|undefined)} options.getColumnByField - 列配置查询函数
 * @param {import('vue').Ref<Array<object>>} options.filteredData - 查询结果引用
 * @param {(event: string, ...args: Array<*>) => void} options.emit - 事件派发函数
 * @param {boolean} options.emitEvent - 是否派发筛选变更事件
 * @param {(data: Array<object>, emitEvent: boolean) => { result: Array<object> }} options.execFilter - 主线程筛选回退函数
 * @param {(rows: Array<object>) => Array<object>} options.applySingleSortResult - 主线程单列排序函数
 * @param {() => number} options.getFilterGeneration - 当前查询版本读取函数
 * @returns {Promise<void>} 查询与结果提交完成的任务
 */
async function runWorkerFilterOffload({
  execWorkerFilter,
  data,
  controlledFilterMap,
  multiSortState,
  singleSort,
  getColumnByField,
  filteredData,
  emit,
  emitEvent,
  execFilter,
  applySingleSortResult,
  getFilterGeneration,
}) {
  const currentGeneration = getFilterGeneration();

  const controlledEntries = Array.from(controlledFilterMap.entries());

  const sorts = resolveWorkerSorts(
    multiSortState.value,
    singleSort,
    getColumnByField,
  );

  try {
    const columnar = buildColumnarPayload(data, controlledEntries, sorts);

    const indices = await execWorkerFilter({
      length: columnar.length,
      columns: columnar.columns,
      controlledEntries,
      sorts,
      filterModeMap: resolveWorkerFilterModeMap(
        controlledFilterMap,
        getColumnByField,
      ),
    });

    if (currentGeneration !== getFilterGeneration()) return;

    if (
      !Array.isArray(indices) ||
      indices.some(
        (index) =>
          !Number.isInteger(index) || index < 0 || index >= data.length,
      )
    ) {
      throw new Error('Invalid Worker row indices');
    }

    const result = indices.map((i) => data[i]);

    filteredData.value = result;

    if (emitEvent) {
      emit('filter-change', toFilterChangePayload(controlledFilterMap, result));
    }
  } catch {
    if (currentGeneration !== getFilterGeneration()) return;

    const { result } = execFilter(data, emitEvent);

    filteredData.value =
      multiSortState.value.length > 0
        ? sortByMultipleFields(result, multiSortState.value)
        : applySingleSortResult(result);
  }
}

/**
 * 组装排序 Worker 卸载表面：清空多列排序与 Worker 筛选/排序卸载
 * @returns {{
 *   clearMultiSort: (multiSortState: import('vue').Ref<Array<object>>) => void,
 *   runWorkerFilterOffload: (options: object) => Promise<void>
 * }} Worker 卸载能力袋
 */
export function createSortWorkerOffload() {
  return {
    clearMultiSort,
    runWorkerFilterOffload,
  };
}
