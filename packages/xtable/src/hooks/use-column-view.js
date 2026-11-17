import { computed } from 'vue';
import { useColumnAutoWidths } from './use-column-auto-widths';
import { useColumnViewport } from './use-column-viewport';
import { useColumnCache } from './use-column-cache';
import { useColumnRender } from './use-column-render';
import { createColumnFit } from './create-column-fit';

/**
 * 装配测宽、视窗、缓存、渲染列与自适应（须在虚拟滚动之后）
 * @param {object} options - 列树、虚拟窗口与宽度能力
 * @param {Record<string, *>} options.props - 表格属性
 * @param {import('vue').Ref<HTMLElement|null>} options.tableElRef - 表格根节点
 * @param {import('vue').Ref<HTMLElement|null>} options.bodyWrapperRef - 表体容器
 * @param {import('vue').Ref<Array<object>>} options.tableColumns - 完整列树
 * @param {import('vue').Ref<Array<object>>} options.leafColumns - 叶子列
 * @param {import('vue').Ref<Array<Array<object>>>} options.headerRows - 表头行
 * @param {import('vue').Ref<Array<object>>} options.pagedData - 当前页数据
 * @param {import('vue').ShallowRef<Record<string, number>>} options.autoWidths - 内容测宽
 * @param {import('vue').Ref<number>} options.layoutRevision - 显式布局版本
 * @param {import('vue').Ref<number>} options.rowEpoch - 行内容版本
 * @param {import('vue').Ref<number>} options.dataRevision - 数据结构化版本
 * @param {import('vue').Ref<number>} options.listStartY - 纵向渲染切片起点
 * @param {import('vue').Ref<number>} options.startX - 横向视窗起点
 * @param {import('vue').Ref<number>} options.endX - 横向视窗终点
 * @param {import('vue').Ref<boolean>} options.isVirtualScrollX - 表体横向虚拟
 * @param {import('vue').Ref<boolean>} options.isHeaderVirtualScrollX - 表头横向虚拟
 * @param {import('vue').Ref<number>} options.totalColumnWidth - 列总宽
 * @param {(key: string) => (number|undefined)} options.getLayoutWidth - 布局宽度读取
 * @param {import('vue').ComputedRef<Record<string, number>>} options.layoutWidths - 布局宽度
 * @param {(key: string, width: number) => void} options.commitColumnWidth - 提交列宽
 * @returns {object} 视窗、缓存、渲染列与自适应接口
 */
export function useColumnView({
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
}) {
  useColumnAutoWidths({
    props,
    tableElRef,
    leafColumns,
    pagedData,
    autoWidths,
    layoutRevision,
    rowEpoch,
    dataRevision,
    listStartY,
    startX,
    endX,
  });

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
  } = useColumnViewport({
    bodyWrapperRef,
    tableColumns,
    startX,
    endX,
    isVirtualScrollX,
    leafColumns,
    getLayoutWidth,
    layoutWidths,
  });

  const {
    firstDataColumnIndex,
    labelTextCache,
    headerEllipsisPropsCache,
    bodyEllipsisPropsCache,
    summaryWidthStyleCache,
  } = useColumnCache({
    props,
    allLeafColumns,
    headerRows,
    getLayoutWidth,
  });

  const {
    renderColumns,
    spacerCol,
    headerRenderColumns,
    headerSpacerCol,
    leftFixedCount,
    visibleTableWidth,
    headerRenderRows,
  } = useColumnRender({
    isVirtualScrollX,
    isHeaderVirtualScrollX,
    allLeafColumns,
    headerRows,
    viewportLeafColumns,
    getLayoutWidth,
    layoutWidths,
  });

  // --- 派生 ---
  const headerVisibleTableWidth = computed(() =>
    isHeaderVirtualScrollX.value
      ? visibleTableWidth.value
      : `${totalColumnWidth.value}px`,
  );

  const { autoSizeColumn, autoSizeAllColumns, sizeColumnsToFit } =
    createColumnFit({
      props,
      tableElRef,
      bodyWrapperRef,
      pagedData,
      allLeafColumns,
      getLayoutWidth,
      commitColumnWidth,
    });

  return {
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
