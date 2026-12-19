import { computed, provide } from 'vue';
import { CHECKBOX_KEY, EXPAND_KEY, getColumnKey } from '@claritynexus/shared';
import {
  BODY_SHELL_KEY,
  BODY_LAYOUT_KEY,
  BODY_SELECTION_KEY,
  BODY_EDIT_KEY,
  BODY_NAV_KEY,
  BODY_EXPAND_KEY,
} from '../constants/inject';
import { getRowId } from '../utils/row';
import { countExpandedBeforeIndices } from '../utils/grid-aria';

/**
 * 按领域组装表体行 inject（shell / layout / selection / edit / nav / expand）
 * @param {object} options - 表体属性、缓存、行列状态与交互能力
 * @returns {void}
 */
export function useBodyRowContext(options) {
  const {
    props,
    host = null,
    bodyEllipsisPropsCache,
    firstDataColumnIndex,
    summaryWidthStyleCache,
    viewportLeafColumns,
    list,
    cellShadowMap,
    fixedOffsets,
    childrenKey,
    hasChildrenKey,
    comparisonRowMap,
    currentRow,
    expandedKeysSet,
    expandedGroupKeySet,
    loadingRowKeys,
    validateErrorMap,
    cellNav,
    rowHeights,
    getLayoutWidth,
    formatGroupLabel,
    onCurrentChange,
    onExpandChange,
    onGroupExpand,
    onRowCheck,
    onValuesChange,
    replaceRowValue,
    validateCell,
    observeRowElement,
    unobserveRowElement,
    headerRenderRows,
    pagedData,
    checkedKeySet,
    rowEpoch,
    spanWindow,
    frozenSpanWindow,
    isScrolling = null,
  } = options;

  // --- 派生 ---
  const expandColumn = computed(() =>
    viewportLeafColumns.value.find((c) => c.type === EXPAND_KEY),
  );

  const hasCheckboxColumn = computed(() =>
    viewportLeafColumns.value.some((col) => col.type === CHECKBOX_KEY),
  );

  const isTreeMode = computed(() => !!props.treeProps);

  const hasSpanMethod = computed(
    () =>
      !!props.spanMethod ||
      viewportLeafColumns.value.some(
        (c) => c.colSpan != null || c.rowSpan != null,
      ),
  );

  const columnKeys = computed(() =>
    viewportLeafColumns.value.map((col) => getColumnKey(col)),
  );

  const isTrackingChanges = computed(
    () => !!props.editable && !!props.keepSource,
  );

  const rowIndexByKey = computed(() => {
    const keys = expandedKeysSet?.value;

    if (!keys?.size) return null;

    const map = new Map();

    const rows = pagedData.value;

    for (let i = 0; i < rows.length; i += 1) {
      map.set(getRowId(rows[i], props.rowKey), i);
    }

    return map;
  });

  const expandedIndices = computed(() => {
    const keys = expandedKeysSet?.value;

    const indexByKey = rowIndexByKey.value;

    if (!keys?.size || !indexByKey) return [];

    const indices = [];

    for (const key of keys) {
      const index = indexByKey.get(key);

      if (index != null) indices.push(index);
    }

    indices.sort((a, b) => a - b);

    return indices;
  });

  /**
   * 当前行之前已展开行数，供 aria-rowindex 计入展开行
   * @param {number} dataIndex - 当前行零基索引
   * @returns {number} 之前已展开行数
   */
  function expandedBeforeAt(dataIndex) {
    return countExpandedBeforeIndices(expandedIndices.value, dataIndex);
  }

  /** 列视窗、固定偏移、行高与尺寸观察 */
  const layout = {
    viewportLeafColumns,
    columnKeys,
    cellShadowMap,
    fixedOffsets,
    firstDataColumnIndex,
    getLayoutWidth,
    rowHeights,
    observeRowElement,
    unobserveRowElement,
    headerRenderRows,
    bodyEllipsisPropsCache,
    summaryWidthStyleCache,
    spanWindow,
    frozenSpanWindow,
    hasSpanMethod,
    rowEpoch,
    isScrolling,
  };

  /** 勾选态与行选择回调 */
  const selection = {
    checkedKeySet,
    hasCheckboxColumn,
    onRowCheck,
    currentRow,
    onCurrentChange,
  };

  /** 编辑落库、校验与差异追踪 */
  const edit = {
    replaceRowValue,
    validateCell,
    validateErrorMap,
    onValuesChange,
    comparisonRowMap,
    isTrackingChanges,
  };

  /** 键盘导航 */
  const nav = {
    cellNav,
  };

  /** 树/分组展开 */
  const expand = {
    childrenKey,
    hasChildrenKey,
    expandedKeysSet,
    expandedGroupKeySet,
    expandedBeforeAt,
    loadingRowKeys,
    expandColumn,
    isTreeMode,
    onExpandChange,
    onGroupExpand,
    formatGroupLabel,
  };

  /** props/host/列表壳层，与领域袋分离 */
  const shell = {
    props,
    host,
    list,
    pagedData,
  };

  // --- 方法 ---
  // 向表体子树注入分域上下文
  provide(BODY_SHELL_KEY, shell);
  provide(BODY_LAYOUT_KEY, layout);
  provide(BODY_SELECTION_KEY, selection);
  provide(BODY_EDIT_KEY, edit);
  provide(BODY_NAV_KEY, nav);
  provide(BODY_EXPAND_KEY, expand);
}
