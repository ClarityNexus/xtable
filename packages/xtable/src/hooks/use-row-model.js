import { computed } from 'vue';
import { useSelection } from './use-selection';
import { useTreeExpand } from './use-tree-expand';
import { useRowGroup } from './use-row-group';
import { useTableData } from './use-table-data';

/**
 * 组装选择、树展开、分组与表数据（行模型阶段），并把视图行回填到 holder
 * @param {object} ctx - 管线上下文
 * @returns {{
 *   selection: object,
 *   tree: object,
 *   group: object,
 *   tableData: object,
 *   expandedKeysSet: import('vue').ComputedRef<Set<string|number>>
 * }} 选择、展开、分组与表数据能力
 */
export function useRowModel(ctx) {
  const {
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
  } = ctx;

  // --- 状态 ---
  const selection = useSelection({
    props,
    emit,
    dataSource,
    selectionColumn,
    selectableFn,
    selectableRows,
    childrenKey,
    checkStrictly,
    rowIndex,
  });

  let invalidateTreeFlatten = () => {};

  const tree = useTreeExpand({
    props,
    emit,
    dataSource,
    leafColumns,
    checkedKeySet: selection.mergedCheckedKeySet,
    childrenKey,
    hasChildrenKey,
    onRowCheck: selection.onRowCheck,
    rowIndex,
    onChildrenUpdated: () => invalidateTreeFlatten(),
  });

  pipeline.expansion = {
    expandRows: tree.expandRows,
    doUpdateExpandedRowKeys: tree.doUpdateExpandedRowKeys,
    /**
     * 使用当前行键配置读取展开行标识
     * @param {object} row - 待读取标识的行
     * @returns {string} 行标识
     */
    rowKeyFn: (row) => rowKeyFn.value(row),
  };

  /** 展开键签名未变时复用 Set，避免下游因新引用误刷新 */
  let expandedKeysCache = { signature: '', set: new Set() };

  const group = useRowGroup({
    props,
    emit,
    filteredData: sort.filteredData,
    dataSource,
    rowKeyFn,
  });

  // --- 方法 ---
  /**
   * 删除行后清理选择、当前行与树展开键，避免残留状态引用已移除行
   * @param {Array<object>} rows - 已移除的行及其树形后代
   */
  function clearStateForRemovedRows(rows) {
    rows.forEach((row) => selection.toggleRowSelection(row, false));

    const ids = new Set(rows.map((row) => rowKeyFn.value(row)));

    if (
      state.currentRow.value &&
      ids.has(rowKeyFn.value(state.currentRow.value))
    )
      state.setCurrentRow();

    const keys = tree.expandRows.value.filter((key) => !ids.has(key));

    if (keys.length !== tree.expandRows.value.length)
      tree.doUpdateExpandedRowKeys(keys);
  }

  // --- 派生 ---
  const expandedKeysSet = computed(() => {
    const keys = props.expandRowKeys || tree.expandRows.value || [];

    let signature = String(keys.length);

    for (let i = 0; i < keys.length; i += 1) {
      signature += `\0${keys[i]}`;
    }

    if (signature === expandedKeysCache.signature) return expandedKeysCache.set;

    const set = new Set(keys.map((key) => String(key)));

    expandedKeysCache = { signature, set };

    return set;
  });

  const tableData = useTableData({
    props,
    emit,
    dataSource,
    filteredData: group.groupedData,
    expandRows: tree.expandRows,
    childrenKey,
    insertComparisonSource: state.insertComparisonSource,
    initRowData: state.initRowData,
    setDataSource: state.setDataSource,
    touchData: state.touchData,
    commitRowPatch: state.commitRowPatch,
    onRemoveRows: clearStateForRemovedRows,
    rowIndex,
    leadingRows,
    trailingRows,
    groupPagination,
    extension,
    host,
  });

  invalidateTreeFlatten = tableData.invalidateTreeFlatten;
  viewRowsHolder.value = tableData.viewRows;

  return { selection, tree, group, tableData, expandedKeysSet };
}
