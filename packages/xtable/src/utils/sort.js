import { ORDER_DESCEND } from '../constants/order';
import { getNestedValue } from './row';

/**
 * 比较字符串或普通值并应用排序方向，空值在升降序下均排在末尾
 * @param {*} a - 左侧值
 * @param {*} b - 右侧值
 * @param {'ascending'|'descending'} order - 排序方向
 * @returns {number} 比较结果，负数表示左侧在前
 */
export function defaultCompare(a, b, order) {
  if (a == null && b == null) return 0;

  if (a == null) return 1;

  if (b == null) return -1;

  let result;

  if (typeof a === 'string' && typeof b === 'string') {
    result = a.localeCompare(b);
  } else if (a > b) {
    result = 1;
  } else if (a < b) {
    result = -1;
  } else {
    result = 0;
  }

  return order === ORDER_DESCEND ? -result : result;
}

/**
 * 按 sortBy / prop 读取比较键列表（点分路径、函数、多字段数组）
 * @param {{
 *   row: *,
 *   prop?: string,
 *   sortBy?: string|Array<string|((row: *, index?: number, array?: Array<*>) => *)>|((row: *, index?: number, array?: Array<*>) => *),
 *   index?: number,
 *   array?: Array<*>
 * }} options - 行、字段、sortBy 与排序上下文
 * @returns {Array<*>} 依次比较的键列表
 */
export function getSortKeys({ row, prop, sortBy, index, array } = {}) {
  if (typeof sortBy === 'function') {
    return [sortBy(row, index, array)];
  }

  if (Array.isArray(sortBy) && sortBy.length > 0) {
    return sortBy.map((by) => {
      if (typeof by === 'function') return by(row, index, array);

      if (typeof by === 'string' && by) {
        return row == null ? row : getNestedValue(row, by);
      }

      return row != null && typeof row === 'object' && prop
        ? getNestedValue(row, prop)
        : row;
    });
  }

  if (typeof sortBy === 'string' && sortBy) {
    return [row == null ? row : getNestedValue(row, sortBy)];
  }

  if (row != null && typeof row === 'object' && prop) {
    return [getNestedValue(row, prop)];
  }

  return [row];
}

/**
 * 依次比较两组排序键
 * @param {Array<*>} aKeys - 左侧键
 * @param {Array<*>} bKeys - 右侧键
 * @param {'ascending'|'descending'} order - 排序方向
 * @returns {number} 比较结果
 */
function compareKeyLists(aKeys, bKeys, order) {
  const len = Math.max(aKeys.length, bKeys.length);

  for (let i = 0; i < len; i += 1) {
    const result = defaultCompare(aKeys[i], bKeys[i], order);

    if (result !== 0) return result;
  }

  return 0;
}

/**
 * 调用列 sortMethod：(aRow,bRow) 并由框架应用方向；
 * 旧 VT 三参 (aVal,bVal,order) 仍按提取值比较且自行处理方向
 * @param {{
 *   sortMethod: ((a: object, b: object) => number)|((aVal: *, bVal: *, order: 'ascending'|'descending') => number),
 *   order: 'ascending'|'descending',
 *   aRow: *,
 *   bRow: *,
 *   aVal: *,
 *   bVal: *
 * }} options - 比较函数、方向与左右行/提取值
 * @returns {number} 比较结果
 */
export function invokeSortMethod({
  sortMethod,
  order,
  aRow,
  bRow,
  aVal,
  bVal,
}) {
  if (sortMethod.length >= 3) {
    return sortMethod(aVal, bVal, order);
  }

  const result = sortMethod(aRow, bRow);

  return order === ORDER_DESCEND ? -result : result;
}

/**
 * 复制数组并按字段排序，支持自定义比较器与排序取值配置
 * @param {Array<*>} rows - 原数据数组，保留业务行或普通值
 * @param {string} prop - 排序字段
 * @param {'ascending'|'descending'|null|undefined} order - 排序方向，空值表示不排序
 * @param {{
 *   compare?: ((a: unknown, b: unknown, order: 'ascending'|'descending') => number)|null,
 *   sortMethod?: ((a: object, b: object) => number)|((aVal: *, bVal: *, order: 'ascending'|'descending') => number),
 *   sortBy?: string|Array<string|((row: *, index?: number, array?: Array<*>) => *)>|((row: *, index?: number, array?: Array<*>) => *)
 * }|null} [opts] - 自定义比较器及 sortBy 选项
 * @returns {Array<*>} 排序后的新数组，无有效排序时仍返回副本并保留原元素
 */
export function sortByField(rows, prop, order, opts) {
  if (!order) return [...rows];

  const { compare, sortMethod, sortBy } = opts ?? {};

  if (!prop && !sortBy && !sortMethod && !compare) return [...rows];

  const indexed = rows.map((value, index) => ({ value, index }));

  indexed.sort((left, right) => {
    const a = left.value;

    const b = right.value;

    if (typeof sortMethod === 'function') {
      const aVal = getSortKeys({
        row: a,
        prop,
        sortBy,
        index: left.index,
        array: rows,
      })[0];

      const bVal = getSortKeys({
        row: b,
        prop,
        sortBy,
        index: right.index,
        array: rows,
      })[0];

      return invokeSortMethod({
        sortMethod,
        order,
        aRow: a,
        bRow: b,
        aVal,
        bVal,
      });
    }

    if (typeof compare === 'function') {
      const aVal = getSortKeys({
        row: a,
        prop,
        sortBy,
        index: left.index,
        array: rows,
      })[0];

      const bVal = getSortKeys({
        row: b,
        prop,
        sortBy,
        index: right.index,
        array: rows,
      })[0];

      return compare(aVal, bVal, order);
    }

    const aKeys = getSortKeys({
      row: a,
      prop,
      sortBy,
      index: left.index,
      array: rows,
    });

    const bKeys = getSortKeys({
      row: b,
      prop,
      sortBy,
      index: right.index,
      array: rows,
    });

    const result = compareKeyLists(aKeys, bKeys, order);

    if (result !== 0) return result;

    // 稳定排序：键相等时保持原相对顺序
    return left.index - right.index;
  });

  return indexed.map((item) => item.value);
}

/**
 * 按 importance 从低到高依次稳定排序，使后执行字段具有更高优先级
 * @param {Array<*>} rows - 原数据数组，保留业务行或普通值
 * @param {Array<{
 *   prop: string,
 *   order: 'ascending'|'descending',
 *   importance: number,
 *   compare?: ((a: unknown, b: unknown, order: 'ascending'|'descending') => number)|null,
 *   sortMethod?: ((a: object, b: object) => number)|((aVal: *, bVal: *, order: 'ascending'|'descending') => number),
 *   sortBy?: string|Array<string|((row: *, index?: number, array?: Array<*>) => *)>|((row: *, index?: number, array?: Array<*>) => *)
 * }>|null|undefined} sortState - 多列排序状态，空值或空数组仅复制原数据
 * @returns {Array<*>} 多列排序后的新数组，保留原元素
 */
export function sortByMultipleFields(rows, sortState) {
  if (!sortState || sortState.length === 0) return [...rows];

  const sorted = [...sortState].sort((a, b) => a.importance - b.importance);

  return sorted.reduce(
    (result, { prop, order, compare, sortMethod, sortBy }) =>
      sortByField(result, prop, order, { compare, sortMethod, sortBy }),
    [...rows],
  );
}
