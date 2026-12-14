import {
  escapeCssAttr,
  formatNumber,
  getColumnKey,
  getPropValue,
  resolveColumnKey,
  resolveRowDataIndex,
  resolveSpanDataIndex,
} from '@claritynexus/shared';
import { getLabelsByOptions } from './get';
import { getNestedValue } from './row';
import { queryAllCached } from './dom-query-cache';

export { resolveColumnKey, resolveRowDataIndex, resolveSpanDataIndex };

/**
 * 判断聚焦单元格是否允许显示焦点样式
 * @param {boolean} focused - 单元格是否聚焦
 * @param {boolean} cellFocus - 是否允许显示单元格焦点
 * @returns {boolean} 是否显示焦点样式
 */
export function showCellFocus(focused, cellFocus) {
  return !!focused && cellFocus !== false;
}

/**
 * 合并插件装饰与自定义单元格样式和类名，覆盖式装饰直接返回
 * @param {object} options - 行列作用域、样式回调与插件装饰
 * @param {object} options.row - 当前行
 * @param {object} options.col - 当前列配置
 * @param {number} options.rowIndex - 行索引
 * @param {number} options.columnIndex - 列索引
 * @param {import('vue').CSSProperties|Function} options.cellStyle - 自定义样式或作用域回调
 * @param {string|((scope: { row: object, column: object, rowIndex: number, columnIndex: number }) => string)} options.cellClassName - 自定义类名或作用域回调
 * @param {{
 *   style?: import('vue').CSSProperties|null,
 *   className?: string,
 *   override?: boolean
 * }|null|undefined} options.decoration - 插件提供的样式、类名与覆盖标记，保留插件扩展字段
 * @returns {{
 *   style: import('vue').CSSProperties|null,
 *   className: string,
 *   override?: boolean
 * }} 单元格样式和类名，覆盖装饰另保留插件扩展字段
 */
export function resolveCellStyleAndClass({
  row,
  col,
  rowIndex,
  columnIndex,
  cellStyle,
  cellClassName,
  decoration,
}) {
  if (decoration?.override) return decoration;

  if (!cellStyle && !cellClassName && !decoration) {
    return { style: null, className: '' };
  }

  const scope = { row, column: col, rowIndex, columnIndex };

  const customStyle = getPropValue(cellStyle, scope) || null;

  const customClass = getPropValue(cellClassName, scope) || '';

  const style =
    customStyle || decoration?.style
      ? { ...(decoration?.style || {}), ...(customStyle || {}) }
      : null;

  const className = [customClass, decoration?.className]
    .filter(Boolean)
    .join(' ');

  return { style, className };
}

/**
 * 在行列作用域中求值表格与列级单元格属性，列级属性优先
 * @param {object} options - 行列位置以及表格与列级属性配置
 * @param {object} options.row - 当前行
 * @param {object} options.column - 当前列配置
 * @param {number} options.rowIndex - 行索引
 * @param {number} options.columnIndex - 列索引
 * @param {Record<string, *>|Function} options.tableCellProps - 表格级单元格属性或求值函数，字段和值遵循 DOM 透传契约
 * @param {Record<string, *>|Function} options.columnCellProps - 列级单元格属性或求值函数，字段和值遵循 DOM 透传契约
 * @returns {Record<string, *>} 合并后的单元格属性，保留用户透传的 DOM 属性和监听器
 */
export function resolveCellProps({
  row,
  column,
  rowIndex,
  columnIndex,
  tableCellProps,
  columnCellProps,
}) {
  const table = getPropValue(
    tableCellProps,
    row,
    column,
    rowIndex,
    columnIndex,
  );

  const col = getPropValue(columnCellProps, row, column, rowIndex, columnIndex);

  if (!table && !col) return {};

  return { ...table, ...col };
}

/**
 * 按列格式化函数、表格格式化函数、数值格式和选项标签的优先级生成显示值
 * @param {object} row - 当前行
 * @param {object} column - 当前列配置
 * @param {*} rawValue - 单元格原始值
 * @param {number|{
 *   index?: number,
 *   tableFormatter?: ((row: object, column: object, value: *, index?: number) => *)|null
 * }|undefined} indexOrOptions - 行索引，或包含索引和表格格式化函数的配置
 * @returns {*} 格式化结果或原始值
 */
export function resolveDisplayValue(row, column, rawValue, indexOrOptions) {
  const index =
    indexOrOptions != null && typeof indexOrOptions === 'object'
      ? indexOrOptions.index
      : indexOrOptions;

  const tableFormatter =
    indexOrOptions != null && typeof indexOrOptions === 'object'
      ? indexOrOptions.tableFormatter
      : undefined;

  if (typeof column.formatter === 'function') {
    return column.formatter(row, column, rawValue, index);
  }

  if (typeof tableFormatter === 'function') {
    return tableFormatter(row, column, rawValue, index);
  }

  if (column.format) return formatNumber(rawValue, column.format);

  if (column.options && column.optionLabel) {
    const opts =
      typeof column.options === 'function'
        ? column.options({ row, column, $index: index })
        : column.options || [];

    return getLabelsByOptions(rawValue, opts, column.joinSeparator ?? '、');
  }

  return rawValue;
}

/**
 * 归一列的省略配置，补充表格提示主题与弹层选项并保留列级覆盖
 * @param {object} col - 列配置
 * @param {object} tableProps - 表格溢出提示属性
 * @returns {{
 *   ellipsis: false|{
 *     rows: number,
 *     suffixCount: number,
 *     placement?: import('@popperjs/core').Placement,
 *     popperClass?: string,
 *     effect?: string,
 *     popperOptions?: Partial<import('@popperjs/core').Options>
 *   },
 *   stopPropagation: false,
 *   disabled?: boolean,
 *   tooltipFormatter?: (scope: {
 *     row: object,
 *     column: object,
 *     cellValue: *
 *   }) => *
 * }} 文本组件的省略与提示属性，省略对象保留列级扩展选项
 */
export function resolveEllipsisProps(col, tableProps) {
  const ellipsisCfg = col.ellipsis;

  const rows =
    typeof ellipsisCfg === 'object'
      ? (ellipsisCfg.lineClamp ?? ellipsisCfg.rows ?? 1)
      : (col.rows ?? 1);

  const {
    showOverflowTooltip,
    placement,
    popperClass,
    disabled,
    lineClamp: _lineClamp,
    rows: _rows,
    ...restEllipsisCfg
  } = typeof ellipsisCfg === 'object' ? ellipsisCfg : {};

  const ellipsisObj = {
    rows,
    suffixCount: 0,
    ...(placement !== undefined && { placement }),
    ...(popperClass !== undefined && { popperClass }),
    ...restEllipsisCfg,
  };

  if (tableProps?.tooltipEffect && !ellipsisObj.effect) {
    ellipsisObj.effect = tableProps.tooltipEffect;
  }

  if (tableProps?.tooltipOptions && !ellipsisObj.popperOptions) {
    ellipsisObj.popperOptions = tableProps.tooltipOptions;
  }

  const result = {
    ellipsis: col.showOverflowTooltip === false ? false : ellipsisObj,
    stopPropagation: false,
    ...(disabled !== undefined && { disabled }),
  };

  if (typeof col.tooltipFormatter === 'function') {
    result.tooltipFormatter = col.tooltipFormatter;
  } else if (typeof tableProps?.tooltipFormatter === 'function') {
    result.tooltipFormatter = tableProps.tooltipFormatter;
  }

  return result;
}

/**
 * 判断省略配置是否包含尾部保留或多行截断，从而需要文本测量
 * @param {{
 *   ellipsis?: false|{
 *     rows?: number,
 *     suffixCount?: number
 *   },
 *   stopPropagation?: boolean,
 *   disabled?: boolean,
 *   tooltipFormatter?: (scope: {
 *     row: object,
 *     column: object,
 *     cellValue: *
 *   }) => *
 * }|null|undefined} ellipsisProps - 文本组件省略属性，保留省略和提示扩展字段
 * @returns {boolean} 是否需要测量文本布局
 */
export function needsMeasureTypography(ellipsisProps) {
  const ellipsis = ellipsisProps?.ellipsis;

  if (!ellipsis || typeof ellipsis !== 'object') return false;

  if ((ellipsis.suffixCount ?? 0) > 0) return true;

  return (ellipsis.rows ?? 1) > 1;
}

/**
 * 调用 tooltipFormatter：列级优先，否则根级
 * @param {object} options - 提示格式化上下文
 * @param {((scope: {
 *   row: object,
 *   column: object,
 *   cellValue: *
 * }) => *)|null|undefined} options.columnFormatter - 列级 formatter
 * @param {((scope: {
 *   row: object,
 *   column: object,
 *   cellValue: *
 * }) => *)|null|undefined} options.tableFormatter - 根级 formatter
 * @param {object|null|undefined} options.row - 当前行
 * @param {object|null|undefined} options.column - 当前列
 * @param {*} options.cellValue - 单元格原始值
 * @returns {*|undefined} 格式化结果；无 formatter 时为 undefined
 */
export function resolveTooltipFormatterContent({
  columnFormatter,
  tableFormatter,
  row,
  column,
  cellValue,
}) {
  let formatter = null;

  if (typeof columnFormatter === 'function') formatter = columnFormatter;
  else if (typeof tableFormatter === 'function') formatter = tableFormatter;

  if (!formatter) return undefined;

  return formatter({ row, column, cellValue });
}

// --- 运行时 DOM：从节点反查行列标识与合并几何 ---
/**
 * 向上查找带 data-v-col-key 的表体/表头单元格
 * @param {EventTarget|Element|null|undefined} el - 事件目标或节点
 * @returns {Element|null} 单元格节点
 */
export function closestTableCell(el) {
  return el?.closest?.('td[data-v-col-key], th[data-v-col-key]') ?? null;
}

/**
 * 提取单元格纯文本并压缩空白
 * @param {Element|null|undefined} cell - 单元格节点
 * @returns {string} 去除首尾空白的纯文本
 */
export function cellPlainText(cell) {
  const text = cell?.innerText || cell?.textContent || '';

  return text.replace(/\s+/g, ' ').trim();
}

/**
 * 将行内单元格纯文本拼接为制表符分隔文本
 * @param {Element|null|undefined} rowEl - 行节点
 * @returns {string} 行复制文本，节点缺失时为空字符串
 */
export function rowPlainText(rowEl) {
  if (!rowEl) return '';

  return queryAllCached(rowEl, 'td').map(cellPlainText).join('\t');
}

/**
 * 按可见数据列复制一行：已渲染格子用所见文本，视口外列回退字段值
 * @param {Element|null|undefined} rowEl - 行节点
 * @param {object} row - 行数据
 * @param {Array<object>} columns - 当前可见叶子列
 * @returns {string} 制表符分隔的行文本
 */
export function rowCopyText(rowEl, row, columns) {
  const fields = (columns || []).filter((col) => col?.prop);

  if (!fields.length) return rowPlainText(rowEl);

  return fields
    .map((col) => {
      const key = getColumnKey(col);

      const rendered = key
        ? rowEl?.querySelector?.(`td[data-v-col-key="${escapeCssAttr(key)}"]`)
        : null;

      if (rendered) return cellPlainText(rendered);

      const value = getNestedValue(row, col.prop);

      return value == null ? '' : String(value);
    })
    .join('\t');
}

/**
 * 向上查找带 data-v-row-key 的行节点
 * @param {EventTarget|Element|null|undefined} el - 事件目标或节点
 * @returns {Element|null} 行节点
 */
export function closestBodyRow(el) {
  return el?.closest?.('tr[data-v-row-key], [data-v-row-key]') ?? null;
}

/**
 * 读取行节点业务行键（不含合并 owner 回退）
 * @param {Element|null|undefined} rowEl - 行节点
 * @returns {string|null} 行键
 */
export function resolveRowKey(rowEl) {
  const key = rowEl?.getAttribute?.('data-v-row-key');

  return key == null || key === '' ? null : key;
}

/**
 * 解析单元格业务行键：合并主格优先用 owner，否则用所在 tr
 * @param {Element|null|undefined} cell - 单元格节点（可为任意 td）
 * @param {Element|null|undefined} [rowEl] - 行节点；缺省时从 cell 向上查找
 * @returns {string|null} 行键，无法解析时为 null
 */
export function resolveOwnerRowKey(cell, rowEl) {
  const row = rowEl ?? closestBodyRow(cell);

  if (!row) return null;

  return cell?.getAttribute?.('data-v-owner-row-key') ?? resolveRowKey(row);
}

/**
 * 判断合并主格是否覆盖给定行列（完整叶子坐标）
 * @param {Element|null|undefined} cell - 单元格节点
 * @param {number} rowIndex - 数据视图行下标
 * @param {number} columnIndex - 完整叶子列下标
 * @param {{ useFragment?: boolean }} [options] - useFragment 默认 true：优先视窗片段边界（定位找格）；false：用完整 span（焦点是否仍在同一合并内）
 * @returns {boolean} 是否覆盖该坐标
 */
export function cellCoversSpanPosition(
  cell,
  rowIndex,
  columnIndex,
  options = {},
) {
  if (!cell?.hasAttribute?.('data-v-span-row')) return false;

  const useFragment = options.useFragment !== false;

  const startRow = Number(cell.dataset.vSpanRow);

  const endRow = Number(cell.dataset.vSpanEndRow);

  const startCol = Number(
    useFragment
      ? (cell.dataset.vFragmentCol ?? cell.dataset.vSpanCol)
      : cell.dataset.vSpanCol,
  );

  const endColumn = Number(
    useFragment
      ? (cell.dataset.vFragmentEndCol ?? cell.dataset.vSpanEndCol)
      : cell.dataset.vSpanEndCol,
  );

  return (
    startRow <= rowIndex &&
    endRow > rowIndex &&
    startCol <= columnIndex &&
    endColumn > columnIndex
  );
}
