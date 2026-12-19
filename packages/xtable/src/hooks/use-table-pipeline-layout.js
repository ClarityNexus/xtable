import { ref, shallowRef } from 'vue';
import { useColumnWidths } from './use-column-widths';
import { useColumnView } from './use-column-view';
import { useTableVirtualScroll } from './use-table-virtual-scroll';

/**
 * 组装列宽、虚拟滚动与列视窗/缓存/自适应布局袋
 * @param {object} options - 布局依赖
 * @param {Record<string, *>} options.props - 表格属性
 * @param {import('vue').Ref<HTMLElement|null>} options.wrapperRef - 表格外壳
 * @param {import('vue').Ref<HTMLElement|null>} options.bodyWrapperRef - 表体容器
 * @param {import('vue').Ref<HTMLElement|null>} options.tableElRef - 表格根节点
 * @param {import('vue').Ref<Array<object>>} options.tableColumns - 列树
 * @param {import('vue').Ref<Array<object>>} options.leafColumns - 叶子列
 * @param {import('vue').Ref<Array<Array<object>>>} options.headerRows - 表头行
 * @param {import('vue').Ref<Array<object>>|import('vue').ComputedRef<Array<object>>} options.pagedData - 当前页行
 * @param {import('vue').Ref<number>} options.rowEpoch - 行内容代数
 * @param {import('vue').Ref<number>} options.dataRevision - 数据结构代数
 * @param {import('vue').Ref<boolean>} options.isVirtualScrollY - 纵向虚滚
 * @param {import('vue').Ref<boolean>} options.isVirtualScrollX - 横向虚滚
 * @param {import('vue').Ref<boolean>} options.isHeaderVirtualScrollX - 表头横向虚滚
 * @param {import('vue').ComputedRef<(row: object) => string|number>} options.rowKeyFn - 行键
 * @param {(event?: Event) => void} options.onInfiniteScroll - 触底加载
 * @param {import('vue').Ref<number>} options.frozenRowCount - 冻结行数
 * @returns {object} 列宽、虚滚与视窗布局接口
 */
export function useTablePipelineLayout({
  props,
  wrapperRef,
  bodyWrapperRef,
  tableElRef,
  tableColumns,
  leafColumns,
  headerRows,
  pagedData,
  rowEpoch,
  dataRevision,
  isVirtualScrollY,
  isVirtualScrollX,
  isHeaderVirtualScrollX,
  rowKeyFn,
  onInfiniteScroll,
  frozenRowCount,
}) {
  // --- 状态 ---
  // --- 列宽（虚拟滚动之前） ---
  const autoWidths = shallowRef({});

  const layoutRevision = ref(0);

  const {
    layoutWidths,
    virtualColumnWidths,
    getLayoutWidth,
    getMinimumWidth,
    commitColumnWidth,
    resetColumnWidths,
    setPreviewWidth,
  } = useColumnWidths({
    props,
    leafColumns,
    bodyWrapperRef,
    autoWidths,
    layoutRevision,
  });

  // --- 虚拟滚动层 ---
  const {
    list: visibleRows,
    startY,
    listStartY,
    startX,
    endX,
    totalColumnWidth,
    scrollY,
    getColumnLeft,
    observeRowElement,
    unobserveRowElement,
    isVirtualized,
    isScrolling,
    isLoadingMore,
    resetState,
    updateItemsSize,
    syncScrollPositionFromDom,
    onVirtualScroll,
    stickyGroupRow,
  } = useTableVirtualScroll({
    props,
    wrapperRef,
    pagedData,
    rowEpoch,
    dataRevision,
    isVirtualScrollY,
    isVirtualScrollX,
    virtualColumnWidths,
    rowKeyFn,
    onInfiniteScroll,
    frozenRowCount,
  });

  // --- 列视窗 / 缓存 / 渲染 / 自适应（虚拟滚动之后） ---
  const {
    scrollLeft,
    scrollRight,
    allLeafColumns,
    viewportLeafColumns,
    reorderColumns,
    setColumnOrder,
    fixedOffsets,
    cellShadowMap,
    updateScrollPosition,
    firstDataColumnIndex,
    labelTextCache,
    headerEllipsisPropsCache,
    bodyEllipsisPropsCache,
    summaryWidthStyleCache,
    renderColumns,
    spacerCol,
    headerRenderColumns,
    headerSpacerCol,
    leftFixedCount,
    visibleTableWidth,
    headerRenderRows,
    headerVisibleTableWidth,
    autoSizeColumn,
    autoSizeAllColumns,
    sizeColumnsToFit,
  } = useColumnView({
    props,
    tableElRef,
    bodyWrapperRef,
    tableColumns,
    leafColumns,
    headerRows,
    pagedData,
    autoWidths,
    layoutRevision,
    rowEpoch,
    dataRevision,
    listStartY,
    startX,
    endX,
    isVirtualScrollX,
    isHeaderVirtualScrollX,
    totalColumnWidth,
    getLayoutWidth,
    layoutWidths,
    commitColumnWidth,
  });

  return {
    autoWidths,
    layoutRevision,
    layoutWidths,
    virtualColumnWidths,
    getLayoutWidth,
    getMinimumWidth,
    commitColumnWidth,
    resetColumnWidths,
    setPreviewWidth,
    visibleRows,
    startY,
    listStartY,
    startX,
    endX,
    totalColumnWidth,
    scrollY,
    getColumnLeft,
    observeRowElement,
    unobserveRowElement,
    isVirtualized,
    isScrolling,
    isLoadingMore,
    resetState,
    updateItemsSize,
    syncScrollPositionFromDom,
    onVirtualScroll,
    stickyGroupRow,
    scrollLeft,
    scrollRight,
    allLeafColumns,
    viewportLeafColumns,
    reorderColumns,
    setColumnOrder,
    fixedOffsets,
    cellShadowMap,
    updateScrollPosition,
    firstDataColumnIndex,
    labelTextCache,
    headerEllipsisPropsCache,
    bodyEllipsisPropsCache,
    summaryWidthStyleCache,
    renderColumns,
    spacerCol,
    headerRenderColumns,
    headerSpacerCol,
    leftFixedCount,
    visibleTableWidth,
    headerRenderRows,
    headerVisibleTableWidth,
    autoSizeColumn,
    autoSizeAllColumns,
    sizeColumnsToFit,
  };
}
