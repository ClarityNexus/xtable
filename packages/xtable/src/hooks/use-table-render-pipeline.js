import { ref, computed, onMounted, onBeforeUnmount } from 'vue';
import { EXPAND_KEY } from '@claritynexus/shared';
import { createPluginBindContext } from '../plugins/plugin-bind-context';
import { bindTablePlugins } from '../plugins/plugin-bootstrap';
import { IS_FIXED, FIXED_DIR } from '../constants/column';
import { toPxWidth } from '../utils/column-width';
import { getRowId } from '../utils/row';
import { bindMenuActions } from './create-menu-actions';
import { useContextMenu } from './use-context-menu';
import { useScrollSync } from './use-scroll-sync';
import { useHeader } from './use-header';
import { useKeyboardNav } from './use-keyboard-nav';
import { useBodyRowContext } from './use-body-row-context';
import { useSpanIndex } from './use-span-index';
import { useSpanWindow } from './use-span-window';

/**
 * 装配滚动同步、表头/表体渲染、键盘导航、插件 bind、右键菜单与合并投影
 * @param {object} options - 按域分包的渲染依赖（refs / columns / data / virtual / rows）
 * @returns {object} 渲染层对外表面（含菜单、滚动 handler、attrs、冻结行）
 */
export function useTableRenderPipeline(options) {
  const {
    props,
    emit,
    host,
    actions,
    pipeline,
    pluginEmit,
    selectionBridge,
    refs,
    columns,
    data,
    virtual,
    rows,
  } = options;

  const { wrapperRef, bodyWrapperRef, headerRef, tableElRef, onScroll } = refs;

  const {
    headerEllipsisPropsCache,
    labelTextCache,
    bodyEllipsisPropsCache,
    summaryWidthStyleCache,
    allLeafColumns,
    viewportLeafColumns,
    fixedOffsets,
    scrollLeft,
    scrollRight,
    cellShadowMap,
    firstDataColumnIndex,
    headerRenderRows,
    getLayoutWidth,
    getMinimumWidth,
    autoSizeColumn,
    autoSizeAllColumns,
    sizeColumnsToFit,
    setPreviewWidth,
    getColumnVisible,
    setColumnVisible,
    freezeColumns,
    unfreezeColumns,
    insertColumn,
    deleteColumn,
  } = columns;

  const {
    tableColumns,
    dataSource,
    filteredData,
    overlayResult,
    pagedData,
    childrenKey,
    hasChildrenKey,
    pushTableSnapshot,
    setDataSource,
    replaceRowValue,
    runEditBatch,
    runInsertRowsBatch,
    singleSortState,
    multiSortState,
    controlledFilterMap,
    filterMap,
    isAllChecked,
    isIndeterminate,
    confirmFilter,
    resetFilter,
    runFilterSortPipeline,
    toggleAllSelection,
    onHeaderDragend,
    onValuesChange,
    locateNextError,
    undo,
    redo,
    rowEpoch,
    frozenRowCount,
  } = data;

  const {
    visibleRows,
    listStartY,
    startX,
    endX,
    isVirtualized,
    isScrolling,
    isVirtualScrollX,
    scrollY,
    getColumnLeft,
    observeRowElement,
    unobserveRowElement,
  } = virtual;

  const {
    singleSelection,
    selectableRows,
    onRowCheck,
    setCurrentRow,
    setCurrentEditingRow,
    onExpandChange,
    onGroupExpand,
    expandedKeysSet,
    expandedGroupKeySet,
    loadingRowKeys,
    comparisonRowMap,
    currentRow,
    formatGroupLabel,
    onCurrentChange,
    validateErrorMap,
    validateCell,
    mergedCheckedKeySet,
    rowHeights,
    rowIndex,
    insertRow,
    insertRowAfter,
    removeRow,
    onTbodyContextmenu,
  } = rows;

  // --- 方法 ---
  /**
   * 接收表头滚动容器的模板引用
   * @param {HTMLElement|null} el - 表头元素或卸载时的 null
   */
  function setHeaderRef(el) {
    headerRef.value = el;
  }

  /**
   * 接收表体滚动容器的模板引用
   * @param {HTMLElement|null} el - 表体元素或卸载时的 null
   */
  function setBodyWrapperRef(el) {
    bodyWrapperRef.value = el;
  }

  const { onHeaderScroll, onBodyScroll } = useScrollSync(
    headerRef,
    bodyWrapperRef,
    onScroll,
  );

  useHeader({
    props,
    emit,
    headerEllipsisPropsCache,
    labelTextCache,
    allLeafColumns,
    fixedOffsets,
    scrollLeft,
    scrollRight,
    singleSortState,
    multiSortState,
    controlledFilterMap,
    isAllChecked,
    isIndeterminate,
    tableElRef,
    headerRef,
    getLayoutWidth,
    getMinimumWidth,
    confirmFilter,
    onHeaderDragend,
    onAutoSizeColumn: autoSizeColumn,
    onResizeWidth: setPreviewWidth,
    resetFilter,
    runFilterSortPipeline,
    toggleAllSelection,
    host,
  });

  const cellNav = useKeyboardNav({
    props,
    tableElRef,
    bodyWrapperRef,
    pagedData,
    allLeafColumns,
    isVirtualized,
    isVirtualScrollX,
    startX,
    endX,
    scrollY,
    getColumnLeft,
    onScroll,
    singleSelection,
    selectableRows,
    childrenKey,
    hasChildrenKey,
    firstDataColumnIndex,
    onRowCheck,
    setCurrentRow,
    setCurrentEditingRow,
    onExpandChange,
    onGroupExpand,
  });

  /**
   * 冻结指定零基索引及其之前的所有行
   * @param {number} index - 最后一条冻结行的零基索引
   */
  function freezeRows(index) {
    frozenRowCount.value = index + 1;
  }

  /** 清空顶部冻结行数量 */
  function unfreezeRows() {
    frozenRowCount.value = 0;
  }

  const pluginMethods = bindTablePlugins(
    host,
    createPluginBindContext({
      pipeline,
      pluginEmit,
      emit,
      actions,
      selectionBridge,
      host,
      props,
      tableColumns,
      dataSource,
      filteredData,
      overlayResult,
      pagedData,
      childrenKey,
      pushTableSnapshot,
      setDataSource,
      tableElRef,
      allLeafColumns,
      scrollY,
      cellNav,
      replaceRowValue,
      runEditBatch,
      runInsertRowsBatch,
      /**
       * 读取限制插件数据操作的当前视图状态
       * @returns {{
       *   sorting: boolean,
       *   filtering: boolean,
       *   remote: boolean,
       *   overlay: boolean
       * }} 排序、筛选、远程与覆盖层激活状态
       */
      getViewState: () => ({
        sorting:
          !!singleSortState.value.order || multiSortState.value.length > 0,
        filtering: controlledFilterMap.size > 0 || filterMap.size > 0,
        remote: !!props.remote,
        overlay: !!overlayResult.value,
      }),
      onValuesChange,
      bodyWrapperRef,
      isVirtualized,
      isVirtualScrollX,
      startX,
      endX,
      getColumnLeft,
      onScroll,
      locateNextError,
      undo,
      redo,
      rowEpoch,
      frozenRowCount,
    }),
  );

  /**
   * 匹配历史与错误定位快捷键，文本输入时保留原生撤销重做行为
   * @param {KeyboardEvent} event - 表格键盘事件
   */
  function onShortcutKeyDown(event) {
    const { target } = event;

    const typing =
      ['INPUT', 'TEXTAREA', 'SELECT'].includes(target?.tagName) ||
      !!target?.isContentEditable;

    const command = event.metaKey || event.ctrlKey;

    const key = event.key.toLowerCase();

    let action;

    if (command && !typing && key === 'z') {
      action = event.shiftKey ? redo : undo;
    } else if (command && !typing && key === 'y') {
      action = redo;
    } else if (event.key === 'F4') {
      action = locateNextError;
    }

    if (!action) return;

    event.preventDefault();
    action();
  }

  const {
    visible: menuVisible,
    x: menuX,
    y: menuY,
    maxHeight: menuMaxHeight,
    items: menuItems,
    openFromEvent: openContextMenu,
    onItemClick: onMenuItemClick,
  } = useContextMenu({
    props,
    emit,
    rowIndex,
    allLeafColumns,
    tableColumns,
    getColumnVisible,
    host,
    actions,
    /**
     * 为上下文菜单读取当前表格根元素
     * @returns {HTMLElement|null} 表格根元素
     */
    getTableRoot: () => tableElRef.value,
    /**
     * 当前顶部冻结行数，供菜单决定是否提供取消冻结
     * @returns {number} 冻结行数
     */
    getFrozenRowCount: () => frozenRowCount.value,
  });

  /**
   * 先发送表体上下文事件，再打开对应的行列菜单
   * @param {MouseEvent} event - 表体右键事件
   */
  const onBodyContextmenu = (event) => {
    onTbodyContextmenu(event);
    openContextMenu(event);
  };

  bindMenuActions(actions, {
    host,
    insertRow,
    insertRowAfter,
    removeRow,
    setColumnVisible,
    replaceRowValue,
    /**
     * 为菜单动画读取当前表格包装元素
     * @returns {HTMLElement|null} 表格包装元素
     */
    getTableRoot: () => wrapperRef.value,
    autoSizeColumn,
    autoSizeAllColumns,
    sizeColumnsToFit,
    freezeColumns,
    unfreezeColumns,
    freezeRows,
    unfreezeRows,
    insertColumn,
    deleteColumn,
  });

  // --- 派生 ---
  const frozenRows = computed(() =>
    pagedData.value.slice(0, frozenRowCount.value),
  );

  const hasExpandColumn = computed(() =>
    allLeafColumns.value.some((col) => col.type === EXPAND_KEY),
  );

  const spanIndex = useSpanIndex({
    props,
    rows: pagedData,
    columns: allLeafColumns,
    rowEpoch,
    isExpanded: (row) =>
      hasExpandColumn.value &&
      expandedKeysSet.value.has(getRowId(row, props.rowKey)),
  });

  const spanWindow = useSpanWindow({
    props,
    rows: pagedData,
    columns: allLeafColumns,
    visibleRows,
    visibleColumns: viewportLeafColumns,
    listStartY,
    rowEpoch,
    index: spanIndex,
  });

  const frozenSpanWindow = useSpanWindow({
    props,
    rows: pagedData,
    columns: allLeafColumns,
    visibleRows: frozenRows,
    visibleColumns: viewportLeafColumns,
    listStartY: ref(0),
    rowEpoch,
    index: spanIndex,
  });

  useBodyRowContext({
    props,
    host,
    bodyEllipsisPropsCache,
    firstDataColumnIndex,
    summaryWidthStyleCache,
    viewportLeafColumns,
    list: visibleRows,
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
    checkedKeySet: mergedCheckedKeySet,
    rowEpoch,
    spanWindow,
    frozenSpanWindow,
    isScrolling,
  });

  const hasFixedLeft = computed(() =>
    tableColumns.value.some((c) => c[IS_FIXED] && c[FIXED_DIR] === 'left'),
  );

  const hasFixedRight = computed(() =>
    tableColumns.value.some((c) => c[IS_FIXED] && c[FIXED_DIR] === 'right'),
  );

  const tableClass = computed(() => {
    const base = [
      'clarity-xtable',
      `clarity-xtable--${props.size}`,
      props.stripe && 'clarity-xtable--stripe',
      props.bordered && 'clarity-xtable--bordered',
      hasFixedLeft.value && 'clarity-xtable--has-fixed-left',
      hasFixedRight.value && 'clarity-xtable--has-fixed-right',
      props.flexHeight && 'clarity-xtable--flex-height',
      isVirtualScrollX.value && 'clarity-xtable--virtual-scroll-x',
      isScrolling?.value && 'clarity-xtable--scrolling',
      props.scrollbarAlwaysOn && 'clarity-xtable--scrollbar-always-on',
      props.reverseHorizontalScrollbar && 'clarity-xtable--scrollbar-x-top',
    ].filter(Boolean);

    const classes = host?.run ? host.run('table.rootClass', base) : base;

    return classes.join(' ');
  });

  const tableStyle = computed(() => {
    const style = {};

    if (props.height) style.height = toPxWidth(props.height);

    if (props.maxHeight) style.maxHeight = toPxWidth(props.maxHeight);

    if (props.minHeight) style.minHeight = toPxWidth(props.minHeight);

    if (props.flexHeight) style.height = '100%';

    return style;
  });

  // --- 生命周期 ---
  onMounted(() => {
    tableElRef.value?.addEventListener('keydown', onShortcutKeyDown);
  });

  onBeforeUnmount(() => {
    tableElRef.value?.removeEventListener('keydown', onShortcutKeyDown);
  });

  return {
    setHeaderRef,
    setBodyWrapperRef,
    onHeaderScroll,
    onBodyScroll,
    cellNav,
    freezeRows,
    unfreezeRows,
    pluginMethods,
    menuVisible,
    menuX,
    menuY,
    menuMaxHeight,
    menuItems,
    onMenuItemClick,
    onBodyContextmenu,
    frozenRows,
    tableClass,
    tableStyle,
  };
}
