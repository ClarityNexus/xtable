import { ref, provide, onScopeDispose, nextTick } from 'vue';
import {
  MERGED_CHECKED_KEY_SET,
  MERGED_INDETERMINATE_KEY_SET,
  PIPELINE_CONTEXT_KEY,
  ROOT_SURFACE_KEY,
} from '../constants/inject';
import { useColumnConfig } from './use-column-config';
import { useDataPipeline } from './use-data-pipeline';
import { useTableInteractionPipeline } from './use-table-interaction-pipeline';
import { createTablePublicSurface } from './create-table-public-surface';
import { useTableRenderPipeline } from './use-table-render-pipeline';
import { createPipelineContext } from './create-pipeline-context';
import { createRootSurface } from './create-root-surface';
import { createScrollDispatch } from './create-scroll-dispatch';
import { useRowResize } from './use-row-resize';
import { createPublicApi } from './create-public-api';
import { useTablePipelineHost } from './use-table-pipeline-host';
import { useTablePipelineLayout } from './use-table-pipeline-layout';
import { bindTablePipelineEffects } from './use-table-lifecycle';

export { useTableLifecycle } from './use-table-lifecycle';

// =============================================================================
// 域装配编排：宿主 → 列 → 数据 → 布局 → 交互 → 渲染 / 生命周期 / 公开 API
// 生命周期见 use-table-lifecycle.js；doLayout / expose 接线留在本文件（禁抽卫星薄辅助）
// =============================================================================

/**
 * 合并同一轮布局请求，在视图更新后同步尺寸与滚动。
 * 须在 setup 作用域调用（注册 onScopeDispose）。
 * @param {{
 *   layoutRevision: import('vue').Ref<number>,
 *   updateItemsSize?: () => void,
 *   syncScrollPositionFromDom?: () => void
 * }} layout - 布局阶段能力
 * @returns {() => void} doLayout
 */
function createDoLayout(layout) {
  let layoutPending = false;

  let layoutDisposed = false;

  /**
   * 合并同一轮布局请求，在视图更新后同步尺寸与滚动
   */
  function doLayout() {
    if (layoutDisposed || layoutPending) return;

    layoutPending = true;
    layout.layoutRevision.value += 1;

    nextTick(() => {
      layoutPending = false;

      if (layoutDisposed) return;

      layout.updateItemsSize?.();
      layout.syncScrollPositionFromDom?.();
    });
  }

  onScopeDispose(() => {
    layoutDisposed = true;
  });

  return doLayout;
}

/**
 * 按数据 / 交互 / 渲染三域挂接实例公开 API
 * @param {{
 *   expose: (api: Record<string, *>) => void,
 *   host: object,
 *   extension: object|null,
 *   leafColumns: import('vue').Ref<Array<object>>,
 *   columnConfig: object,
 *   data: object,
 *   layout: object,
 *   interaction: object,
 *   render: object,
 *   surface: object,
 *   doLayout: () => void
 * }} bag - 管线各阶段与 expose
 */
function exposePipelinePublicApi({
  expose,
  host,
  extension,
  leafColumns,
  columnConfig,
  data,
  layout,
  interaction,
  render,
  surface,
  doLayout,
}) {
  createPublicApi(
    {
      pluginMethods: render.pluginMethods,
      host,
      extension,
      data: {
        dataSource: data.dataSource,
        setDataSource: data.setDataSource,
        updateDataSource: data.updateDataSource,
        resetDataSource: data.resetDataSource,
        insertRow: data.insertRow,
        removeRow: data.removeRow,
        updateRow: data.updateRow,
        getFilteredAndSortedData: data.getFilteredAndSortedData,
        applySort: data.applySort,
        commitSortChange: data.commitSortChange,
        clearAllSort: data.clearAllSort,
        applyFilter: data.applyFilter,
        clearFilterByKeys: data.clearFilterByKeys,
        resetPageNo: data.resetPageNo,
        setPageNo: data.setPageNo,
        clearSelection: data.clearSelection,
        toggleRowSelection: data.toggleRowSelection,
        toggleAllSelection: data.toggleAllSelection,
        toggleCascadeSelection: data.toggleCascadeSelection,
        getSelectionRows: data.getSelectionRows,
        getHalfSelectionRows: data.getHalfSelectionRows,
        setCurrentRow: surface.setCurrentRowExposed,
        onCurrentChange: interaction.onCurrentChange,
        setCurrentEditingRow: data.setCurrentEditingRow,
        validate: interaction.validate,
        clearValidate: interaction.clearValidate,
        locateNextError: interaction.locateNextError,
        undo: data.undo,
        redo: data.redo,
        getDifferenceSource: data.getDifferenceSource,
        resetComparisonSource: data.resetComparisonSource,
        onExpandChange: data.onExpandChange,
        toggleRowExpansion: data.toggleRowExpansion,
        updateKeyChildren: data.updateKeyChildren,
      },
      interaction: {
        scrollToRow: interaction.scrollToRow,
        scrollToCell: interaction.scrollToCell,
        scrollTo: surface.scrollTo,
        setScrollTop: surface.setScrollTop,
        setScrollLeft: surface.setScrollLeft,
        onCellClick: interaction.onCellClick,
        onCellDblClick: interaction.onCellDblClick,
        onCellContextmenu: interaction.onCellContextmenu,
        onRowClick: interaction.onRowClick,
        onRowDblClick: interaction.onRowDblClick,
        onRowContextmenu: interaction.onRowContextmenu,
      },
      render: {
        doLayout,
        columns: leafColumns,
        getColumns: columnConfig.getColumns,
        getFullColumns: columnConfig.getFullColumns,
        getColumnByField: columnConfig.getColumnByField,
        setColumnVisible: columnConfig.setColumnVisible,
        getColumnVisible: columnConfig.getColumnVisible,
        resetColumnVisible: columnConfig.resetColumnVisible,
        setColumnOrder: layout.setColumnOrder,
        onHeaderDragend: interaction.onHeaderDragend,
        autoSizeColumn: layout.autoSizeColumn,
        autoSizeAllColumns: layout.autoSizeAllColumns,
        sizeColumnsToFit: layout.sizeColumnsToFit,
        resetColumnWidths: layout.resetColumnWidths,
        freezeColumns: columnConfig.freezeColumns,
        unfreezeColumns: columnConfig.unfreezeColumns,
        insertColumn: columnConfig.insertColumn,
        deleteColumn: columnConfig.deleteColumn,
        freezeRows: render.freezeRows,
        unfreezeRows: render.unfreezeRows,
        resetAll: surface.resetAll,
        onReset: surface.onReset,
      },
    },
    expose,
  );
}

/**
 * 装配管线分域上下文 / root surface / 公开表面，并挂接副作用与实例 API
 * @param {{
 *   props: Record<string, *>,
 *   emit: (event: string, ...args: Array<*>) => void,
 *   expose: (api: Record<string, *>) => void,
 *   host: object,
 *   actions: object,
 *   pipeline: object,
 *   pluginEmit: (event: string, ...args: Array<*>) => void,
 *   selectionBridge: object,
 *   overlayResult: import('vue').Ref<*>|import('vue').ComputedRef<*>,
 *   wrapperRef: import('vue').Ref<HTMLElement|null>,
 *   bodyWrapperRef: import('vue').Ref<HTMLElement|null>,
 *   headerRef: import('vue').Ref<HTMLElement|null>,
 *   tableElRef: import('vue').Ref<HTMLElement|null>,
 *   tableColumns: import('vue').Ref<Array<object>>,
 *   leafColumns: import('vue').Ref<Array<object>>,
 *   columnConfig: object,
 *   data: object,
 *   layout: object,
 *   interaction: object,
 *   rowHeights: import('vue').Ref<*>,
 *   frozenRowCount: import('vue').Ref<number>,
 *   onScroll: (event: Event) => void,
 *   disposeScroll: () => void,
 *   readScrollPosition: () => { scrollTop?: number, scrollLeft?: number },
 *   extension: object|null
 * }} bag - 渲染与暴露依赖
 * @returns {object} 渲染域表面（tableClass / frozenRows 等）
 */
function bindRenderSurfaceAndApi({
  props,
  emit,
  expose,
  host,
  actions,
  pipeline,
  pluginEmit,
  selectionBridge,
  overlayResult,
  wrapperRef,
  bodyWrapperRef,
  headerRef,
  tableElRef,
  tableColumns,
  leafColumns,
  columnConfig,
  data,
  layout,
  interaction,
  rowHeights,
  frozenRowCount,
  onScroll,
  disposeScroll,
  readScrollPosition,
  extension,
}) {
  const pipelineContext = createPipelineContext({
    props,
    emit,
    host,
    actions,
    pipeline,
    pluginEmit,
    selectionBridge,
    overlayResult,
    refs: { wrapperRef, bodyWrapperRef, headerRef, tableElRef },
    onScroll,
    columnConfig,
    data,
    layout,
    interaction,
    rowHeights,
    frozenRowCount,
  });

  provide(PIPELINE_CONTEXT_KEY, pipelineContext);

  const render = useTableRenderPipeline(pipelineContext);

  provide(
    ROOT_SURFACE_KEY,
    createRootSurface({
      props,
      data,
      layout,
      interaction,
      render,
      tableColumns,
      host,
    }),
  );

  const surface = createTablePublicSurface({
    props,
    emit,
    bodyWrapperRef,
    currentRow: data.currentRow,
    oldRow: data.oldRow,
    isVirtualScrollY: data.isVirtualScrollY,
    setOldRow: data.setOldRow,
    setCurrentRow: data.setCurrentRow,
    resetPageNo: data.resetPageNo,
    resetState: layout.resetState,
    resetColumnWidths: layout.resetColumnWidths,
    clearSelection: data.clearSelection,
    resetDifferenceSource: data.resetDifferenceSource,
    resetComparisonSource: data.resetComparisonSource,
    resetDataSource: data.resetDataSource,
    disposeScroll,
    resetColumns: columnConfig.resetColumns,
    destroyDragSort: interaction.destroyDragSort,
  });

  const doLayout = createDoLayout(layout);

  bindTablePipelineEffects({
    props,
    dataSource: data.dataSource,
    filteredData: data.filteredData,
    runFilterSortPipeline: data.runFilterSortPipeline,
    resetPageNo: data.resetPageNo,
    isVirtualScrollY: data.isVirtualScrollY,
    updateItemsSize: layout.updateItemsSize,
    bodyWrapperRef,
    headerRef,
    updateScrollPosition: layout.updateScrollPosition,
    syncScrollPositionFromDom: layout.syncScrollPositionFromDom,
    initRowDrag: interaction.initRowDrag,
    initColumnDrag: interaction.initColumnDrag,
    cleanupTable: surface.cleanupTable,
    readScrollPosition,
  });

  exposePipelinePublicApi({
    expose,
    host,
    extension,
    leafColumns,
    columnConfig,
    data,
    layout,
    interaction,
    render,
    surface,
    doLayout,
  });

  return render;
}

/**
 * 按数据 / 交互 / 渲染域组装表格管线，并注册公开 API 与生命周期
 * @param {{
 *   props: Record<string, *>,
 *   attrs?: Record<string, *>,
 *   emit: (event: string, ...args: Array<*>) => void,
 *   expose: (api: Record<string, *>) => void
 * }} options - 表格初始化上下文
 * @returns {object} 根组件渲染与事件绑定状态
 */
export function useTablePipeline({
  props,
  attrs = {},
  emit,
  expose,
  plugins: pluginsOption,
  emits = null,
}) {
  // --- 状态 ---
  // 宿主 / DOM / 覆盖层
  const hostBag = useTablePipelineHost({
    props,
    attrs,
    emit,
    plugins: pluginsOption,
    emits,
  });

  const {
    host,
    actions,
    selectionBridge,
    pluginEmit,
    wrapperRef,
    bodyWrapperRef,
    headerRef,
    tableElRef,
    dataSourceBox,
    extension,
    pipeline,
    overlayResult,
    overlayInteractions,
  } = hostBag;

  // --- 列配置（数据管线之前） ---
  const columnConfig = useColumnConfig({ props, extension });

  const { tableColumns, rows: headerRows, leafColumns } = columnConfig;

  const frozenRowCount = ref(0);

  const { heights: rowHeights } = useRowResize({
    bodyWrapperRef,
    tableElRef,
    props,
  });

  // --- 数据域 ---
  const data = useDataPipeline({
    props,
    emit,
    tableColumns,
    leafColumns,
    getColumnByField: columnConfig.getColumnByField,
    extension,
    host,
    pipeline,
    dataSourceBox,
    overlayInteractions,
  });

  // --- 布局（渲染前置：列宽 / 虚滚 / 视窗） ---
  const layout = useTablePipelineLayout({
    props,
    wrapperRef,
    bodyWrapperRef,
    tableElRef,
    tableColumns,
    leafColumns,
    headerRows,
    pagedData: data.pagedData,
    rowEpoch: data.rowEpoch,
    dataRevision: data.dataRevision,
    isVirtualScrollY: data.isVirtualScrollY,
    isVirtualScrollX: data.isVirtualScrollX,
    isHeaderVirtualScrollX: data.isHeaderVirtualScrollX,
    rowKeyFn: data.rowKeyFn,
    onInfiniteScroll: data.onInfiniteScroll,
    frozenRowCount,
  });

  // 将选中/半选 key Set 注入后代，供选择列单元格直接 O(1) 判断每行选中状态，避免通过 prop 传递时依赖 TableBody 重渲染触发链
  provide(MERGED_CHECKED_KEY_SET, data.mergedCheckedKeySet);
  provide(MERGED_INDETERMINATE_KEY_SET, data.mergedIndeterminateKeySet);

  // --- 交互域 ---
  const interaction = useTableInteractionPipeline({
    props,
    emit,
    wrapperRef,
    tableColumns,
    reorderColumns: layout.reorderColumns,
    reorderRows: data.reorderRows,
    filteredData: data.filteredData,
    pagedData: data.pagedData,
    allLeafColumns: layout.allLeafColumns,
    isVirtualized: layout.isVirtualized,
    isVirtualScrollX: data.isVirtualScrollX,
    isVirtualScrollY: data.isVirtualScrollY,
    startX: layout.startX,
    startY: layout.startY,
    scrollY: layout.scrollY,
    getColumnLeft: layout.getColumnLeft,
    onVirtualScroll: layout.onVirtualScroll,
    rowIndex: data.rowIndex,
    viewRows: data.viewRows,
    pagination: data.pagination,
    setPageNo: data.setPageNo,
    setCurrentEditingRow: data.setCurrentEditingRow,
    dataSource: data.dataSource,
    singleSelection: data.singleSelection,
    selectableRows: data.selectableRows,
    selectableKeySet: data.selectableKeySet,
    differenceSource: data.differenceSource,
    oldRow: data.oldRow,
    setCurrentRow: data.setCurrentRow,
    setDifferenceSource: data.setDifferenceSource,
    onRowCheck: data.onRowCheck,
    leafColumns,
    commitColumnWidth: layout.commitColumnWidth,
    updateItemsSize: layout.updateItemsSize,
    replaceRowValue: data.replaceRowValue,
  });

  // --- 滚动回调 ---
  const { onScroll, disposeScroll, readScrollPosition } = createScrollDispatch({
    emit,
    updateScrollPosition: layout.updateScrollPosition,
    onVirtualScroll: layout.onVirtualScroll,
  });

  // --- 渲染域 / 生命周期 / 公开 API ---
  const render = bindRenderSurfaceAndApi({
    props,
    emit,
    expose,
    host,
    actions,
    pipeline,
    pluginEmit,
    selectionBridge,
    overlayResult,
    wrapperRef,
    bodyWrapperRef,
    headerRef,
    tableElRef,
    tableColumns,
    leafColumns,
    columnConfig,
    data,
    layout,
    interaction,
    rowHeights,
    frozenRowCount,
    onScroll,
    disposeScroll,
    readScrollPosition,
    extension,
  });

  // 视口切片仍经 props 下发；稳定 handler/config/菜单/非滚动 body 态由 ROOT_SURFACE inject
  // listStartY：渲染切片起点（含冻结钉住前缀），勿与虚滚原始 startY 混淆
  return {
    host,
    wrapperRef,
    tableElRef,
    tableClass: render.tableClass,
    tableStyle: render.tableStyle,
    renderColumns: layout.renderColumns,
    headerRenderColumns: layout.headerRenderColumns,
    headerRenderRows: layout.headerRenderRows,
    visibleTableWidth: layout.visibleTableWidth,
    headerVisibleTableWidth: layout.headerVisibleTableWidth,
    totalColumnWidth: layout.totalColumnWidth,
    leftFixedCount: layout.leftFixedCount,
    headerSpacerCol: layout.headerSpacerCol,
    layoutWidths: layout.layoutWidths,
    visibleRows: layout.visibleRows,
    listStartY: layout.listStartY,
    pagedData: data.pagedData,
    allLeafColumns: layout.allLeafColumns,
    expandedKeysSet: data.expandedKeysSet,
    stickyGroupRow: layout.stickyGroupRow,
  };
}
