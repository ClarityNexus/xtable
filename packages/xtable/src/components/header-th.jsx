import { inject } from 'vue';
import {
  CHECKBOX_KEY,
  getColumnKey,
  VIRTUAL_COL_KEY_ATTR,
} from '@claritynexus/shared';
import { FIXED_DIR, IS_FIXED, LEAF_COLUMNS } from '../constants/column';
import { HEADER_TH_KEY } from '../constants/inject';
import { isColumnSortable } from '../utils/column-capability';
import { gridColumnHeaderAttrs, ariaSortValue } from '../utils/grid-aria';
import {
  resolveColumnEdgeLeaf,
  resolveThClassAndStyle,
} from '../utils/header-th-decor';
import {
  renderThContent,
  renderThAffordance,
  renderThSortIcon,
  renderThFilterNode,
} from './header-th-content';

/**
 * 为允许调整宽度的列渲染拖拽与双击适配手柄
 * @param {{
 *   interaction: {
 *     onThResizeStart: Function,
 *     onThResizeFit: Function
 *   }
 * }} ctx - 表头结构化领域袋
 * @param {{
 *   resizable?: boolean,
 *   [key: string]: unknown
 * }} column - 列宽调整开关与透传配置
 * @returns {import('vue').VNode|null} 列宽手柄，禁用调整时为 null
 */
function renderThResizeHandle(ctx, column) {
  if (column.resizable === false) return null;

  const { interaction } = ctx;

  /**
   * 单击按下时启动列宽拖拽，多次点击时阻止误启动
   * @param {MouseEvent} e - 手柄按下事件
   */
  function onResizeMousedown(e) {
    if (e.detail > 1) {
      e.preventDefault();
      e.stopPropagation();

      return;
    }

    const th = e.currentTarget.closest('th');

    interaction.onThResizeStart({ event: e, column, thEl: th });
  }

  /**
   * 阻止双击冒泡并请求按内容适配当前列宽
   * @param {MouseEvent} e - 手柄双击事件
   */
  function onResizeDblclick(e) {
    e.preventDefault();
    e.stopPropagation();
    interaction.onThResizeFit({ column });
  }

  return (
    <button
      type="button"
      class="clarity-xtable--column-resize-handle"
      aria-label="拖拽调整列宽，双击自适应"
      onMousedown={onResizeMousedown}
      onDblclick={onResizeDblclick}
    />
  );
}

export default {
  name: 'HeaderTh',
  inheritAttrs: false,
  props: {
    /**
     * 当前表头行的单元格描述，col 保留业务及插件配置，另含内部 Symbol 元数据
     * @type {Array<{
     *   col: object,
     *   rowspan: number,
     *   colspan: number,
     *   level: number
     * }>}
     */
    row: { type: Array, required: true },
    /**
     * 表头列配置，内部 Symbol 保存列键、叶子列、可见宽度及固定状态
     * @type {{
     *   prop?: string,
     *   key?: string,
     *   type?: string,
     *   label?: string|{
     *     title?: string,
     *     name?: string
     *   },
     *   children?: Array<object>,
     *   width?: number|string,
     *   minWidth?: number|string,
     *   maxWidth?: number|string,
     *   fixed?: boolean|'left'|'right',
     *   align?: string,
     *   headerAlign?: string,
     *   resizable?: boolean,
     *   sortable?: boolean|string,
     *   sorter?: boolean|Function|object,
     *   sortOrder?: string|null,
     *   renderHeader?: Function,
     *   render?: Function,
     *   renderSorter?: Function,
     *   renderSorterIcon?: Function,
     *   filterable?: boolean,
     *   filterOptions?: Array<{
     *     label: import('vue').VNodeChild,
     *     value: *
     *   }>,
     *   filterOptionValues?: Array<*>,
     *   filterOptionValue?: *,
     *   renderFilterMenu?: Function,
     *   renderFilterIcon?: Function,
     *   labelClassName?: string|Function,
     *   [key: string]: *
     * }}
     */
    col: { type: Object, required: true },
    /** 当前表头行的零基索引 */
    rowIndex: { type: Number, required: true },
    /** 单元格在当前表头行中的零基索引 */
    columnIndex: { type: Number, required: true },
    /** 表头单元格跨越的行数 */
    rowspan: { type: Number, default: 1 },
    /** 表头单元格跨越的列数 */
    colspan: { type: Number, default: 1 },
  },
  setup(props) {
    const ctx = inject(HEADER_TH_KEY);

    return () => {
      const { row, col, rowIndex, columnIndex, rowspan, colspan } = props;

      const isFixed = col[IS_FIXED] ?? false;

      const fixedDir = col[FIXED_DIR];

      const columnKey = getColumnKey(col, columnIndex);

      let fixedOffsetKey = columnKey;

      if (isFixed && col.children?.length) {
        const edgeLeaf = resolveColumnEdgeLeaf(col, fixedDir);

        if (edgeLeaf) {
          fixedOffsetKey = getColumnKey(edgeLeaf, columnIndex);
        }
      }

      const { cls, style } = resolveThClassAndStyle({
        ctx,
        row,
        col,
        rowIndex,
        columnIndex,
        columnKey,
        fixedOffsetKey,
        isFixed,
        fixedDir,
      });

      const leaf = col[LEAF_COLUMNS]?.[0] || col;

      return (
        <th
          key={columnKey}
          {...{ [VIRTUAL_COL_KEY_ATTR]: columnKey }}
          data-v-col-resizable={leaf.resizable !== false}
          class={cls}
          rowspan={rowspan > 1 ? rowspan : undefined}
          colspan={colspan > 1 ? colspan : undefined}
          style={style}
          {...gridColumnHeaderAttrs(leaf, {
            colSpan: colspan,
            rowSpan: rowspan,
            sort: isColumnSortable(col)
              ? ariaSortValue(ctx.interaction.getColumnSortOrder(col))
              : undefined,
          })}
        >
          <div
            class={[
              'clarity-xtable--cell-content',
              {
                'clarity-xtable--cell-selection': col.type === CHECKBOX_KEY,
              },
            ]}
          >
            {renderThAffordance(ctx, col)}
            {renderThContent(ctx, col, columnIndex, columnKey)}
            {renderThSortIcon(ctx, col)}
            {renderThFilterNode(ctx, col)}
          </div>
          {renderThResizeHandle(ctx, col)}
        </th>
      );
    };
  },
};
