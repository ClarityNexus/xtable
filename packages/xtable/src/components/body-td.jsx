import {
  COLUMN_INDEX,
  DRAG_KEY,
  INDEX_KEY,
  RADIO_KEY,
  CHECKBOX_KEY,
  EXPAND_KEY,
  VIRTUAL_COL_KEY_ATTR,
  VIRTUAL_SPAN_ROW_ATTR,
} from '@claritynexus/shared';
import {
  FIXED_DIR,
  IS_FIXED,
  IS_SPECIAL_TYPE,
  VIRTUAL_SPACER,
} from '../constants/column';
import { fixedStickyVar } from '../utils/column-fixed';
import { resolveCellProps, showCellFocus } from '../utils/cell';
import {
  gridSpacerAttrs,
  ariaColIndex,
  gridCellAttrs,
} from '../utils/grid-aria';
import { pickNav } from '../utils/body-ctx';
import {
  resolveTdFragmentSpan,
  resolveFragmentOwner,
  resolveGridSpanAttrs,
  resolveTdCellState,
} from '../utils/body-td-span';
import { resolveTdClassAndStyle } from '../utils/body-td-decor';
import { renderSelectionCell } from './body-td-selection';
import { renderExpandCell } from './body-td-tree';
import {
  renderDragCell,
  renderIndexCell,
  renderDataCell,
} from './body-td-content';

/**
 * 按拖拽、展开、选择、序号与普通数据列类型选择内容渲染路径
 * @param {{
 *   ctx: object,
 *   row: object,
 *   column: object,
 *   rowIndex: number,
 *   dataIndex: number,
 *   columnIndex: number,
 *   columnKey: *,
 *   onSelect: Function
 * }} options - 表体上下文、行列作用域与选择处理函数
 * @returns {*} 特殊列控件或普通内容节点
 */
function renderCellContent({
  ctx,
  row,
  column,
  rowIndex,
  dataIndex,
  columnIndex,
  columnKey,
  onSelect,
}) {
  if (column.type === DRAG_KEY) return renderDragCell(ctx, row, column);

  if (column.type === EXPAND_KEY) {
    return renderExpandCell({ ctx, row, column, rowIndex, dataIndex });
  }

  if (column.type === CHECKBOX_KEY || column.type === RADIO_KEY) {
    return (
      <div class="clarity-xtable--cell-selection">
        {renderSelectionCell({
          ctx,
          row,
          column,
          rowIndex,
          dataIndex,
          onSelect,
        })}
      </div>
    );
  }

  if (column.type === INDEX_KEY) {
    return renderIndexCell({ ctx, row, column, rowIndex, dataIndex });
  }

  const lite = ctx.layout.isScrolling?.value === true;

  const prefix = lite
    ? null
    : ctx.shell.host?.runFirst?.('cell.prefix', {
        row,
        column,
        rowIndex,
        dataIndex,
        columnIndex,
        columnKey,
      });

  const content = renderDataCell({
    ctx,
    row,
    column,
    rowIndex,
    columnIndex,
    columnKey,
    dataIndex,
  });

  const plain = typeof content === 'string' || typeof content === 'number';

  const ellipsisProps =
    ctx.layout.bodyEllipsisPropsCache?.value?.get(columnKey);

  const ellipsisOn = !!ellipsisProps?.ellipsis;

  if (plain && (prefix == null || prefix === false || prefix === '')) {
    return content;
  }

  return (
    <div class="clarity-xtable--cell-content">
      {prefix}
      {plain && ellipsisOn ? (
        <span class="clarity-xtable--cell-text">{content}</span>
      ) : (
        content
      )}
    </div>
  );
}

/**
 * 组合表体单元格 class，纯文本省略时把省略类挂到 td
 * @param {{
 *   cls: *,
 *   extraClass: *,
 *   focused: boolean,
 *   cellFocus: *,
 *   stateClass: *,
 *   cellContent: *,
 *   ellipsis: *
 * }} options - 装饰、焦点与内容
 * @returns {Array<*>} 单元格 class 列表
 */
function resolveBodyTdClass({
  cls,
  extraClass,
  focused,
  cellFocus,
  stateClass,
  cellContent,
  ellipsis,
}) {
  const plainText =
    typeof cellContent === 'string' || typeof cellContent === 'number';

  return [
    cls,
    extraClass,
    showCellFocus(focused, cellFocus) && 'clarity-xtable--body-cell-focused',
    stateClass,
    plainText && ellipsis && 'clarity-xtable--cell-text',
  ];
}

/**
 * 表体单元格组件：跨度、装饰、焦点与可访问性；合并覆盖时渲染空
 */
const BodyTd = {
  name: 'BodyTd',
  inheritAttrs: false,
  props: {
    /** 表体注入上下文 */
    ctx: { type: Object, required: true },
    /** 当前业务数据行 */
    row: { type: Object, required: true },
    /** 当前叶子列配置 */
    column: { type: Object, required: true },
    /** 窗口内渲染行索引 */
    rowIndex: { type: Number, required: true },
    /** 视窗内列索引 */
    columnIndex: { type: Number, required: true },
    /** 列稳定键 */
    columnKey: { required: true },
    /** 完整数据视图零基索引 */
    dataIndex: { type: Number, required: true },
    /** 行标识 */
    rowId: { required: true },
    /** 自当前行起剩余可视行数（合并跨度） */
    remaining: { type: Number, required: true },
    /** 行选择回调 */
    onSelect: { type: Function, required: true },
    /** 粘性表头纵向偏移 */
    stickyTop: { default: null },
  },
  setup(props) {
    return () => {
      const {
        ctx,
        row,
        column,
        rowIndex,
        columnIndex,
        columnKey,
        dataIndex,
        rowId,
        remaining,
        onSelect,
        stickyTop,
      } = props;

      if (column[VIRTUAL_SPACER]) {
        return (
          <td
            class="clarity-xtable--body-cell clarity-xtable--body-cell-spacer"
            style={{ padding: 0, border: 'none' }}
            {...gridSpacerAttrs()}
          />
        );
      }

      const resolved = resolveTdFragmentSpan({
        ctx,
        row,
        column,
        rowIndex,
        columnIndex,
        dataIndex,
        remaining,
      });

      if (!resolved) return null;

      const { rowspan, colspan, fragment } = resolved;

      const owner = resolveFragmentOwner({
        fragment,
        ctx,
        row,
        column,
        rowId,
        columnKey,
      });

      const isSpecialColumn = owner.column[IS_SPECIAL_TYPE] === true;

      if (!isSpecialColumn && (rowspan === 0 || colspan === 0)) return null;

      const { state, renderRowIndex, effectiveRowIndex } = resolveTdCellState({
        ctx,
        row: owner.row,
        column: owner.column,
        rowIndex,
        columnIndex,
        columnKey: owner.columnKey,
        dataIndex,
        fragment,
      });

      const { cls, style } = resolveTdClassAndStyle({
        ctx,
        column: owner.column,
        columnKey: owner.columnKey,
        isFixed: column[IS_FIXED] ?? false,
        fixedDir: column[FIXED_DIR],
        row: owner.row,
        rowIndex: effectiveRowIndex,
        columnIndex,
        stickyTop,
      });

      if (fragment && column[IS_FIXED] && column[FIXED_DIR]) {
        style[column[FIXED_DIR]] =
          `var(${fixedStickyVar(column[FIXED_DIR], columnKey)})`;
      }

      const {
        style: extraStyle,
        class: extraClass,
        ...attrs
      } = resolveCellProps({
        row: owner.row,
        column: owner.column,
        rowIndex: effectiveRowIndex,
        columnIndex:
          owner.column[COLUMN_INDEX] ?? fragment?.column ?? columnIndex,
        tableCellProps: ctx.shell.props.cellProps,
        columnCellProps: owner.column.cellProps,
      });

      const nav =
        pickNav(ctx).cellNav?.attrs(dataIndex, [owner.columnKey], fragment) ??
        {};

      const { colSpan, rowSpan } = resolveGridSpanAttrs(
        isSpecialColumn,
        fragment,
        rowspan,
        colspan,
      );

      const cellContent = renderCellContent({
        ctx,
        row: owner.row,
        column: owner.column,
        rowIndex: renderRowIndex,
        dataIndex: effectiveRowIndex,
        onSelect,
        columnIndex,
        columnKey: owner.columnKey,
      });

      const ellipsisProps = ctx.layout.bodyEllipsisPropsCache?.value?.get(
        owner.columnKey,
      );

      return (
        <td
          {...{
            [VIRTUAL_COL_KEY_ATTR]: owner.columnKey,
            [VIRTUAL_SPAN_ROW_ATTR]: fragment?.row,
          }}
          data-v-owner-row-key={fragment ? owner.rowId : undefined}
          data-v-span-end-row={fragment?.endRow}
          data-v-span-col={fragment?.column}
          data-v-span-end-col={fragment?.endColumn}
          data-v-fragment-col={fragment?.firstColumn}
          data-v-fragment-end-col={fragment?.lastColumn}
          class={resolveBodyTdClass({
            cls,
            extraClass,
            focused: nav.focused,
            cellFocus: ctx.shell.props.cellFocus,
            stateClass: state.class,
            cellContent,
            ellipsis: ellipsisProps?.ellipsis,
          })}
          rowspan={isSpecialColumn ? 1 : rowspan}
          colspan={isSpecialColumn ? 1 : colspan}
          style={[style, extraStyle]}
          {...attrs}
          {...gridCellAttrs({
            columnIndex: ariaColIndex(owner.column) ?? columnIndex + 1,
            colSpan,
            rowSpan,
            selected: state.selected || undefined,
            rowHeader: owner.column.type === INDEX_KEY,
          })}
          tabindex={nav.tabindex}
        >
          {cellContent}
        </td>
      );
    };
  },
};

export default BodyTd;

export { renderDragCell };
