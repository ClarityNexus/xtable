import { ref, shallowRef, computed, watch, onScopeDispose } from 'vue';
import { resolvePartitionRows } from './create-pipeline-extension';
import { useTableState } from './use-table-state';
import { useFilter } from './use-filter';
import { useSort } from './use-sort';
import { useRowIndex } from './use-row-index';
import { useRowModel } from './use-row-model';

/**
 * 串联数据状态、筛选排序、行索引、选择、展开、分组与分页能力。
 * `selectableRows` 以 viewRows 为真相源（覆盖 useTableState 同名字段）。
 * @param {object} options - 表格属性、列状态及插件管线连接能力
 * @param {Record<string, *>} options.props - 表格属性
 * @param {(event: string, ...args: Array<*>) => void} options.emit - 事件派发函数
 * @param {import('vue').Ref<Array<object>>} options.tableColumns - 列树配置
 * @param {import('vue').Ref<Array<object>>} options.leafColumns - 叶子列配置
 * @param {(field: string) => (object|undefined)} options.getColumnByField - 字段对应列查询函数
 * @param {Record<string, *>|null} [options.extension] - 数据覆盖层扩展
 * @param {object} options.host - 插件宿主
 * @param {object} options.pipeline - 共享管线能力容器
 * @param {{value?: {
 *   data: Array<object>,
 *   total: number
 * }}} options.dataSourceBox - 数据源连接容器，行字段由业务数据源决定
 * @param {{orderRows?: (rows: Array<object>) => Array<object>}} options.overlayInteractions - 覆盖层行交互能力，允许插件提供其他交互字段
 * @returns {object} 显式白名单表面（对齐 use-table-pipeline 解构）：数据源/虚滚开关、筛选排序、选择树展开分组、分页与行修订代数
 */
export function useDataPipeline({
  props,
  emit,
  tableColumns,
  leafColumns,
  getColumnByField,
  extension,
  host,
  pipeline,
  dataSourceBox,
  overlayInteractions,
}) {
  // --- 状态 ---
  const state = useTableState({ props, emit, tableColumns, extension });

  const {
    dataSource,
    rowKeyFn,
    selectionColumn,
    selectableFn,
    childrenKey,
    hasChildrenKey,
    checkStrictly,
    bindRowIdentityListener,
    bindLocateEditedRow,
  } = state;

  // 晚绑定视图行：筛选/排序/树展开后的权威列表，供选择与 Shift 连选使用
  const viewRowsHolder = shallowRef(null);

  dataSourceBox.value = dataSource;

  const filter = useFilter({ props, emit, getColumnByField });

  const { leadingRows, trailingRows, sortableSource, groupPagination } =
    resolvePartitionRows(extension, dataSource);

  const sort = useSort({
    props,
    emit,
    dataSource: sortableSource,
    execFilter: filter.execFilter,
    filterMap: filter.filterMap,
    controlledFilterMap: filter.controlledFilterMap,
    getColumnByField,
    tableColumns,
    orderRows: overlayInteractions.orderRows,
  });

  const rowEpoch = ref(0);

  // 结构/次序修订代数：setDataSource、增删行、筛选排序结果替换时递增；单元格 patch 不递增
  const dataRevision = ref(0);

  // --- 派生 ---
  // 有 selectableFn 时按源数组 + fn 身份缓存过滤结果，避免同引用重复 O(n) filter
  let selectableCache = { source: null, fn: null, rows: null };

  const selectableRows = computed(() => {
    const held = viewRowsHolder.value;

    let currentData = held != null ? held.value : dataSource.data;

    if (!Array.isArray(currentData)) currentData = [];

    const fn = selectableFn.value;

    if (!fn) {
      selectableCache = { source: null, fn: null, rows: null };

      return currentData;
    }

    if (selectableCache.source === currentData && selectableCache.fn === fn) {
      return selectableCache.rows;
    }

    const rows = currentData.filter((row, i) => fn(row, i));

    selectableCache = { source: currentData, fn, rows };

    return rows;
  });

  // --- 方法 ---
  /**
   * 标记数据源结构或视图次序已变，驱动虚滚等长全量行高重建与筛选管线
   */
  function bumpDataRevision() {
    dataRevision.value += 1;
  }

  let filteredOwner = null;

  let filteredPos = null;

  /**
   * 为当前筛选数组建立对象位置索引并查找指定行
   * @param {Array<object>} list - 筛选后的行列表
   * @param {object} row - 待定位的行对象
   * @returns {number} 行索引，未找到时返回 -1
   */
  function filteredIndexOf(list, row) {
    if (!list) return -1;

    if (filteredOwner !== list) {
      filteredPos = new Map();

      for (let i = 0; i < list.length; i += 1) filteredPos.set(list[i], i);

      filteredOwner = list;
    }

    return filteredPos.get(row) ?? -1;
  }

  const rowIdentity = {
    /**
     * 在行索引连接前保留空的身份同步入口
     */
    retargetIndexedRow: () => {},
    /**
     * 释放筛选位置缓存并解除行身份变更订阅
     */
    dispose() {
      filteredOwner = null;
      filteredPos = null;
      bindRowIdentityListener(null);
    },
  };

  bindRowIdentityListener((prev, next) => {
    const list = sort.filteredData.value;

    const index = filteredIndexOf(list, prev);

    if (index !== -1) {
      list[index] = next;
      filteredPos.delete(prev);
      filteredPos.set(next, index);
    }

    rowIdentity.retargetIndexedRow(prev, next);
    // 行字段 patch 后仅 bump rowEpoch，禁止换 filteredData 根引用以免触发 O(n) initRowFT
    rowEpoch.value += 1;
  });

  /**
   * 设置筛选状态并刷新筛选排序结果
   * @param {Record<string, *>|null} filterState - 待应用的筛选状态
   */
  function applyFilter(filterState) {
    filter.setFilterState(filterState);
    sort.runFilterSortPipeline();
  }

  /**
   * 清除指定列的筛选状态并刷新结果
   * @param {string|Array<string>} [columnKeys] - 待清除筛选的列标识
   */
  function clearFilterByKeys(columnKeys) {
    filter.clearFilterState(columnKeys);
    sort.runFilterSortPipeline();
  }

  const rowIndex = useRowIndex({
    dataSource,
    props,
    childrenKey,
    selectableFn,
  });

  bindLocateEditedRow((row) => rowIndex.locate(row));

  const { selection, tree, group, tableData, expandedKeysSet } = useRowModel({
    props,
    emit,
    dataSource,
    leafColumns,
    selectionColumn,
    selectableFn,
    selectableRows,
    childrenKey,
    hasChildrenKey,
    checkStrictly,
    rowIndex,
    sort,
    rowKeyFn,
    state,
    leadingRows,
    trailingRows,
    groupPagination,
    extension,
    host,
    pipeline,
    viewRowsHolder,
  });

  /**
   * 将索引和当前可见视图中的旧行对象重定向到新对象
   * @param {object} prev - 替换前的行对象
   * @param {object} next - 替换后的行对象
   */
  rowIdentity.retargetIndexedRow = (prev, next) => {
    rowIndex.retarget(prev, next);
    tableData.retargetVisibleRow(prev, next);
  };

  // --- 侦听 ---
  // 筛选/排序结果引用变化视为结构修订；单元格 patch 只就地改写不触发
  watch(
    () => sort.filteredData.value,
    (next, prev) => {
      if (next !== prev) bumpDataRevision();
    },
  );

  // --- 生命周期 ---
  onScopeDispose(() => {
    rowIdentity.dispose();
    bindLocateEditedRow(null);
  });

  // 显式白名单：仅导出 use-table-pipeline 解构字段；避免 ...spread 静默覆盖
  return {
    dataSource,
    isVirtualScrollY: state.isVirtualScrollY,
    isVirtualScrollX: state.isVirtualScrollX,
    isHeaderVirtualScrollX: state.isHeaderVirtualScrollX,
    rowKeyFn,
    currentRow: state.currentRow,
    oldRow: state.oldRow,
    singleSelection: state.singleSelection,
    // 覆盖 state.selectableRows：完整管线以 viewRows 为可选行真相源
    selectableRows,
    childrenKey,
    hasChildrenKey,
    differenceSource: state.differenceSource,
    comparisonRowMap: state.comparisonRowMap,
    getDifferenceSource: state.getDifferenceSource,
    setDataSource: state.setDataSource,
    updateDataSource: state.updateDataSource,
    replaceRowValue: state.replaceRowValue,
    runEditBatch: state.runEditBatch,
    runInsertRowsBatch: state.runInsertRowsBatch,
    undo: state.undo,
    redo: state.redo,
    pushTableSnapshot: state.pushTableSnapshot,
    resetDataSource: state.resetDataSource,
    setCurrentRow: state.setCurrentRow,
    setOldRow: state.setOldRow,
    setCurrentEditingRow: state.setCurrentEditingRow,
    setDifferenceSource: state.setDifferenceSource,
    resetDifferenceSource: state.resetDifferenceSource,
    resetComparisonSource: state.resetComparisonSource,
    controlledFilterMap: filter.controlledFilterMap,
    filterMap: filter.filterMap,
    confirmFilter: filter.confirmFilter,
    resetFilter: filter.resetFilter,
    groupPagination,
    filteredData: sort.filteredData,
    singleSortState: sort.singleSortState,
    multiSortState: sort.multiSortState,
    runFilterSortPipeline: sort.runFilterSortPipeline,
    getFilteredAndSortedData: sort.getFilteredAndSortedData,
    applySort: sort.applySort,
    clearAllSort: sort.clearAllSort,
    commitSortChange: sort.commitSortChange,
    rowEpoch,
    dataRevision,
    applyFilter,
    clearFilterByKeys,
    rowIndex,
    mergedCheckedKeySet: selection.mergedCheckedKeySet,
    mergedIndeterminateKeySet: selection.mergedIndeterminateKeySet,
    selectableKeySet: selection.selectableKeySet,
    isAllChecked: selection.isAllChecked,
    isIndeterminate: selection.isIndeterminate,
    toggleAllSelection: selection.toggleAllSelection,
    clearSelection: selection.clearSelection,
    toggleRowSelection: selection.toggleRowSelection,
    getSelectionRows: selection.getSelectionRows,
    getHalfSelectionRows: selection.getHalfSelectionRows,
    onRowCheck: selection.onRowCheck,
    toggleCascadeSelection: tree.toggleCascadeSelection,
    loadingRowKeys: tree.loadingRowKeys,
    onExpandChange: tree.onExpandChange,
    toggleRowExpansion: tree.toggleRowExpansion,
    updateKeyChildren: tree.updateKeyChildren,
    expandedKeysSet,
    expandedGroupKeySet: group.expandedGroupKeySet,
    formatGroupLabel: group.formatGroupLabel,
    onGroupExpand: group.onGroupExpand,
    reorderRows: group.reorderRows,
    pagination: tableData.pagination,
    displayTotal: tableData.displayTotal,
    pagedData: tableData.pagedData,
    showPager: tableData.showPager,
    resetPageNo: tableData.resetPageNo,
    setPageNo: tableData.setPageNo,
    insertRow: tableData.insertRow,
    insertRowAfter: tableData.insertRowAfter,
    removeRow: tableData.removeRow,
    updateRow: tableData.updateRow,
    onPageChange: tableData.onPageChange,
    onSizeChange: tableData.onSizeChange,
    onInfiniteScroll: tableData.onInfiniteScroll,
    viewRows: tableData.viewRows,
  };
}
