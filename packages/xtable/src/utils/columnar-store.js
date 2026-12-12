import { defaultCompare } from './sort';
import { getNestedValue } from './row';

/**
 * 将指定字段投影为列数组，非对象行直接作为每列值；字段支持点分嵌套路径
 * @param {Array<*>} data - 原始行数据，允许开放业务行或原始值
 * @param {Array<string>} fields - 所需字段
 * @returns {Record<string, Array<*>>} 字段到列值数组的映射，列值保留业务字段的任意值
 */
export function projectColumns(data, fields) {
  const columns = {};

  const width = fields.length;

  const height = data.length;

  for (let f = 0; f < width; f += 1) {
    columns[fields[f]] = new Array(height);
  }

  for (let i = 0; i < height; i += 1) {
    const row = data[i];

    const source = row != null && typeof row === 'object' ? row : null;

    for (let f = 0; f < width; f += 1) {
      const field = fields[f];

      columns[field][i] = source ? getNestedValue(source, field) : row;
    }
  }

  return columns;
}

/**
 * 按列式数据检查行是否满足全部字段的文本筛选条件
 * @param {number} index - 原始行索引
 * @param {Record<string, Array<*>>} columns - 字段到列值数组的映射，值由业务字段决定
 * @param {Array<[string, Array<*>]>} entries - 字段与筛选值列表的二元组
 * @param {Record<string, 'and'|'or'>} filterModeMap - 字段到 and 或 or 模式的映射
 * @returns {boolean} 是否满足全部字段条件
 */
function rowMatches(index, columns, entries, filterModeMap) {
  for (let e = 0; e < entries.length; e += 1) {
    const [field, values] = entries[e];

    const cell = columns?.[field]?.[index];

    const mode = filterModeMap?.[field] ?? 'or';

    /**
     * 判断当前单元格文本是否包含筛选值
     * @param {*} value - 筛选值
     * @returns {boolean} 是否匹配
     */
    const hit = (value) => String(cell).indexOf(String(value)) !== -1;

    const ok = mode === 'and' ? values.every(hit) : values.some(hit);

    if (!ok) return false;
  }

  return true;
}

/**
 * 按排序优先级原地稳定排序行索引，不复制完整行数据
 * @param {Array<number>} indices - 待排序的原始行索引
 * @param {Record<string, Array<*>>} columns - 字段到列值数组的映射，值由业务字段决定
 * @param {Array<{
 *   prop: string,
 *   order: string|null,
 *   importance?: number,
 *   sortBy?: string
 * }>} sorts - 可序列化的排序配置
 * @returns {Array<number>} 原地排序后的索引数组
 */
function sortIndices(indices, columns, sorts) {
  const order = (sorts || [])
    .filter((item) => item?.prop && item?.order)
    .sort((a, b) => (a.importance ?? 0) - (b.importance ?? 0));

  for (let s = 0; s < order.length; s += 1) {
    const { prop, order: direction, sortBy } = order[s];

    const field = typeof sortBy === 'string' && sortBy ? sortBy : prop;

    const column = columns?.[field];

    indices.sort((left, right) =>
      defaultCompare(column?.[left], column?.[right], direction),
    );
  }

  return indices;
}

/**
 * 对列式数据执行文本筛选与多字段排序，仅返回原始行索引
 * @param {{
 *   length: number,
 *   columns: Record<string, Array<*>>,
 *   controlledEntries: Array<[string, Array<*>]>,
 *   sorts: Array<{
 *     prop: string,
 *     order: string|null,
 *     importance?: number,
 *     sortBy?: string
 *   }>,
 *   filterModeMap: Record<string, 'and'|'or'>
 * }} options - 列式查询参数，列值及筛选值由业务数据源决定
 * @param {number} options.length - 原始行数
 * @param {Record<string, Array<*>>} options.columns - 字段到列值数组的映射，值由业务字段决定
 * @param {Array<[string, Array<*>]>} options.controlledEntries - 受控字段筛选条件
 * @param {Array<{
 *   prop: string,
 *   order: string|null,
 *   importance?: number,
 *   sortBy?: string
 * }>} options.sorts - 可序列化排序配置
 * @param {Record<string, 'and'|'or'>} options.filterModeMap - 字段筛选模式映射
 * @returns {Array<number>} 筛选并排序后的原始行索引
 */
export function filterSortIndices({
  length,
  columns,
  controlledEntries,
  sorts,
  filterModeMap,
}) {
  const entries = controlledEntries || [];

  const indices = [];

  for (let i = 0; i < length; i += 1) {
    if (rowMatches(i, columns, entries, filterModeMap)) indices.push(i);
  }

  return sortIndices(indices, columns, sorts);
}
