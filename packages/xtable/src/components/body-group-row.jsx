import { isVNode } from 'vue';
import {
  DRAG_KEY,
  isGroupFooter,
  getGroupKey,
  getGroupAggregates,
  getRowLevel,
  VIRTUAL_INDEX_ATTR,
  VIRTUAL_COL_KEY_ATTR,
  VIRTUAL_ROW_KEY_ATTR,
} from '@claritynexus/shared';
import { IS_SPECIAL_TYPE, VIRTUAL_SPACER } from '../constants/column';
import {
  gridSpacerAttrs,
  gridCellAttrs,
  ariaColIndex,
  gridRowAttrs,
} from '../utils/grid-aria';
import { rowStyleWithHeight } from '../utils/row';
import { showCellFocus } from '../utils/cell';
import {
  pickLayout,
  pickNav,
  pickSelection,
  pickExpand,
} from '../utils/body-ctx';
import { renderDragCell } from './body-td';
import ExpandIcon from './expand-icon';

// --- 方法 ---
/**
 * 渲染自定义节点、文本或带计数的对象形式分组标签
 * @param {string|import('vue').VNode|{
 *   text?: string,
 *   count?: number
 * }|null|undefined} label - 格式化后的分组标签
 * @returns {import('vue').VNode} 分组标签节点
 */
function renderGroupLabel(label) {
  if (isVNode(label)) return label;

  const count =
    label && typeof label === 'object' ? (
      <span class="clarity-xtable--group-count">{label.count}</span>
    ) : null;

  return (
    <>
      <span class="clarity-xtable--group-label">
        {typeof label === 'string' ? label : label?.text}
      </span>
      {count}
    </>
  );
}

/**
 * 渲染聚合分组行或跨列分组行，连接展开、拖拽与键盘焦点属性
 * @param {{
 *   ctx: {
 *     props: {
 *       showHeader?: boolean,
 *       rowSelection?: boolean,
 *       indent: number,
 *       cellFocus?: boolean,
 *       renderExpandIcon?: Function,
 *       renderDragIcon?: Function
 *     },
 *     expandedGroupKeySet?: import('vue').Ref<Set<string>>,
 *     formatGroupLabel?: Function,
 *     headerRenderRows?: import('vue').Ref<Array<Array<object>>>,
 *     checkedKeySet?: import('vue').Ref<Set<string>>,
 *     isTreeMode?: import('vue').ComputedRef<boolean>,
 *     viewportLeafColumns: import('vue').Ref<Array<{
 *       type?: string,
 *       prop?: string,
 *       [key: string]: unknown
 *     }>>,
 *     columnKeys: import('vue').ComputedRef<Array<string>>,
 *     onGroupExpand?: Function,
 *     cellNav?: {attrs: Function},
 *     rowHeights?: import('vue').Ref<Record<string, number>>
 *   },
 *   row: object,
 *   rowId: *,
 *   dataIndex: number,
 *   customRowStyle: import('vue').CSSProperties,
 *   extraRowAttrs: import('vue').HTMLAttributes,
 *   customRowClass: string
 * }} options - 表体上下文、分组行、索引与用户行属性
 * @param {{
 *   props: {
 *     showHeader?: boolean,
 *     rowSelection?: boolean,
 *     indent: number,
 *     cellFocus?: boolean,
 *     renderExpandIcon?: Function,
 *     renderDragIcon?: Function
 *   },
 *   expandedGroupKeySet?: import('vue').Ref<Set<string>>,
 *   formatGroupLabel?: Function,
 *   headerRenderRows?: import('vue').Ref<Array<Array<object>>>,
 *   checkedKeySet?: import('vue').Ref<Set<string>>,
 *   isTreeMode?: import('vue').ComputedRef<boolean>,
 *   viewportLeafColumns: import('vue').Ref<Array<{
 *     type?: string,
 *     prop?: string,
 *     [key: string]: unknown
 *   }>>,
 *   columnKeys: import('vue').ComputedRef<Array<string>>,
 *   onGroupExpand?: Function,
 *   cellNav?: {attrs: Function},
 *   rowHeights?: import('vue').Ref<Record<string, number>>
 * }} options.ctx - 表体渲染与分组操作上下文
 * @param {object} options.row - 分组或聚合尾行，结构态经 row-meta helpers 读取
 * @param {*} options.rowId - 行标识
 * @param {number} options.dataIndex - 完整数据视图中的行索引
 * @param {import('vue').CSSProperties} options.customRowStyle - 用户行样式
 * @param {import('vue').HTMLAttributes} options.extraRowAttrs - 用户附加行属性
 * @param {string} options.customRowClass - 用户行类名
 * @returns {import('vue').VNode} 分组行节点
 */
export function renderGroupRow({
  ctx,
  row,
  rowId,
  dataIndex,
  customRowStyle,
  extraRowAttrs,
  customRowClass,
}) {
  const expand = pickExpand(ctx);

  const expanded = expand.expandedGroupKeySet?.value?.has(getGroupKey(row));

  const labelNode = renderGroupLabel(expand.formatGroupLabel?.(row));

  const level = getRowLevel(row);

  const footer = isGroupFooter(row);

  const aggregates = getGroupAggregates(row);

  const head =
    ctx.shell.props.showHeader === false
      ? 0
      : ctx.layout.headerRenderRows?.value.length || 0;

  const rowAttrs = gridRowAttrs({
    rowIndex: head + dataIndex + 1,
    selected: ctx.shell.props.rowSelection
      ? (pickSelection(ctx).checkedKeySet?.value.has(String(rowId)) ?? false)
      : undefined,
    level: ctx.expand.isTreeMode?.value ? level + 1 : undefined,
    expanded: footer ? undefined : !!expanded,
  });

  const columns = pickLayout(ctx).viewportLeafColumns.value;

  const dragColumn = columns.find((col) => col.type === DRAG_KEY);

  const classes = customRowClass
    ? `clarity-xtable--row clarity-xtable--row-group ${customRowClass}`
    : 'clarity-xtable--row clarity-xtable--row-group';

  /**
   * 非拖拽手柄点击时请求切换分组展开状态
   * @param {MouseEvent} event - 分组行点击事件
   */
  function handleGroupClick(event) {
    if (event.target?.closest?.('.clarity-xtable--drag-handle')) return;

    expand.onGroupExpand?.(row);
  }

  /**
   * 渲染分组拖拽与展开按钮，聚合尾行不显示操作
   * @param {boolean} aggregate - 是否处于聚合单元格布局
   * @returns {import('vue').VNode|null} 分组操作片段或 null
   */
  function renderGroupActions(aggregate) {
    if (aggregate && footer) return null;

    return (
      <>
        {renderDragCell(ctx, row, dragColumn)}
        <ExpandIcon
          expanded={!!expanded}
          row={row}
          renderExpandIcon={ctx.shell.props.renderExpandIcon}
          onToggle={expand.onGroupExpand}
        />
      </>
    );
  }

  /**
   * 在标签承载列组合层级缩进、操作和计数，其他列直接返回聚合文本
   * @param {boolean} placeLabel - 是否在此单元格放置分组标签
   * @param {string|null} text - 当前列聚合文本
   * @param {boolean} aggregate - 是否处于聚合布局
   * @returns {import('vue').VNode|string|null} 分组内容节点或聚合文本
   */
  function renderGroupContent(placeLabel, text, aggregate) {
    if (!placeLabel) return text;

    const count =
      text != null ? (
        <span class="clarity-xtable--group-count">{text}</span>
      ) : null;

    return (
      <div
        class="clarity-xtable--group-cell"
        style={{ paddingLeft: `${level * ctx.shell.props.indent}px` }}
      >
        {renderGroupActions(aggregate)}
        {labelNode}
        {count}
      </div>
    );
  }

  if (aggregates) {
    let placed = false;

    const aggregateCells = columns.map((col, columnIndex) => {
      if (col[VIRTUAL_SPACER]) {
        return (
          <td
            key={`__spacer__${columnIndex}`}
            class="clarity-xtable--body-cell clarity-xtable--body-cell-spacer"
            style={{ padding: 0, border: 'none' }}
            {...gridSpacerAttrs()}
          />
        );
      }

      const columnKey = ctx.layout.columnKeys.value[columnIndex];

      const nav = pickNav(ctx).cellNav?.attrs(dataIndex, [columnKey]) ?? {};

      const raw = col.prop == null ? undefined : aggregates[col.prop];

      const text = raw == null || raw === '' ? null : String(raw);

      const showLabel = !placed && col[IS_SPECIAL_TYPE] !== true;

      if (showLabel) placed = true;

      return (
        <td
          key={`${rowId}-${columnKey}`}
          {...{ [VIRTUAL_COL_KEY_ATTR]: columnKey }}
          tabindex={nav.tabindex}
          {...gridCellAttrs({
            columnIndex: ariaColIndex(col) ?? columnIndex + 1,
          })}
          class={[
            'clarity-xtable--body-cell clarity-xtable--body-cell-group',
            showCellFocus(nav.focused, ctx.shell.props.cellFocus) &&
              'clarity-xtable--body-cell-focused',
          ]}
        >
          {renderGroupContent(showLabel, text, true)}
        </td>
      );
    });

    return (
      <tr
        key={rowId}
        class={footer ? `${classes} clarity-xtable--row-group-footer` : classes}
        {...{
          [VIRTUAL_INDEX_ATTR]: dataIndex,
          [VIRTUAL_ROW_KEY_ATTR]: rowId,
        }}
        data-v-group="true"
        style={rowStyleWithHeight(
          ctx.layout.rowHeights?.value?.[rowId],
          customRowStyle,
        )}
        onClick={footer ? undefined : handleGroupClick}
        {...rowAttrs}
        {...extraRowAttrs}
      >
        {aggregateCells}
      </tr>
    );
  }

  /**
   * 将非占位列连续合并为分组单元格，跨虚拟占位列时拆分跨度
   * @returns {Array<import('vue').VNode>} 分组单元格与占位节点列表
   */
  function renderSpannedGroupCells() {
    const cells = [];

    let labelPlaced = false;

    let span = 0;

    let spanKey = 'group';

    let spanKeys = [];

    /**
     * 将累计列跨度输出为单元格，仅首个跨度放置分组标签
     * 更新节点列表与跨度状态
     */
    function flushSpan() {
      if (!span) return;

      const placeLabel = !labelPlaced;

      labelPlaced = true;
      const nav = pickNav(ctx).cellNav?.attrs(dataIndex, spanKeys) ?? {};

      cells.push(
        <td
          key={`${rowId}-${spanKey}`}
          {...{ [VIRTUAL_COL_KEY_ATTR]: spanKeys[0] || spanKey }}
          tabindex={nav.tabindex}
          {...gridCellAttrs({
            columnIndex: ariaColIndex(columns[0]) ?? 1,
            colSpan: span,
          })}
          class={[
            'clarity-xtable--body-cell clarity-xtable--body-cell-group',
            showCellFocus(nav.focused, ctx.shell.props.cellFocus) &&
              'clarity-xtable--body-cell-focused',
          ]}
          colspan={span}
        >
          {renderGroupContent(placeLabel, null, false)}
        </td>,
      );
      span = 0;
      spanKeys = [];
    }

    columns.forEach((col, columnIndex) => {
      if (col[VIRTUAL_SPACER]) {
        flushSpan();
        cells.push(
          <td
            key={`__spacer__${columnIndex}`}
            class="clarity-xtable--body-cell clarity-xtable--body-cell-spacer"
            style={{ padding: 0, border: 'none' }}
            aria-hidden="true"
          />,
        );

        return;
      }

      if (!span) {
        spanKey = ctx.layout.columnKeys.value[columnIndex] || 'group';
        spanKeys = [];
      }

      spanKeys.push(ctx.layout.columnKeys.value[columnIndex]);
      span += 1;
    });
    flushSpan();

    return cells;
  }

  return (
    <tr
      key={rowId}
      class={classes}
      {...{
        [VIRTUAL_INDEX_ATTR]: dataIndex,
        [VIRTUAL_ROW_KEY_ATTR]: rowId,
      }}
      data-v-group="true"
      style={customRowStyle}
      onClick={handleGroupClick}
      {...rowAttrs}
      {...extraRowAttrs}
    >
      {renderSpannedGroupCells()}
    </tr>
  );
}
