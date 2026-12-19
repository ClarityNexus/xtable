/**
 * 组装管线分域上下文（供渲染管线与 root inject 共用）
 * @param {object} ctx - 管线分域阶段
 * @param {Record<string, *>} ctx.props - 表格属性
 * @param {(event: string, ...args: Array<*>) => void} ctx.emit - 事件派发
 * @param {object} ctx.host - 插件宿主
 * @param {object} ctx.actions - 动作桥
 * @param {object} ctx.pipeline - 共享管线
 * @param {Function} ctx.pluginEmit - 插件事件
 * @param {object} ctx.selectionBridge - 选择桥
 * @param {import('vue').ComputedRef<*>} ctx.overlayResult - 覆盖层渲染结果
 * @param {object} ctx.refs - DOM 引用袋
 * @param {(event: Event) => void} ctx.onScroll - 滚动回调
 * @param {object} ctx.columnConfig - 列配置阶段
 * @param {object} ctx.data - 数据阶段
 * @param {object} ctx.layout - 布局 / 渲染前置阶段
 * @param {object} ctx.interaction - 交互阶段
 * @param {import('vue').Ref<*>} ctx.rowHeights - 行高
 * @param {import('vue').Ref<number>} ctx.frozenRowCount - 冻结行数
 * @returns {{
 *   props: Record<string, *>,
 *   emit: Function,
 *   host: object,
 *   actions: object,
 *   pipeline: object,
 *   pluginEmit: Function,
 *   selectionBridge: object,
 *   refs: object,
 *   columns: object,
 *   data: object,
 *   virtual: object,
 *   rows: object,
 *   stages: {
 *     columnConfig: object,
 *     data: object,
 *     layout: object,
 *     interaction: object
 *   }
 * }} 分域上下文（与 useTableRenderPipeline 入参兼容）
 */
export function createPipelineContext({
  props,
  emit,
  host,
  actions,
  pipeline,
  pluginEmit,
  selectionBridge,
  overlayResult,
  refs,
  onScroll,
  columnConfig,
  data,
  layout,
  interaction,
  rowHeights,
  frozenRowCount,
}) {
  // --- 方法 ---
  // 分域装配：refs / columns / data / virtual / rows / stages
  return {
    props,
    emit,
    host,
    actions,
    pipeline,
    pluginEmit,
    selectionBridge,
    refs: {
      wrapperRef: refs.wrapperRef,
      bodyWrapperRef: refs.bodyWrapperRef,
      headerRef: refs.headerRef,
      tableElRef: refs.tableElRef,
      onScroll,
    },
    columns: {
      headerEllipsisPropsCache: layout.headerEllipsisPropsCache,
      labelTextCache: layout.labelTextCache,
      bodyEllipsisPropsCache: layout.bodyEllipsisPropsCache,
      summaryWidthStyleCache: layout.summaryWidthStyleCache,
      allLeafColumns: layout.allLeafColumns,
      viewportLeafColumns: layout.viewportLeafColumns,
      fixedOffsets: layout.fixedOffsets,
      scrollLeft: layout.scrollLeft,
      scrollRight: layout.scrollRight,
      cellShadowMap: layout.cellShadowMap,
      firstDataColumnIndex: layout.firstDataColumnIndex,
      headerRenderRows: layout.headerRenderRows,
      getLayoutWidth: layout.getLayoutWidth,
      getMinimumWidth: layout.getMinimumWidth,
      autoSizeColumn: layout.autoSizeColumn,
      autoSizeAllColumns: layout.autoSizeAllColumns,
      sizeColumnsToFit: layout.sizeColumnsToFit,
      setPreviewWidth: layout.setPreviewWidth,
      getColumnVisible: columnConfig.getColumnVisible,
      setColumnVisible: columnConfig.setColumnVisible,
      freezeColumns: columnConfig.freezeColumns,
      unfreezeColumns: columnConfig.unfreezeColumns,
      insertColumn: columnConfig.insertColumn,
      deleteColumn: columnConfig.deleteColumn,
    },
    data: {
      tableColumns: columnConfig.tableColumns,
      dataSource: data.dataSource,
      filteredData: data.filteredData,
      overlayResult,
      pagedData: data.pagedData,
      childrenKey: data.childrenKey,
      hasChildrenKey: data.hasChildrenKey,
      pushTableSnapshot: data.pushTableSnapshot,
      setDataSource: data.setDataSource,
      replaceRowValue: data.replaceRowValue,
      runEditBatch: data.runEditBatch,
      runInsertRowsBatch: data.runInsertRowsBatch,
      singleSortState: data.singleSortState,
      multiSortState: data.multiSortState,
      controlledFilterMap: data.controlledFilterMap,
      filterMap: data.filterMap,
      isAllChecked: data.isAllChecked,
      isIndeterminate: data.isIndeterminate,
      confirmFilter: data.confirmFilter,
      resetFilter: data.resetFilter,
      runFilterSortPipeline: data.runFilterSortPipeline,
      toggleAllSelection: data.toggleAllSelection,
      onHeaderDragend: interaction.onHeaderDragend,
      onValuesChange: interaction.onValuesChange,
      locateNextError: interaction.locateNextError,
      undo: data.undo,
      redo: data.redo,
      rowEpoch: data.rowEpoch,
      frozenRowCount,
    },
    virtual: {
      visibleRows: layout.visibleRows,
      startY: layout.startY,
      listStartY: layout.listStartY,
      startX: layout.startX,
      endX: layout.endX,
      isVirtualized: layout.isVirtualized,
      isScrolling: layout.isScrolling,
      isVirtualScrollX: data.isVirtualScrollX,
      scrollY: layout.scrollY,
      getColumnLeft: layout.getColumnLeft,
      observeRowElement: layout.observeRowElement,
      unobserveRowElement: layout.unobserveRowElement,
    },
    rows: {
      singleSelection: data.singleSelection,
      selectableRows: data.selectableRows,
      onRowCheck: data.onRowCheck,
      setCurrentRow: data.setCurrentRow,
      setCurrentEditingRow: data.setCurrentEditingRow,
      onExpandChange: data.onExpandChange,
      onGroupExpand: data.onGroupExpand,
      expandedKeysSet: data.expandedKeysSet,
      expandedGroupKeySet: data.expandedGroupKeySet,
      loadingRowKeys: data.loadingRowKeys,
      comparisonRowMap: data.comparisonRowMap,
      currentRow: data.currentRow,
      formatGroupLabel: data.formatGroupLabel,
      onCurrentChange: interaction.onCurrentChange,
      validateErrorMap: interaction.validateErrorMap,
      validateCell: interaction.validateCell,
      mergedCheckedKeySet: data.mergedCheckedKeySet,
      rowHeights,
      rowIndex: data.rowIndex,
      insertRow: data.insertRow,
      insertRowAfter: data.insertRowAfter,
      removeRow: data.removeRow,
      onTbodyContextmenu: interaction.onTbodyContextmenu,
    },
    stages: {
      columnConfig,
      data,
      layout,
      interaction,
    },
  };
}
