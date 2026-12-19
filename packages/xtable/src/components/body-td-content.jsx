import {
  Typography,
  COLUMN_INDEX,
  getRowTreeIndex,
} from '@claritynexus/shared';
import {
  resolveDisplayValue,
  needsMeasureTypography,
  resolveTooltipFormatterContent,
} from '../utils/cell';
import { withDefault } from '../utils/get';
import { effectiveDataIndex, getNestedValue } from '../utils/row';
import { renderTreeDecoration } from './body-td-tree';
import { renderEditableCell } from './body-td-edit';
import { RenderCell } from './body-td-render-cell';

/** 数据列默认拖拽手柄图标 */
const DEFAULT_DRAG_ICON = (
  <svg
    viewBox="64 64 896 896"
    focusable="false"
    data-icon="holder"
    width="1em"
    height="1em"
    fill="currentColor"
    aria-hidden="true"
  >
    <path d="M300 276.5a56 56 0 1056-97 56 56 0 00-56 97zm0 284a56 56 0 1056-97 56 56 0 00-56 97zM640 228a56 56 0 10112 0 56 56 0 00-112 0zm0 284a56 56 0 10112 0 56 56 0 00-112 0zM300 844.5a56 56 0 1056-97 56 56 0 00-56 97zM640 796a56 56 0 10112 0 56 56 0 00-112 0z"></path>
  </svg>
);

/**
 * 检查单元格是否无需格式化、自定义渲染、插件内容或测量，可走纯文本路径
 * @param {{
 *   render?: Function,
 *   renderCell?: Function,
 *   formatter?: Function,
 *   options?: Array<unknown>|Function,
 *   optionLabel?: string,
 *   format?: string|object,
 *   [key: string]: unknown
 * }} column - 列配置，其他字段保留用于插件判断
 * @param {{
 *   formatter?: Function|null,
 *   renderCell?: Function|null
 * }} tableProps - 表格格式化与自定义渲染属性
 * @param {{
 *   ellipsis: false|{
 *     rows?: number,
 *     suffixCount?: number
 *   },
 *   stopPropagation: false,
 *   disabled?: boolean,
 *   tooltipFormatter?: Function
 * }|null|undefined} ellipsisPropsObj - 省略与提示配置，空值表示未配置省略
 * @param {{run?: Function}|null|undefined} host - 插件宿主
 * @returns {boolean} 是否可使用纯文本渲染
 */
function canRenderPlainText(column, tableProps, ellipsisPropsObj, host) {
  if (needsMeasureTypography(ellipsisPropsObj)) return false;

  if (
    typeof column.render === 'function' ||
    typeof column.renderCell === 'function'
  )
    return false;

  if (
    typeof column.formatter === 'function' ||
    typeof tableProps.formatter === 'function'
  )
    return false;

  if (typeof tableProps.renderCell === 'function') return false;

  if (column.options && column.optionLabel) return false;

  if (column.format) return false;

  if (host?.run?.('cell.requiresContent', false, { column })) return false;

  return true;
}

/**
 * 渲染字符串或数字内容，需要省略样式时使用文本容器
 * @param {*} text - 待显示内容
 * @returns {string|number|null} 文本或数字，不支持的内容类型返回 null
 */
function renderPlainText(text) {
  if (text == null) return '';

  if (typeof text === 'string' || typeof text === 'number') return text;

  return null;
}

/**
 * 滚动中走轻量单元格：自定义渲染改回格式化文本，formatter 仍执行
 * @param {{layout?: {isScrolling?: {value?: boolean}}}} ctx - 表体布局上下文
 * @returns {boolean} 当前是否处于滚动轻量路径
 */
function isLiteScrolling(ctx) {
  return ctx.layout?.isScrolling?.value === true;
}

/**
 * 渲染需布局测量的文本，并将列级提示格式化结果合入省略配置
 * @param {{
 *   ellipsisPropsObj: {
 *     ellipsis: false|{
 *       rows?: number,
 *       suffixCount?: number,
 *       [key: string]: unknown
 *     },
 *     stopPropagation: false,
 *     disabled?: boolean,
 *     tooltipFormatter?: Function
 *   },
 *   value: *,
 *   textContent: *,
 *   row: object,
 *   column: object
 * }} options - 省略配置、原始值、显示文本与行列作用域
 * @returns {import('vue').VNode} 文本测量组件节点
 */
function renderMeasuredText({
  ellipsisPropsObj,
  value,
  textContent,
  row,
  column,
}) {
  const {
    tooltipFormatter: columnTooltipFormatter,
    ellipsis,
    ...typographyProps
  } = ellipsisPropsObj;

  const tooltipContent = resolveTooltipFormatterContent({
    columnFormatter: columnTooltipFormatter,
    row,
    column,
    cellValue: value,
  });

  const resolvedEllipsis =
    ellipsis && tooltipContent != null
      ? { ...ellipsis, tooltip: String(tooltipContent) }
      : ellipsis;

  return (
    <Typography
      {...typographyProps}
      ellipsis={resolvedEllipsis}
      content={textContent}
    />
  );
}

/**
 * 选择纯文本、格式化、表格自定义和插件内容路径，生成数据单元格内容
 * @param {{
 *   ctx: {
 *     props: {
 *       formatter?: Function|null,
 *       renderCell?: Function|null,
 *       cellEmptyText?: string
 *     },
 *     host?: {run?: Function}|null,
 *     bodyEllipsisPropsCache: import('vue').ComputedRef<Map<string, {
 *       ellipsis: false|object,
 *       stopPropagation: false,
 *       disabled?: boolean,
 *       tooltipFormatter?: Function
 *     }|null>>
 *   },
 *   row: object,
 *   column: {
 *     prop?: string,
 *     render?: Function,
 *     renderCell?: Function,
 *     formatter?: Function,
 *     options?: Array<unknown>|Function,
 *     optionLabel?: string,
 *     joinSeparator?: string,
 *     format?: string|object,
 *     cellEmptyText?: string,
 *     [key: string]: unknown
 *   },
 *   rowIndex: number,
 *   dataIndex?: number,
 *   columnKey: *
 * }} options - 表体上下文及当前行列作用域；dataIndex 为完整数据视图零基索引（虚滚下优先）
 * @returns {*} 单元格显示内容或渲染节点
 */
function renderDisplayContent({
  ctx,
  row,
  column,
  rowIndex,
  dataIndex,
  columnKey,
}) {
  const value = column.prop ? getNestedValue(row, column.prop) : undefined;

  const ellipsisPropsObj =
    ctx.layout.bodyEllipsisPropsCache.value.get(columnKey);

  const effectiveRowIndex = effectiveDataIndex(rowIndex, dataIndex);

  if (
    canRenderPlainText(
      column,
      ctx.shell.props,
      ellipsisPropsObj,
      ctx.shell.host,
    )
  ) {
    const plain = renderPlainText(
      withDefault(value, column.cellEmptyText ?? ctx.shell.props.cellEmptyText),
    );

    if (plain != null) return plain;
  }

  const displayValue = resolveDisplayValue(row, column, value, {
    index: effectiveRowIndex,
    tableFormatter: ctx.shell.props.formatter,
  });

  const lite = isLiteScrolling(ctx);

  if (!lite && typeof ctx.shell.props.renderCell === 'function') {
    return ctx.shell.props.renderCell({ row, column, value: displayValue });
  }

  const textContent = withDefault(
    displayValue,
    column.cellEmptyText ?? ctx.shell.props.cellEmptyText,
  );

  if (!lite) {
    const content = ctx.shell.host?.run?.('cell.displayContent', textContent, {
      row,
      column,
      value,
      rowIndex: effectiveRowIndex,
      dataIndex: effectiveRowIndex,
      columnKey,
    });

    if (content !== undefined && content !== textContent) return content;
  }

  if (lite || !needsMeasureTypography(ellipsisPropsObj)) {
    return textContent ?? '';
  }

  return renderMeasuredText({
    ellipsisPropsObj,
    value,
    textContent,
    row,
    column,
  });
}

/**
 * 渲染行拖拽手柄，优先使用表格自定义拖拽图标
 * @param {{props: {renderDragIcon?: Function}}} ctx - 表体拖拽图标配置上下文
 * @param {object} row - 当前行
 * @param {object} column - 当前列
 * @returns {import('vue').VNode|null} 拖拽手柄节点，无列配置时返回 null
 */
export function renderDragCell(ctx, row, column) {
  if (!column) return null;

  const icon = ctx.shell.props.renderDragIcon
    ? ctx.shell.props.renderDragIcon({ row, column })
    : DEFAULT_DRAG_ICON;

  return <span class="clarity-xtable--drag-handle">{icon}</span>;
}

/**
 * 选择列级自定义渲染、插件渲染或格式化文本；滚动中跳过自定义节点
 * @param {{
 *   ctx: object,
 *   row: object,
 *   column: object,
 *   rowIndex: number,
 *   columnIndex: number,
 *   columnKey: *,
 *   dataIndex?: number,
 *   lite: boolean,
 *   effectiveRowIndex: number
 * }} options - 单元格作用域与是否处于滚动轻量路径
 * @returns {import('vue').VNodeChild} 自定义节点或格式化内容
 */
function resolveDefaultCellContent({
  ctx,
  row,
  column,
  rowIndex,
  columnIndex,
  columnKey,
  dataIndex,
  lite,
  effectiveRowIndex,
}) {
  if (!lite && typeof column.render === 'function') {
    return (
      <RenderCell
        renderer={column.render}
        row={row}
        column={column}
        index={effectiveRowIndex}
      />
    );
  }

  if (!lite && typeof column.renderCell === 'function') {
    return (
      <RenderCell
        renderer={column.renderCell}
        row={row}
        column={column}
        index={effectiveRowIndex}
      />
    );
  }

  if (!lite) {
    const pluginContent = ctx.shell.host?.runFirst?.('cell.renderer', {
      row,
      column,
      rowIndex: effectiveRowIndex,
      dataIndex: effectiveRowIndex,
      columnIndex,
      columnKey,
    });

    if (pluginContent != null) return pluginContent;
  }

  return renderDisplayContent({
    ctx,
    row,
    column,
    rowIndex,
    dataIndex,
    columnKey,
  });
}

/**
 * 组合拖拽手柄、树形装饰和列级或插件提供的数据内容
 * @param {{
 *   ctx: object,
 *   row: object,
 *   column: object,
 *   rowIndex: number,
 *   columnIndex: number,
 *   columnKey: *,
 *   dataIndex?: number
 * }} options - 表体上下文、行列索引与列标识
 * @param {number} [options.dataIndex] - 完整数据视图零基索引（虚滚下优先）
 * @returns {import('vue').VNodeChild} 数据单元格内容或装饰片段
 */
function renderDefaultCell({
  ctx,
  row,
  column,
  rowIndex,
  columnIndex,
  columnKey,
  dataIndex,
}) {
  const lite = isLiteScrolling(ctx);

  const dragHandle =
    !lite && column.drag ? renderDragCell(ctx, row, column) : null;

  const effectiveColumnIndex = column[COLUMN_INDEX] ?? columnIndex;

  const effectiveRowIndex = effectiveDataIndex(rowIndex, dataIndex);

  const { indentSpan, treeIcon } = renderTreeDecoration(
    ctx,
    row,
    effectiveColumnIndex,
  );

  const content = resolveDefaultCellContent({
    ctx,
    row,
    column,
    rowIndex,
    columnIndex,
    columnKey,
    dataIndex,
    lite,
    effectiveRowIndex,
  });

  if (!dragHandle && !indentSpan && !treeIcon) return content;

  return (
    <>
      {dragHandle}
      {indentSpan}
      {treeIcon}
      {content}
    </>
  );
}

/**
 * 优先处理插件隐藏与覆盖内容，再选择编辑节点或普通数据节点
 * @param {{
 *   ctx: object,
 *   row: object,
 *   column: object,
 *   rowIndex: number,
 *   columnIndex: number,
 *   columnKey: *,
 *   dataIndex: number
 * }} options - 表体上下文、行列配置与视图索引
 * @returns {*} 插件内容、编辑节点、数据节点或空字符串
 */
export function renderDataCell({
  ctx,
  row,
  column,
  rowIndex,
  columnIndex,
  columnKey,
  dataIndex,
}) {
  if (
    ctx.shell.host?.runFirst?.('cell.hideLabel', {
      row,
      column,
      previous: ctx.shell.pagedData.value[dataIndex - 1],
    })
  )
    return '';

  const overlayContent = ctx.shell.host?.runFirst?.('cell.content', {
    row,
    column,
    indent: ctx.shell.props.indent,
  });

  if (overlayContent) return overlayContent;

  const editableNode = renderEditableCell({
    ctx,
    row,
    column,
    rowIndex,
    dataIndex,
  });

  if (editableNode) return editableNode;

  return renderDefaultCell({
    ctx,
    row,
    column,
    rowIndex,
    columnIndex,
    columnKey,
    dataIndex,
  });
}

/**
 * 根据索引偏移、自定义索引函数或树形序号生成序号单元格
 * @param {{
 *   ctx: {props: {treeIndex?: boolean}},
 *   row: object,
 *   column: {
 *     index?: number|Function,
 *     [key: string]: unknown
 *   },
 *   rowIndex: number,
 *   dataIndex: number
 * }} options - 表体上下文、行列配置及数据索引；树形序号经 row-meta helpers 读取
 * @returns {import('vue').VNode} 序号文本节点
 */
export function renderIndexCell({ ctx, row, column, rowIndex, dataIndex }) {
  // $index 为零基；number 为 i + index；Function 为 index(i, { row, column, $index })
  const effectiveRowIndex = effectiveDataIndex(rowIndex, dataIndex);

  let content;

  if (typeof column.index === 'number') {
    content = effectiveRowIndex + column.index;
  } else if (typeof column.index === 'function') {
    content = column.index(effectiveRowIndex, {
      row,
      column,
      $index: effectiveRowIndex,
    });
  } else if (ctx.shell.props.treeIndex) {
    content = getRowTreeIndex(row);
  } else {
    content = effectiveRowIndex + 1;
  }

  return <span>{content}</span>;
}
