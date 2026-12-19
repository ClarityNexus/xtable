import { COLUMN_INDEX } from '@claritynexus/shared';

/**
 * 将内部零基列索引转换为 ARIA 一基列索引
 * @param {object} col - 列配置
 * @returns {number|undefined} 有效的一基列索引
 */
export function ariaColIndex(col) {
  const index = col?.[COLUMN_INDEX];

  if (typeof index !== 'number' || index < 0) return undefined;

  return index + 1;
}

/**
 * 将排序方向规范化为 ARIA 排序状态
 * @param {string} order - 排序方向
 * @returns {string} 升序、降序或 none
 */
export function ariaSortValue(order) {
  if (order === 'ascending' || order === 'descending') return order;

  return 'none';
}

/**
 * 生成网格根节点的角色、尺寸、选择与只读属性
 * @param {{
 *   label: string,
 *   rowCount: number,
 *   columnCount: number,
 *   multiselectable: boolean,
 *   readOnly: boolean,
 *   tree: boolean
 * }} options - 网格语义配置
 * @param {string} options.label - 可访问名称
 * @param {number} options.rowCount - 总行数
 * @param {number} options.columnCount - 总列数
 * @param {boolean} options.multiselectable - 是否允许多选
 * @param {boolean} options.readOnly - 是否只读
 * @param {boolean} options.tree - 是否使用树网格角色
 * @returns {{
 *   role: 'grid'|'treegrid',
 *   'aria-label': string,
 *   'aria-rowcount': number,
 *   'aria-colcount': number,
 *   'aria-multiselectable': 'true'|undefined,
 *   'aria-readonly': 'true'|undefined
 * }} 网格根节点 ARIA 属性
 */
export function gridRootAttrs({
  label,
  rowCount,
  columnCount,
  multiselectable,
  readOnly,
  tree,
}) {
  return {
    role: tree ? 'treegrid' : 'grid',
    'aria-label': label,
    'aria-rowcount': rowCount,
    'aria-colcount': columnCount,
    'aria-multiselectable': multiselectable ? 'true' : undefined,
    'aria-readonly': readOnly ? 'true' : undefined,
  };
}

/**
 * 将内部布局表格标记为展示用途，避免重复暴露表格语义
 * @returns {{role: 'presentation'}} 展示角色属性
 */
export function gridTableAttrs() {
  return { role: 'presentation' };
}

/**
 * 生成网格行组角色属性
 * @returns {{role: 'rowgroup'}} 行组角色属性
 */
export function gridRowGroupAttrs() {
  return { role: 'rowgroup' };
}

/**
 * 将虚拟占位元素排除在可访问网格结构之外
 * @returns {{
 *   role: 'presentation',
 *   'aria-hidden': 'true'
 * }} 展示角色与隐藏属性
 */
export function gridSpacerAttrs() {
  return { role: 'presentation', 'aria-hidden': 'true' };
}

/**
 * 获取标识在展开集合中的一基顺序，缺失标识返回集合长度加一
 * @param {Array<string|number>|Set<string|number>} keys - 有序展开标识集合
 * @param {*} key - 目标标识
 * @returns {number} 展开顺序编号
 */
export function expandedOrdinal(keys, key) {
  let ordinal = 0;

  if (!keys) return 1;

  for (const item of keys) {
    ordinal += 1;

    if (item === key) return ordinal;
  }

  return ordinal + 1;
}

/**
 * 收集当前页已展开行的零基下标，供稀疏二分查询
 * @param {Array<object>} rows - 当前页展示行
 * @param {Set<string|number>|null|undefined} expandedKeys - 已展开行标识
 * @param {(row: object) => string|number} getKey - 行标识读取
 * @returns {Array<number>} 升序展开下标
 */
export function collectExpandedIndices(rows, expandedKeys, getKey) {
  const indices = [];

  if (!rows?.length || !expandedKeys?.size) return indices;

  for (let i = 0; i < rows.length; i += 1) {
    if (expandedKeys.has(getKey(rows[i]))) indices.push(i);
  }

  return indices;
}

/**
 * 统计升序展开下标中严格小于 dataIndex 的个数
 * @param {Array<number>} indices - 升序展开下标
 * @param {number} dataIndex - 当前行零基索引
 * @returns {number} 之前已展开行数
 */
export function countExpandedBeforeIndices(indices, dataIndex) {
  if (!indices?.length || dataIndex <= 0) return 0;

  let lo = 0;

  let hi = indices.length;

  while (lo < hi) {
    const mid = (lo + hi) >> 1;

    if (indices[mid] < dataIndex) lo = mid + 1;
    else hi = mid;
  }

  return lo;
}

/**
 * 一次扫表构建「下标 i 之前已展开行数」前缀表，供 O(1) 查 aria 偏移
 * prefix[i] === countExpandedBefore(..., i, ...)
 * @param {Array<object>} rows - 当前页展示行
 * @param {Set<string|number>|null|undefined} expandedKeys - 已展开行标识
 * @param {(row: object) => string|number} getKey - 行标识读取
 * @returns {Array<number>} 长度 rows.length+1 的前缀表
 */
export function buildExpandedBeforePrefix(rows, expandedKeys, getKey) {
  const n = rows?.length || 0;

  const prefix = new Array(n + 1);

  prefix[0] = 0;

  if (!n || !expandedKeys?.size) {
    for (let i = 1; i <= n; i += 1) prefix[i] = 0;

    return prefix;
  }

  const indices = collectExpandedIndices(rows, expandedKeys, getKey);

  let cursor = 0;

  for (let i = 0; i < n; i += 1) {
    prefix[i] = cursor;

    if (cursor < indices.length && indices[cursor] === i) cursor += 1;
  }

  prefix[n] = cursor;

  return prefix;
}

/**
 * 统计展示列表中 dataIndex 之前已展开的行数（频繁查询请用稀疏下标）
 * @param {Array<object>} rows - 当前页展示行
 * @param {Set<string|number>|null|undefined} expandedKeys - 已展开行标识
 * @param {number} dataIndex - 当前行零基索引
 * @param {(row: object) => string|number} getKey - 行标识读取
 * @returns {number} 之前已展开行数
 */
export function countExpandedBefore(rows, expandedKeys, dataIndex, getKey) {
  if (!expandedKeys?.size || !rows?.length || dataIndex <= 0) return 0;

  return countExpandedBeforeIndices(
    collectExpandedIndices(rows, expandedKeys, getKey),
    Math.min(Math.max(dataIndex, 0), rows.length),
  );
}

/**
 * 生成行的一基位置、选择、当前行、展开及树层级属性
 * @param {{
 *   rowIndex: number,
 *   selected?: boolean,
 *   current?: boolean,
 *   expanded?: boolean,
 *   level?: number
 * }} options - 行语义状态
 * @param {number} options.rowIndex - 一基行索引
 * @param {boolean} options.selected - 可选的选择状态
 * @param {boolean} options.current - 是否为当前行
 * @param {boolean} options.expanded - 可选的展开状态
 * @param {number} options.level - 树层级，仅正数时输出
 * @returns {{
 *   role: 'row',
 *   'aria-rowindex': number,
 *   'aria-selected': string|undefined,
 *   'aria-current': 'true'|undefined,
 *   'aria-expanded': string|undefined,
 *   'aria-level': number|undefined
 * }} 网格行 ARIA 属性
 */
export function gridRowAttrs({ rowIndex, selected, current, expanded, level }) {
  return {
    role: 'row',
    'aria-rowindex': rowIndex,
    'aria-selected':
      typeof selected === 'boolean' ? String(selected) : undefined,
    'aria-current': current ? 'true' : undefined,
    'aria-expanded':
      typeof expanded === 'boolean' ? String(expanded) : undefined,
    'aria-level': level > 0 ? level : undefined,
  };
}

/**
 * 生成列标题角色、列位置、合并跨度与排序状态属性
 * @param {object} col - 列配置
 * @param {{
 *   colSpan?: number,
 *   rowSpan?: number,
 *   sort?: string
 * }} [options] - 表头语义配置，默认空对象
 * @param {number} [options.colSpan] - 合并列数
 * @param {number} [options.rowSpan] - 合并行数
 * @param {string} [options.sort] - ARIA 排序状态
 * @returns {{
 *   role: 'columnheader',
 *   'aria-colindex': number|undefined,
 *   'aria-colspan': number|undefined,
 *   'aria-rowspan': number|undefined,
 *   'aria-sort': string|undefined
 * }} 列标题 ARIA 属性
 */
export function gridColumnHeaderAttrs(col, { colSpan, rowSpan, sort } = {}) {
  return {
    role: 'columnheader',
    'aria-colindex': ariaColIndex(col),
    'aria-colspan': colSpan > 1 ? colSpan : undefined,
    'aria-rowspan': rowSpan > 1 ? rowSpan : undefined,
    'aria-sort': sort,
  };
}

/**
 * 生成普通或行标题单元格的位置、合并跨度与选择语义
 * @param {{
 *   columnIndex: number,
 *   colSpan?: number,
 *   rowSpan?: number,
 *   selected?: boolean,
 *   rowHeader?: boolean
 * }} options - 单元格语义配置
 * @param {number} options.columnIndex - 一基列索引
 * @param {number} options.colSpan - 合并列数
 * @param {number} options.rowSpan - 合并行数
 * @param {boolean} options.selected - 是否选中
 * @param {boolean} options.rowHeader - 是否使用行标题角色
 * @returns {{
 *   role: 'rowheader'|'gridcell',
 *   'aria-colindex': number,
 *   'aria-colspan': number|undefined,
 *   'aria-rowspan': number|undefined,
 *   'aria-selected': 'true'|undefined
 * }} 单元格 ARIA 属性
 */
export function gridCellAttrs({
  columnIndex,
  colSpan,
  rowSpan,
  selected,
  rowHeader,
}) {
  return {
    role: rowHeader ? 'rowheader' : 'gridcell',
    'aria-colindex': columnIndex,
    'aria-colspan': colSpan > 1 ? colSpan : undefined,
    'aria-rowspan': rowSpan > 1 ? rowSpan : undefined,
    'aria-selected': selected ? 'true' : undefined,
  };
}
