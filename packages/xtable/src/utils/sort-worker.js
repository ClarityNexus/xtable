import { WORKER_THRESHOLD } from '../constants/worker';
import { sortByField } from './sort';

/**
 * 开发环境下提示大数据查询无法转移到 Worker 的原因，避免重复提示
 * @param {boolean} warned - 是否已提示
 * @param {Array<string>} reasons - 降级原因
 * @returns {boolean} 本次是否输出提示
 */
export function warnWorkerBlocked(warned, reasons) {
  if (warned || !import.meta.env?.DEV || reasons.length === 0) return false;

  console.warn(
    `[clarity-xtable] 数据量已达 Worker 阈值（${WORKER_THRESHOLD} 行），但存在${reasons.join(
      '与',
    )}（无法序列化传入 Worker），过滤/排序降级为主线程执行，可能影响大数据性能。`,
  );

  return true;
}

/**
 * 解析列排序器并应用单列排序，不支持排序的列保持原数据
 * @param {Array} rows - 待排序数据
 * @param {object} options - 单列排序上下文
 * @param {object} options.column - 列配置
 * @param {string} options.prop - 排序字段
 * @param {string} options.order - 排序方向
 * @returns {Array} 排序结果，列不支持排序时返回原数组
 */
export function applySingleSort(rows, { column, prop, order }) {
  const { sortable, sortMethod, sortBy, sorter, sortOrder } = column ?? {};

  if (!sortable && !sortMethod && !sortBy && !sorter && sortOrder === undefined)
    return rows;

  let compare;

  if (sorter === 'default') {
    compare = null;
  } else if (typeof sorter === 'function') {
    compare = sorter;
  } else if (
    sorter !== null &&
    typeof sorter === 'object' &&
    typeof sorter.compare === 'function'
  ) {
    compare = sorter.compare;
  }

  return sortByField(rows, prop, order, { compare, sortMethod, sortBy });
}

/**
 * 检查受控筛选列是否具有不可序列化的筛选函数
 * @param {Map<string, Array<*>>} controlledFilterMap - 受控筛选条件，值由业务选项决定
 * @param {(field: string) => (object|undefined)} getColumnByField - 字段对应列查询函数
 * @returns {boolean} 是否存在函数式筛选
 */
export function hasFunctionControlledFilter(
  controlledFilterMap,
  getColumnByField,
) {
  if (!controlledFilterMap) return false;

  return Array.from(controlledFilterMap.keys()).some((field) => {
    const col = getColumnByField?.(field);

    return (
      typeof col?.filter === 'function' ||
      typeof col?.filterMethod === 'function'
    );
  });
}

/**
 * 检查多列排序是否包含比较器或函数式排序取值
 * @param {Array<{
 *   prop: string,
 *   order: string,
 *   importance: number,
 *   compare: ((a: object, b: object) => number)|null,
 *   sortMethod: ((a: object, b: object) => number)|undefined,
 *   sortBy: string|Array<string>|((row: object) => *)|undefined
 * }>} multiSortState - 多列排序状态
 * @returns {boolean} 是否存在不可序列化的函数
 */
export function hasFunctionMultiSort(multiSortState) {
  return multiSortState.some(
    (s) =>
      typeof s.compare === 'function' ||
      typeof s.sortMethod === 'function' ||
      typeof s.sortBy === 'function' ||
      Array.isArray(s.sortBy),
  );
}

/**
 * 检查单列排序配置是否包含不可序列化的函数或数组 sortBy
 * @param {object} column - 列配置
 * @returns {boolean} 是否包含函数式 / 多键排序能力
 */
export function hasFunctionSingleSort(column) {
  if (!column) return false;

  if (
    typeof column.sortMethod === 'function' ||
    typeof column.sortBy === 'function' ||
    Array.isArray(column.sortBy)
  )
    return true;

  if (typeof column.sorter === 'function') return true;

  return (
    column.sorter !== null &&
    typeof column.sorter === 'object' &&
    typeof column.sorter.compare === 'function'
  );
}

/**
 * 收集受控筛选字段显式配置的筛选组合模式
 * @param {Map<string, Array<*>>} controlledFilterMap - 受控筛选条件，值由业务选项决定
 * @param {(field: string) => (object|undefined)} getColumnByField - 字段对应列查询函数
 * @returns {Record<string, 'and'|'or'>} 字段到筛选模式的映射
 */
export function resolveWorkerFilterModeMap(
  controlledFilterMap,
  getColumnByField,
) {
  const map = {};

  controlledFilterMap.forEach((_values, field) => {
    const mode = getColumnByField?.(field)?.filterMode;

    if (mode) map[field] = mode;
  });

  return map;
}

/**
 * 查找字段对应的列配置并执行单列排序
 * @param {Array} rows - 待排序数据
 * @param {string} prop - 排序字段
 * @param {string} order - 排序方向
 * @param {Array<object>} columns - 列配置
 * @returns {Array} 单列排序结果
 */
export function sortByProp(rows, prop, order, columns) {
  const column = columns?.find(({ prop: columnProp }) => columnProp === prop);

  return applySingleSort(rows, { column, prop, order });
}

/**
 * 将多列或单列排序转换为可序列化配置，仅保留字符串排序字段
 * @param {Array<{
 *   prop: string,
 *   order: string,
 *   importance: number,
 *   compare: ((a: object, b: object) => number)|null,
 *   sortMethod: ((a: object, b: object) => number)|undefined,
 *   sortBy: string|Array<string>|((row: object) => *)|undefined
 * }>} multiSortState - 多列排序状态
 * @param {{
 *   prop: string,
 *   order: string|null
 * }} singleSort - 单列排序状态
 * @param {(field: string) => (object|undefined)} getColumnByField - 字段对应列查询函数
 * @returns {Array<{
 *   prop: string,
 *   order: string|null,
 *   importance: number,
 *   sortBy: string|undefined
 * }>} Worker 排序配置
 */
export function resolveWorkerSorts(
  multiSortState,
  singleSort,
  getColumnByField,
) {
  if (multiSortState?.length) {
    return multiSortState.map(({ prop, order, importance, sortBy }) => ({
      prop,
      order,
      importance,
      sortBy: typeof sortBy === 'string' ? sortBy : undefined,
    }));
  }

  if (!singleSort?.prop || !singleSort.order) return [];

  const column = getColumnByField?.(singleSort.prop);

  if (!column) return [];

  return [
    {
      prop: singleSort.prop,
      order: singleSort.order,
      importance: 0,
      sortBy: typeof column.sortBy === 'string' ? column.sortBy : undefined,
    },
  ];
}

/**
 * 判断数据量、环境及函数式配置是否允许将查询转移到 Worker
 * @param {object} options - 数据量、Worker 能力、函数式配置标记与阈值
 * @param {number} options.dataLength - 数据行数
 * @param {boolean} options.hasWorker - 是否具有 Worker 能力
 * @param {boolean} options.hasFnFilter - 是否存在全局函数式筛选
 * @param {boolean} options.hasFnControlledFilter - 是否存在受控函数式筛选
 * @param {boolean} options.hasFnMultiSort - 是否存在多列函数式排序
 * @param {boolean} options.hasFnSingleSort - 是否存在单列函数式排序
 * @param {number} options.threshold - Worker 查询行数阈值
 * @returns {boolean} 是否满足 Worker 执行条件
 */
export function canOffloadToWorker({
  dataLength,
  hasWorker,
  hasFnFilter,
  hasFnControlledFilter,
  hasFnMultiSort,
  hasFnSingleSort = false,
  threshold = WORKER_THRESHOLD,
}) {
  return (
    dataLength >= threshold &&
    hasWorker &&
    !hasFnFilter &&
    !hasFnControlledFilter &&
    !hasFnMultiSort &&
    !hasFnSingleSort
  );
}

/**
 * 收集不支持 Worker 或存在函数式筛选排序配置的中文降级原因
 * @param {object} options - Worker 能力与函数式配置标记
 * @param {boolean} options.hasWorker - 是否具有 Worker 能力
 * @param {boolean} options.hasFnFilter - 是否存在全局函数式筛选
 * @param {boolean} options.hasFnControlledFilter - 是否存在受控函数式筛选
 * @param {boolean} options.hasFnMultiSort - 是否存在多列函数式排序
 * @param {boolean} options.hasFnSingleSort - 是否存在单列函数式排序
 * @returns {Array<string>} 查询降级原因
 */
export function collectDowngradeReasons({
  hasWorker,
  hasFnFilter,
  hasFnControlledFilter,
  hasFnMultiSort,
  hasFnSingleSort = false,
}) {
  const reasons = [];

  if (!hasWorker) reasons.push('当前环境不支持 Worker');

  if (hasFnFilter) reasons.push('函数式 filter');

  if (hasFnControlledFilter) reasons.push('受控列函数式 filter/filterMethod');

  if (hasFnMultiSort || hasFnSingleSort)
    reasons.push('函数式或数组排序配置（compare/sortMethod/sortBy）');

  return reasons;
}
