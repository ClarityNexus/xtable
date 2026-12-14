import { ref, inject, Fragment, computed } from 'vue';
import {
  Empty,
  Scrollbar,
  A11yTag,
  SelectionFrame,
} from '@claritynexus/shared';
import {
  BODY_LAYOUT_KEY,
  BODY_SHELL_KEY,
  BODY_NAV_KEY,
} from '../constants/inject';
import { DEFAULT_ROW_HEIGHT } from '../constants/layout';
import { useRootSurfaceSlice } from '../hooks/use-pipeline-context';
import { fixedOffsetStyle } from '../utils/column-fixed';
import { gridRowGroupAttrs, gridTableAttrs } from '../utils/grid-aria';
import TableColgroup from './colgroup';
import BodyRow from './body-row';
import BodyExpandRow from './body-expand-row';
import BodySummary from './body-summary';

/** 自定义滚动条测量表体内容尺寸时使用的选择器 */
const SCROLLBAR_CONTENT_SELECTORS = [
  '.clarity-xtable--body-inner',
  '.clarity-xtable--body-table tbody',
];

/**
 * 按已测行高累计冻结行 sticky top
 * @param {Array<object>} frozenRows - 冻结行
 * @param {(row: object) => string|number} getKey - 行键
 * @param {Record<string, number>|null|undefined} rowHeights - 行高映射
 * @returns {Array<number>} 各冻结行 top 像素
 */
function frozenStickyTops(frozenRows, getKey, rowHeights) {
  const tops = [];

  let top = 0;

  for (let index = 0; index < frozenRows.length; index += 1) {
    tops.push(top);
    const key = String(getKey(frozenRows[index]));

    top += rowHeights?.[key] ?? DEFAULT_ROW_HEIGHT;
  }

  return tops;
}

/**
 * 将有效的活动行列位置转换为单单元格焦点框描述
 * @param {boolean} cellFocus - 单元格焦点显示开关
 * @param {{
 *   activeRow?: import('vue').Ref<number>,
 *   activeColumnKey?: import('vue').Ref<string|null>
 * }|null|undefined} cellNav - 单元格导航状态
 * @returns {{
 *   rowStart: number,
 *   rowEnd: number,
 *   keys: Array<string>,
 *   focusOnly: true
 * }|null} 焦点框范围，禁用或无有效焦点时为 null
 */
function focusFrameBox(cellFocus, cellNav) {
  if (cellFocus === false) return null;

  const row = cellNav?.activeRow?.value;

  const key = cellNav?.activeColumnKey?.value;

  if (typeof row !== 'number' || row < 0 || !key) return null;

  return { rowStart: row, rowEnd: row, keys: [key], focusOnly: true };
}

/** 渲染当前视窗的数据行与展开行，并委托表体交互事件 */
const TableBodyRows = {
  name: 'TableBodyRows',
  inheritAttrs: false,
  props: {
    /**
     * 当前渲染的业务行或分组行列表，业务字段由调用方模型决定
     * @type {Array<object>}
     */
    list: { type: Array, required: true },
    /** 渲染切片起点（含冻结钉住前缀；非虚滚原始 startY） */
    listStartY: { type: Number, default: 0 },
    /**
     * 已展开行标识集合，null 表示没有展开状态
     * @type {Set<string|number>|null}
     */
    expandedKeysSet: { type: Object, default: null },
    /**
     * 读取数据行的唯一标识
     * @param {object} row - 当前数据行或分组行
     */
    getKey: { type: Function, required: true },
    /**
     * 处理表体冒泡的鼠标移入事件
     * @param {MouseEvent} event - 原始鼠标移入事件
     */
    onTbodyMouseover: { type: Function, required: true },
    /**
     * 处理鼠标进入表体
     * @param {MouseEvent} event - 原始鼠标进入事件
     */
    onTbodyMouseenter: { type: Function, required: true },
    /**
     * 处理鼠标离开表体
     * @param {MouseEvent} event - 原始鼠标离开事件
     */
    onTbodyMouseleave: { type: Function, required: true },
    /**
     * 处理表体委托的点击事件
     * @param {MouseEvent} event - 原始点击事件
     */
    onTbodyClick: { type: Function, required: true },
    /**
     * 处理表体委托的双击事件
     * @param {MouseEvent} event - 原始双击事件
     */
    onTbodyDblclick: { type: Function, required: true },
    /**
     * 处理表体委托的右键事件
     * @param {MouseEvent} event - 原始右键事件
     */
    onTbodyContextmenu: { type: Function, required: true },
    /**
     * 处理表体委托的失焦事件
     * @param {FocusEvent} event - 原始失焦事件
     */
    onTbodyFocusout: { type: Function, required: true },
    /**
     * 同表顶部 sticky 冻结行，字段由调用方模型决定
     * @type {Array<object>}
     */
    frozenRows: { type: Array, default: () => [] },
  },
  setup(props) {
    const layout = inject(BODY_LAYOUT_KEY);

    return () => {
      const { frozenRows } = props;

      const frozenCount = frozenRows.length;

      const stickyTops = frozenStickyTops(
        frozenRows,
        props.getKey,
        layout?.rowHeights?.value,
      );

      const bodyRowCount = frozenCount + props.list.length;

      return (
        <A11yTag
          tag="tbody"
          {...gridRowGroupAttrs()}
          onMouseover={props.onTbodyMouseover}
          onMouseenter={props.onTbodyMouseenter}
          onMouseleave={props.onTbodyMouseleave}
          onClick={props.onTbodyClick}
          onDblclick={props.onTbodyDblclick}
          onContextmenu={props.onTbodyContextmenu}
          onFocusout={props.onTbodyFocusout}
        >
          {frozenRows.map((row, index) => (
            <BodyRow
              key={`frozen-${props.getKey(row)}`}
              row={row}
              rowIndex={index}
              dataIndex={index}
              rowCount={bodyRowCount}
              frozen
              frozenEdge={index === frozenCount - 1}
              stickyTop={stickyTops[index]}
            />
          ))}

          {props.list.map((row, index) => {
            const dataIndex = props.listStartY + index;

            if (dataIndex < frozenCount) return null;

            const key = props.getKey(row);

            return (
              <Fragment key={key}>
                <BodyRow
                  row={row}
                  rowIndex={frozenCount + index}
                  dataIndex={dataIndex}
                  rowCount={bodyRowCount}
                />
                {props.expandedKeysSet?.has(key) && (
                  <BodyExpandRow
                    row={row}
                    rowIndex={frozenCount + index}
                    dataIndex={dataIndex}
                  />
                )}
              </Fragment>
            );
          })}
        </A11yTag>
      );
    };
  },
};

export default {
  name: 'TableBody',
  inheritAttrs: false,
  props: {
    /**
     * 保存或清理表体滚动容器引用
     * @param {HTMLElement|null} el - 表体滚动容器，卸载时为 null
     */
    bodyWrapperRef: { type: Function, default: null },
    /**
     * 当前视窗列配置，内部 Symbol 保存列键、固定状态和虚拟占位宽度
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
    /** 当前渲染表格使用的 CSS 宽度 */
    visibleTableWidth: { type: String, default: undefined },
    /** 全部列的总像素宽度，用于撑开滚动内容 */
    totalColumnWidth: { type: Number, required: true },
    /**
     * 按动态列键保存的布局宽度
     * @type {{[columnKey: string]: number}|null}
     */
    layoutWidths: { type: Object, default: null },
    /**
     * 当前视窗业务行或分组行，业务字段由调用方模型决定
     * @type {Array<object>}
     */
    list: { type: Array, required: true },
    /** 渲染切片起点（含冻结钉住前缀；非虚滚原始 startY） */
    listStartY: { type: Number, default: 0 },
    /**
     * 参与汇总计算的业务数据行，字段由调用方模型及聚合列决定
     * @type {Array<object>}
     */
    /** 汇总数据（优先 root.surface） */
    summaryData: { type: Array, default: null },
    /**
     * 已展开行标识集合；未传时读 root.surface（null 表示没有展开状态）
     * @type {Set<string|number>|null}
     */
    expandedKeysSet: { type: Object, default: undefined },
    /**
     * 当前视窗上方最近的分组标题行，分组键与聚合经 row-meta helpers 旁路读取
     * @type {object|null}
     */
    stickyGroupRow: { type: Object, default: null },
    /** 是否渲染汇总行（优先 root.surface） */
    showSummary: { type: Boolean, default: undefined },
    /** 汇总行显示在表体顶部或底部（优先 root.surface） */
    summaryPlacement: { type: String, default: undefined },
    /** 默认空状态的提示文本（优先 root.surface） */
    emptyText: { type: String, default: undefined },
    /** 是否启用无限滚动加载提示（优先 root.surface） */
    infiniteScroll: { type: Boolean, default: undefined },
    /** 当前是否正在请求加载更多（优先 root.surface） */
    isLoadingMore: { type: Boolean, default: undefined },
    /** 无限加载进行中的默认提示文本（优先 root.surface） */
    infiniteLoadingText: { type: String, default: undefined },
    /**
     * 按列键读取布局宽度（优先 root.surface）
     * @param {string} key - 待读取宽度的列标识
     */
    getLayoutWidth: { type: Function, default: null },
    /**
     * 读取数据行的唯一标识（优先 root.surface）
     * @param {object} row - 当前数据行或分组行
     */
    getKey: { type: Function, default: null },
    /**
     * 处理表体容器滚动（优先 root.surface）
     * @param {Event} event - 原始滚动事件
     */
    onBodyScroll: { type: Function, default: null },
    /**
     * 处理表体冒泡的鼠标移入事件（优先 root.surface）
     * @param {MouseEvent} event - 原始鼠标移入事件
     */
    onTbodyMouseover: { type: Function, default: null },
    /**
     * 处理鼠标进入表体（优先 root.surface）
     * @param {MouseEvent} event - 原始鼠标进入事件
     */
    onTbodyMouseenter: { type: Function, default: null },
    /**
     * 处理鼠标离开表体（优先 root.surface）
     * @param {MouseEvent} event - 原始鼠标离开事件
     */
    onTbodyMouseleave: { type: Function, default: null },
    /**
     * 处理表体委托的点击事件（优先 root.surface）
     * @param {MouseEvent} event - 原始点击事件
     */
    onTbodyClick: { type: Function, default: null },
    /**
     * 处理表体委托的双击事件（优先 root.surface）
     * @param {MouseEvent} event - 原始双击事件
     */
    onTbodyDblclick: { type: Function, default: null },
    /**
     * 处理表体委托的右键事件（优先 root.surface）
     * @param {MouseEvent} event - 原始右键事件
     */
    onTbodyContextmenu: { type: Function, default: null },
    /**
     * 处理表体委托的失焦事件（优先 root.surface）
     * @param {FocusEvent} event - 原始失焦事件
     */
    onTbodyFocusout: { type: Function, default: null },
    /** 是否将横向滚动条置于表体顶部（优先 root.surface） */
    reverseHorizontalScrollbar: { type: Boolean, default: undefined },
    /**
     * 同表顶部 sticky 冻结的业务行（优先 root.surface）
     * @type {Array<object>}
     */
    frozenRows: { type: Array, default: undefined },
  },
  slots: ['empty', 'append', 'loading'],
  setup(props, { slots }) {
    const layout = inject(BODY_LAYOUT_KEY);

    const shell = inject(BODY_SHELL_KEY);

    const nav = inject(BODY_NAV_KEY);

    const { surface, readSurface } = useRootSurfaceSlice('body', props);

    // --- 状态 ---
    const bodyScrollRef = ref(null);

    const outerRef = ref(null);

    const scrolledY = ref(false);

    // 缓存表体/汇总 table style，避免每次 render 新建对象触发无意义补丁
    // --- 派生 ---
    const tableStyle = computed(() => ({
      tableLayout: 'fixed',
      width: props.visibleTableWidth,
      ...fixedOffsetStyle(layout?.fixedOffsets.value),
    }));

    // --- 方法 ---
    /**
     * 同步纵向滚动阴影态，并转发表体滚动事件
     * @param {Event} event - 表体滚动事件
     */
    function handleScroll(event) {
      scrolledY.value = event.target.scrollTop > 1;
      readSurface('onBodyScroll')?.(event);
    }

    /**
     * 保存表体滚动引用，并同步给外部管线
     * @param {HTMLElement|null} el - 表体滚动容器
     */
    function syncRef(el) {
      bodyScrollRef.value = el;
      (props.bodyWrapperRef ?? surface?.setBodyWrapperRef)?.(el);
    }

    /**
     * 优先渲染用户空状态插槽，否则使用默认空状态组件
     * @returns {import('vue').VNode|Array<import('vue').VNode>} 空状态组件或插槽节点列表
     */
    function renderEmpty() {
      return slots.empty?.() ?? <Empty text={readSurface('emptyText')} />;
    }

    /**
     * 无限加载进行中时渲染加载插槽或默认提示
     * @returns {import('vue').VNode|null} 加载区域节点或 null
     */
    function renderInfiniteLoading() {
      if (!readSurface('infiniteScroll') || !readSurface('isLoadingMore'))
        return null;

      return (
        <div class="clarity-xtable--infinite-loading">
          {slots.loading?.() ?? readSurface('infiniteLoadingText')}
        </div>
      );
    }

    /**
     * 在配置的顶部或底部位置生成独立汇总表格
     * @param {string} placement - 当前请求的汇总位置
     * @returns {import('vue').VNode|null} 汇总表格，不匹配位置时为 null
     */
    function renderSummary(placement) {
      if (
        !readSurface('showSummary') ||
        readSurface('summaryPlacement') !== placement
      )
        return null;

      return (
        <table
          class={`clarity-xtable--summary clarity-xtable--summary-${placement}`}
          style={tableStyle.value}
          {...gridTableAttrs()}
        >
          <TableColgroup
            columns={props.renderColumns}
            layoutWidths={props.layoutWidths}
          />
          <tbody {...gridRowGroupAttrs()}>
            <BodySummary
              data={readSurface('summaryData') ?? props.summaryData}
              placement={placement}
            />
          </tbody>
        </table>
      );
    }

    /**
     * 优先渲染插件焦点覆盖层，否则使用共享单元格焦点框
     * @returns {*} 焦点覆盖节点
     */
    function renderSelectionFrame() {
      const focusBox = focusFrameBox(shell?.props?.cellFocus, nav?.cellNav);

      return (
        shell?.host?.runFirst?.('body.focusOverlay', {
          hostRef: outerRef,
          focusBox,
        }) ?? (
          <SelectionFrame
            hostRef={outerRef}
            box={focusBox}
          />
        )
      );
    }

    return () => (
      <div
        class="clarity-xtable--body-outer"
        ref={outerRef}
      >
        <div
          ref={syncRef}
          class={[
            'clarity-xtable--body-wrapper',
            scrolledY.value && 'clarity-xtable--body-scrolled-y',
          ]}
          onScrollPassive={handleScroll}
        >
          {renderSummary('top')}

          {props.stickyGroupRow && (
            <div
              class="clarity-xtable--group-sticky"
              aria-hidden="true"
            >
              <table
                class="clarity-xtable--body-table"
                style={tableStyle.value}
              >
                <TableColgroup
                  columns={props.renderColumns}
                  layoutWidths={props.layoutWidths}
                />
                <tbody>
                  <BodyRow
                    row={props.stickyGroupRow}
                    rowIndex={0}
                    dataIndex={0}
                    rowCount={1}
                    measure={false}
                  />
                </tbody>
              </table>
            </div>
          )}

          <div
            class="clarity-xtable--body-inner"
            style={{
              width: `${props.totalColumnWidth}px`,
              minWidth: `${props.totalColumnWidth}px`,
            }}
          >
            <table
              class="clarity-xtable--body-table"
              style={tableStyle.value}
              {...gridTableAttrs()}
            >
              <TableColgroup
                columns={props.renderColumns}
                layoutWidths={props.layoutWidths}
              />

              <TableBodyRows
                list={props.list}
                listStartY={props.listStartY}
                frozenRows={readSurface('frozenRows', [])}
                expandedKeysSet={readSurface('expandedKeysSet', null)}
                getKey={readSurface('getKey')}
                onTbodyMouseover={readSurface('onTbodyMouseover')}
                onTbodyMouseenter={readSurface('onTbodyMouseenter')}
                onTbodyMouseleave={readSurface('onTbodyMouseleave')}
                onTbodyClick={readSurface('onTbodyClick')}
                onTbodyDblclick={readSurface('onTbodyDblclick')}
                onTbodyContextmenu={readSurface('onTbodyContextmenu')}
                onTbodyFocusout={readSurface('onTbodyFocusout')}
              />
            </table>
          </div>

          {props.list.length === 0 && (
            <div class="clarity-xtable--empty">{renderEmpty()}</div>
          )}

          {slots.append?.()}

          {renderInfiniteLoading()}
          {renderSummary('bottom')}
        </div>

        {renderSelectionFrame()}

        <Scrollbar
          containerRef={bodyScrollRef}
          contentSelectors={SCROLLBAR_CONTENT_SELECTORS}
          reverseHorizontalScrollbar={
            !!readSurface('reverseHorizontalScrollbar')
          }
        />
      </div>
    );
  },
};
