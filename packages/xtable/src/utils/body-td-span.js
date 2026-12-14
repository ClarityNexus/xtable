import { COLUMN_INDEX, getPropValue, getColumnKey } from '@claritynexus/shared';
import { pickLayout } from './body-ctx';
import { effectiveDataIndex, getRowId } from './row';

// --- 合并跨度 ---

/**
 * 解析表格或列级合并规则，并限制纵向跨度不超过剩余渲染行数
 * @param {{
 *   ctx: {
 *     hasSpanMethod: import('vue').ComputedRef<boolean>,
 *     props: {spanMethod?: Function}
 *   },
 *   row: object,
 *   column: {
 *     colSpan?: number|Function,
 *     rowSpan?: number|Function,
 *     [key: string]: unknown
 *   },
 *   rowIndex: number,
 *   columnIndex: number,
 *   dataIndex: number,
 *   remaining: number
 * }} options - 行列作用域、数据索引与剩余行数
 * @returns {{
 *   rowspan: number|undefined,
 *   colspan: number|undefined
 * }} 包含 rowspan 和 colspan 的跨度，数组回调缺失对应元素时为 undefined
 */
export function resolveSpan({
  ctx,
  row,
  column,
  rowIndex,
  columnIndex,
  dataIndex,
  remaining,
}) {
  if (!pickLayout(ctx).hasSpanMethod.value) return { rowspan: 1, colspan: 1 };

  const effectiveRowIndex = effectiveDataIndex(rowIndex, dataIndex);

  let rowspan = 1;

  let colspan = 1;

  if (ctx.shell.props.spanMethod) {
    const span = ctx.shell.props.spanMethod({
      row,
      column,
      rowIndex: effectiveRowIndex,
      columnIndex: column[COLUMN_INDEX] ?? columnIndex,
    });

    if (Array.isArray(span)) {
      rowspan = span[0] ?? 1;
      colspan = span[1] ?? 1;
    } else if (span) {
      rowspan = span.rowspan ?? 1;
      colspan = span.colspan ?? 1;
    }
  } else {
    colspan = getPropValue(column.colSpan, row, effectiveRowIndex) ?? 1;

    rowspan = getPropValue(column.rowSpan, row, effectiveRowIndex) ?? 1;
  }

  if (rowspan > remaining) rowspan = remaining;

  return { rowspan, colspan };
}

// --- 片段所有者与网格属性 ---

/**
 * 解析视窗合并片段与渲染跨度；被覆盖时返回 null
 * @param {{
 *   ctx: object,
 *   row: object,
 *   column: object,
 *   rowIndex: number,
 *   columnIndex: number,
 *   dataIndex: number,
 *   remaining: number
 * }} options - 表体上下文与行列索引；remaining 为当前行起剩余渲染行数
 * @returns {{
 *   fragment: object|null|undefined,
 *   rowspan: number|undefined,
 *   colspan: number|undefined
 * }|null} 片段与跨度，覆盖格为 null
 */
export function resolveTdFragmentSpan({
  ctx,
  row,
  column,
  rowIndex,
  columnIndex,
  dataIndex,
  remaining,
}) {
  const layout = pickLayout(ctx);

  const spanCells = layout.spanWindow?.value;

  const windowKey =
    dataIndex * layout.viewportLeafColumns.value.length + columnIndex;

  const fragment = spanCells?.get(windowKey);

  if (spanCells?.has(windowKey) && fragment === null) return null;

  if (spanCells) {
    const span = fragment ?? { rowspan: 1, colspan: 1 };

    return { rowspan: span.rowspan, colspan: span.colspan, fragment };
  }

  return {
    ...resolveSpan({
      ctx,
      row,
      column,
      rowIndex,
      columnIndex,
      dataIndex,
      remaining,
    }),
    fragment: undefined,
  };
}

/**
 * 若存在合并主格片段，切换到所有者行与完整列
 * @param {{
 *   fragment: object|null|undefined,
 *   ctx: object,
 *   row: object,
 *   column: object,
 *   rowId: *,
 *   columnKey: *
 * }} options - 当前身份与视窗合并片段
 * @returns {{ row: object, column: object, rowId: *, columnKey: * }} 渲染用行列身份
 */
export function resolveFragmentOwner({
  fragment,
  ctx,
  row,
  column,
  rowId,
  columnKey,
}) {
  if (!fragment?.ownerRow) return { row, column, rowId, columnKey };

  const { ownerRow, ownerColumn } = fragment;

  return {
    row: ownerRow,
    column: ownerColumn,
    rowId: getRowId(ownerRow, ctx.shell.props.rowKey),
    columnKey: getColumnKey(ownerColumn),
  };
}

/**
 * 计算 aria/grid 用的行列跨度（功能列恒为 1）
 * @param {boolean} isSpecialColumn - 是否功能列
 * @param {object|null|undefined} fragment - 视窗合并片段
 * @param {number|undefined} rowspan - 渲染 rowspan
 * @param {number|undefined} colspan - 渲染 colspan
 * @returns {{ colSpan: number|undefined, rowSpan: number|undefined }} grid 跨度
 */
export function resolveGridSpanAttrs(
  isSpecialColumn,
  fragment,
  rowspan,
  colspan,
) {
  if (isSpecialColumn) return { colSpan: 1, rowSpan: 1 };

  if (fragment) {
    return {
      colSpan: fragment.endColumn - fragment.column,
      rowSpan: fragment.endRow - fragment.row,
    };
  }

  return { colSpan: colspan, rowSpan: rowspan };
}

/**
 * 解析插件 cell.state 与窗口内渲染行索引
 * @param {{
 *   ctx: object,
 *   row: object,
 *   column: object,
 *   rowIndex: number,
 *   columnIndex: number,
 *   columnKey: *,
 *   dataIndex: number,
 *   fragment: object|null|undefined
 * }} options - 表体上下文与行列作用域；fragment 为视窗合并片段
 * @returns {{ state: object, renderRowIndex: number, effectiveRowIndex: number }} 状态与索引
 */
export function resolveTdCellState({
  ctx,
  row,
  column,
  rowIndex,
  columnIndex,
  columnKey,
  dataIndex,
  fragment,
}) {
  const effectiveRowIndex =
    fragment?.row ?? effectiveDataIndex(rowIndex, dataIndex);

  const renderRowIndex = fragment
    ? fragment.row - (dataIndex - rowIndex)
    : rowIndex;

  const state =
    ctx.shell.host?.run?.(
      'cell.state',
      {},
      {
        row,
        column,
        rowIndex: renderRowIndex,
        dataIndex: effectiveRowIndex,
        columnIndex: fragment
          ? pickLayout(ctx).viewportLeafColumns.value.indexOf(column)
          : columnIndex,
        columnKey,
      },
    ) ?? {};

  return { state, renderRowIndex, effectiveRowIndex };
}
