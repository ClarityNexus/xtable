import { computed } from 'vue';
import { A11yTag, getColumnKey, getPropValue } from '@claritynexus/shared';
import { toHeaderRowScope } from '../utils/header';
import { VIRTUAL_SPACER_WIDTH } from '../constants/column';
import { useRootSurfaceSlice } from '../hooks/use-pipeline-context';
import { toPxWidth } from '../utils/column-width';
import {
  gridSpacerAttrs,
  gridTableAttrs,
  gridRowGroupAttrs,
} from '../utils/grid-aria';
import { closestTableCell, resolveColumnKey } from '../utils/cell';
import TableColgroup from './colgroup';
import HeaderTh from './header-th';

export default {
  name: 'TableHeader',
  inheritAttrs: false,
  props: {
    /**
     * 保存或清理表头滚动容器引用（优先 root.surface）
     * @param {HTMLElement|null} el - 表头滚动容器，卸载时为 null
     */
    headerRef: { type: Function, default: null },
    /** 是否渲染表头行（优先 root.surface） */
    showHeader: { type: Boolean, default: undefined },
    /**
     * 当前视窗渲染的列配置，内部 Symbol 保存列键、固定状态和虚拟占位宽度
     * @type {Array<{
     *   prop?: string,
     *   key?: string,
     *   type?: string,
     *   width?: number|string,
     *   minWidth?: number|string,
     *   maxWidth?: number|string,
     *   fixed?: boolean|'left'|'right',
     *   children?: Array<object>,
     *   [key: string]: *
     * }>}
     */
    renderColumns: { type: Array, required: true },
    /**
     * 按层级组织的表头单元格描述，col 保留业务及插件列配置，另含内部 Symbol 元数据
     * @type {Array<Array<{
     *   col: object,
     *   rowspan: number,
     *   colspan: number,
     *   level: number
     * }>>}
     */
    headerRenderRows: { type: Array, required: true },
    /** 当前渲染表格使用的 CSS 宽度 */
    visibleTableWidth: { type: String, default: undefined },
    /** 全部列的总像素宽度，用于撑开表头内容 */
    totalColumnWidth: { type: Number, required: true },
    /** 虚拟占位单元格之前的左侧固定列数量 */
    leftFixedCount: { type: Number, default: 0 },
    /**
     * 横向虚拟滚动占位列，宽度与占位标记分别存于内部 Symbol 字段
     * @type {{[key: symbol]: number|boolean}|null}
     */
    spacerCol: { type: Object, default: null },
    /**
     * 按动态列键保存的布局宽度
     * @type {{[columnKey: string]: number}|null}
     */
    layoutWidths: { type: Object, default: null },
    /**
     * 设置表头行类名
     * @param {{
     *   row: Array<object>,
     *   rowIndex: number
     * }} scope - 表头行作用域
     * @param {Array<object>} scope.row - 当前表头行的单元格描述列表
     * @param {number} scope.rowIndex - 表头行零基索引
     */
    headerRowClassName: { type: [String, Function], default: undefined },
    /**
     * 设置表头行样式
     * @type {import('vue').CSSProperties|Function|undefined}
     * @param {{
     *   row: Array<object>,
     *   rowIndex: number
     * }} scope - 表头行作用域
     * @param {Array<object>} scope.row - 当前表头行的单元格描述列表
     * @param {number} scope.rowIndex - 表头行零基索引
     */
    headerRowStyle: { type: [Object, Function], default: undefined },
    /** 表头区域高度，数字按像素处理（优先 root.surface） */
    headerHeight: { type: [Number, String], default: undefined },
    /**
     * 处理表头容器滚动（优先 root.surface）
     * @param {Event} event - 原始滚动事件
     */
    onHeaderScroll: { type: Function, default: null },
    /**
     * 处理命中列的表头点击（优先 root.surface）
     * @param {object} column - 点击的表头列配置
     * @param {MouseEvent} event - 原始点击事件
     */
    onHeaderClick: { type: Function, default: null },
    /**
     * 处理命中列的表头右键操作（优先 root.surface）
     * @param {object} column - 右键命中的表头列配置
     * @param {MouseEvent} event - 原始右键事件
     */
    onHeaderContextmenu: { type: Function, default: null },
  },
  setup(props) {
    // --- 状态 ---
    const { surface, readSurface } = useRootSurfaceSlice('header', props);

    const headerColumnMap = new Map();

    // --- 派生 ---
    const headerWrapperStyle = computed(() => {
      const height = readSurface('headerHeight');

      return height != null ? { height: toPxWidth(height) } : undefined;
    });

    // --- 方法 ---
    /**
     * 从事件目标最近的表头单元格标识定位列配置
     * @param {MouseEvent} e - 表头鼠标事件
     * @returns {{
     *   prop?: string,
     *   key?: string,
     *   label?: string|object,
     *   children?: Array<object>,
     *   [key: string]: *
     * }|null} 命中的列配置，保留业务及插件扩展字段，未命中时为 null
     */
    function getColumnFromThEvent(e) {
      const thEl = closestTableCell(e.target);

      if (!thEl) return null;

      return headerColumnMap.get(resolveColumnKey(thEl)) ?? null;
    }

    /**
     * 定位点击的表头列并转发表头点击事件
     * @param {MouseEvent} e - 表头点击事件
     */
    function handleTheadClick(e) {
      const col = getColumnFromThEvent(e);

      if (col) readSurface('onHeaderClick')?.(col, e);
    }

    /**
     * 定位右键命中的表头列并转发上下文菜单事件
     * @param {MouseEvent} e - 表头右键事件
     */
    function handleTheadContextmenu(e) {
      const col = getColumnFromThEvent(e);

      if (col) readSurface('onHeaderContextmenu')?.(col, e);
    }

    /**
     * 渲染一行表头单元格，并在首行左固定列后插入虚拟占位单元格
     * @param {Array<{
     *   col: object,
     *   rowspan: number,
     *   colspan: number
     * }>} row - 表头行描述列表，col 保留业务及插件列扩展字段
     * @param {number} rowIndex - 表头行索引
     * @returns {Array<import('vue').VNode>} 表头单元格节点列表
     */
    function renderHeaderCells(row, rowIndex) {
      const cells = row.map(({ col, rowspan: rs, colspan: cs }, ci) => {
        const columnKey = getColumnKey(col, ci);

        headerColumnMap.set(columnKey, col);

        return (
          <HeaderTh
            key={columnKey}
            row={row}
            col={col}
            rowIndex={rowIndex}
            columnIndex={ci}
            rowspan={rs}
            colspan={cs}
          />
        );
      });

      if (rowIndex === 0 && props.spacerCol) {
        const spacerTh = (
          <th
            key="__spacer__"
            class="clarity-xtable--header-cell clarity-xtable--header-cell-spacer"
            rowspan={
              props.headerRenderRows.length > 1
                ? props.headerRenderRows.length
                : undefined
            }
            style={{
              width: `${props.spacerCol[VIRTUAL_SPACER_WIDTH]}px`,
              padding: 0,
              border: 'none',
              background: 'var(--clarity-xtable-header-bg)',
            }}
            aria-hidden="true"
            {...gridSpacerAttrs()}
          />
        );

        cells.splice(props.leftFixedCount, 0, spacerTh);
      }

      return cells;
    }

    return () => {
      const showHeader = readSurface('showHeader') !== false;

      const setHeaderRef =
        props.headerRef ?? surface?.setHeaderRef ?? undefined;

      return (
        <div
          ref={setHeaderRef}
          class={[
            'clarity-xtable--header-wrapper',
            {
              'clarity-xtable--header-bordered': showHeader,
              'clarity-xtable--header-multi': props.headerRenderRows.length > 1,
            },
          ]}
          style={headerWrapperStyle.value}
          onScrollPassive={readSurface('onHeaderScroll')}
        >
          <div
            class="clarity-xtable--header-inner"
            style={{ width: `${props.totalColumnWidth}px` }}
          >
            <table
              class="clarity-xtable--header-table"
              style={{
                tableLayout: 'fixed',
                width: props.visibleTableWidth,
              }}
              {...gridTableAttrs()}
            >
              <TableColgroup
                columns={props.renderColumns}
                layoutWidths={props.layoutWidths}
              />
              {showHeader && (
                <A11yTag
                  tag="thead"
                  {...gridRowGroupAttrs()}
                  onClick={handleTheadClick}
                  onContextmenu={handleTheadContextmenu}
                >
                  {props.headerRenderRows.map((row, rowIndex) => {
                    const headerRowScope = toHeaderRowScope(rowIndex);

                    const customRowClass = getPropValue(
                      readSurface('headerRowClassName'),
                      headerRowScope,
                    );

                    const customRowStyle = getPropValue(
                      readSurface('headerRowStyle'),
                      headerRowScope,
                    );

                    // 以层级作稳定行键；无 level 时回退索引（单行表头）
                    const rowKey = `header-row-${row[0]?.level ?? rowIndex}`;

                    return (
                      <tr
                        key={rowKey}
                        class={['clarity-xtable--header-row', customRowClass]}
                        style={customRowStyle || undefined}
                        role="row"
                        aria-rowindex={rowIndex + 1}
                      >
                        {renderHeaderCells(row, rowIndex)}
                      </tr>
                    );
                  })}
                </A11yTag>
              )}
            </table>
          </div>
        </div>
      );
    };
  },
};
