import { onMounted, onBeforeUnmount } from 'vue';
import {
  getPropValue,
  isRowMarkedEditable,
  getRowLevel,
  isGroupRow,
  isGroupFooter,
  VIRTUAL_INDEX_ATTR,
  VIRTUAL_ROW_KEY_ATTR,
} from '@claritynexus/shared';
import { getRowId, rowStyleWithHeight } from '../utils/row';
import { treeExpanded } from '../utils/tree';
import { gridRowAttrs } from '../utils/grid-aria';
import { useInjectedBodyCtx } from '../hooks/use-injected-body-ctx';
import { pickSelection, withSpanWindow } from '../utils/body-ctx';
import BodyTd from './body-td';
import { renderGroupRow } from './body-group-row';

/**
 * 是否为当前高亮行（currentRowKey 优先，否则比对 currentRow）
 * @param {object} ctx - 表体行注入上下文
 * @param {object|null} selection - 选择领域 inject
 * @param {string} rowId - 当前行标识
 * @returns {boolean} 是否当前行
 */
function resolveIsCurrentRow(ctx, selection, rowId) {
  if (!ctx.shell.props.highlightCurrentRow) return false;

  if (ctx.shell.props.currentRowKey != null)
    return rowId === ctx.shell.props.currentRowKey;

  const currentRow = selection?.currentRow ?? ctx.selection.currentRow;

  return (
    currentRow?.value != null &&
    rowId === getRowId(currentRow.value, ctx.shell.props.rowKey)
  );
}

/**
 * 组装表体行 class（冻结 / 斑马纹 / 编辑 / 当前行 / 自定义）
 * @param {object} options - 行渲染参数
 * @param {object} options.props - BodyRow props
 * @param {object} options.ctx - 表体注入上下文
 * @param {number} options.dataIndex - 数据视图索引
 * @param {boolean} options.isCurrentRow - 是否当前行
 * @param {string} [options.customRowClass] - 自定义 class
 * @param {object} options.row - 当前行
 * @param {string|number} options.rowId - 当前行标识
 * @returns {string} class 字符串
 */
function buildBodyRowClasses({
  props,
  ctx,
  dataIndex,
  isCurrentRow,
  customRowClass,
  row,
  rowId,
}) {
  let classes = 'clarity-xtable--row';

  if (props.frozen) classes += ' clarity-xtable--row-frozen';

  if (props.frozenEdge) classes += ' clarity-xtable--row-frozen-edge';

  if (ctx.shell.props.stripe && dataIndex % 2 !== 0)
    classes += ' clarity-xtable--row-stripe';

  if (isRowMarkedEditable(row)) classes += ' clarity-xtable--row-editable';

  if (isCurrentRow) classes += ' clarity-xtable--row-current';

  // 受控 hoverKey：由渲染绑定 class；非受控仍由 useBodyEvents 直写 classList
  if (
    ctx.shell.props.hoverKey !== undefined &&
    String(rowId) === String(ctx.shell.props.hoverKey)
  ) {
    classes += ' clarity-xtable--row-hover';
  }

  if (customRowClass) classes += ` ${customRowClass}`;

  return classes;
}

/**
 * 解析行选中态：有复选列时读 checkedKeySet，否则比对 currentRow
 * @param {object} ctx - 表体注入上下文
 * @param {object|null} selection - 选择领域 inject
 * @param {string} rowId - 当前行标识
 * @returns {boolean} 是否选中
 */
function resolveRowSelected(ctx, selection, rowId) {
  const bag = selection || ctx;

  if (bag.hasCheckboxColumn?.value) {
    return bag.checkedKeySet?.value.has(String(rowId)) ?? false;
  }

  return rowId === getRowId(bag.currentRow?.value, ctx.shell.props.rowKey);
}

export default {
  name: 'BodyRow',
  inheritAttrs: false,
  props: {
    /**
     * 当前业务行、分组标题行或分组尾行，业务字段由调用方模型决定
     * @type {object}
     */
    row: { type: Object, required: true },
    /** 当前行在渲染列表中的零基索引 */
    rowIndex: { type: Number, required: true },
    /** 当前行在展示数据列表中的零基索引 */
    dataIndex: { type: Number, required: true },
    /** 当前渲染列表的行数，用于限制合并单元格行跨度 */
    rowCount: { type: Number, required: true },
    /** 是否观察行尺寸；粘性分组行关闭，避免污染虚滚行高 */
    measure: { type: Boolean, default: true },
    /** 是否使用冻结区合并视窗；与 measure 解耦（粘性行可关闭测量但不走冻结 span） */
    frozen: { type: Boolean, default: false },
    /** 冻结行单元格 sticky top（像素）；非冻结行为 null */
    stickyTop: { type: Number, default: null },
    /** 是否为冻结块最后一行（绘制底部分隔） */
    frozenEdge: { type: Boolean, default: false },
  },
  setup(props) {
    const ctx = useInjectedBodyCtx();

    const selection = pickSelection(ctx);

    // --- 状态 ---
    let rowEl = null;

    // --- 方法 ---
    /**
     * 绑定行根节点，供尺寸观察使用
     * @param {HTMLElement|null} el - 行 DOM
     */
    function setRowRef(el) {
      rowEl = el;
    }

    /**
     * 将复选框状态转交给表体行选择能力
     * @param {object} row - 选择目标行
     * @param {boolean} checked - 新选中状态
     * @param {Event} event - 原始选择事件
     */
    function handleSelect(row, checked, event) {
      selection.onRowCheck?.(row, {
        selected: checked,
        event,
      });
    }

    /**
     * 挂载后按配置开始观察当前行元素尺寸
     */
    function handleMounted() {
      if (props.measure) ctx.layout.observeRowElement?.(rowEl);
    }

    /**
     * 卸载前按配置解除当前行元素尺寸观察
     */
    function handleBeforeUnmount() {
      if (props.measure) ctx.layout.unobserveRowElement?.(rowEl);
    }

    // --- 生命周期 ---
    onMounted(handleMounted);

    onBeforeUnmount(handleBeforeUnmount);

    return () => {
      const { row, rowIndex, dataIndex, rowCount } = props;

      const rowId = getRowId(row, ctx.shell.props.rowKey);

      // rowIndex 取数据视图索引（虚滚下为 dataIndex）
      const customRowClass = getPropValue(ctx.shell.props.rowClassName, {
        row,
        rowIndex: dataIndex,
      });

      const customRowStyle = getPropValue(ctx.shell.props.rowStyle, {
        row,
        rowIndex: dataIndex,
      });

      // 与 rowClassName / rowStyle 一致：虚滚下传数据视图索引
      const extraRowAttrs =
        getPropValue(ctx.shell.props.rowProps, row, dataIndex) || {};

      if (isGroupRow(row) || isGroupFooter(row)) {
        return renderGroupRow({
          ctx,
          row,
          rowId,
          dataIndex,
          customRowStyle,
          extraRowAttrs,
          customRowClass,
        });
      }

      const isCurrentRow = resolveIsCurrentRow(ctx, selection, rowId);

      const remaining = rowCount - rowIndex;

      const cellCtx = props.frozen
        ? withSpanWindow(ctx, ctx.layout.frozenSpanWindow)
        : ctx;

      const head =
        ctx.shell.props.showHeader === false
          ? 0
          : ctx.layout.headerRenderRows?.value.length || 0;

      const expandBefore =
        ctx.expand.expandedBeforePrefix?.value?.[dataIndex] ?? 0;

      const classes = buildBodyRowClasses({
        props,
        ctx,
        dataIndex,
        isCurrentRow,
        customRowClass,
        row,
        rowId,
      });

      const isSelected = resolveRowSelected(ctx, selection, rowId);

      return (
        <tr
          ref={setRowRef}
          key={rowId}
          class={classes}
          {...{
            [VIRTUAL_INDEX_ATTR]: dataIndex,
            [VIRTUAL_ROW_KEY_ATTR]: rowId,
          }}
          style={rowStyleWithHeight(
            ctx.layout.rowHeights?.value?.[rowId],
            customRowStyle,
          )}
          {...gridRowAttrs({
            rowIndex: head + dataIndex + 1 + expandBefore,
            selected: ctx.shell.props.rowSelection ? isSelected : undefined,
            level: ctx.expand.isTreeMode?.value
              ? getRowLevel(row) + 1
              : undefined,
            current: isCurrentRow || undefined,
            expanded: treeExpanded({
              row,
              isTreeMode: ctx.expand.isTreeMode?.value,
              childrenKey: ctx.expand.childrenKey?.value,
              hasChildrenKey: ctx.expand.hasChildrenKey?.value,
              expandedKeys: ctx.expand.expandedKeysSet?.value,
              rowKey: ctx.shell.props.rowKey,
            }),
          })}
          {...extraRowAttrs}
        >
          {ctx.layout.viewportLeafColumns.value.map((column, columnIndex) => (
            <BodyTd
              key={ctx.layout.columnKeys.value[columnIndex]}
              ctx={cellCtx}
              row={row}
              column={column}
              rowIndex={rowIndex}
              columnIndex={columnIndex}
              columnKey={ctx.layout.columnKeys.value[columnIndex]}
              dataIndex={dataIndex}
              rowId={rowId}
              remaining={remaining}
              onSelect={handleSelect}
              stickyTop={props.stickyTop}
            />
          ))}
        </tr>
      );
    };
  },
};
