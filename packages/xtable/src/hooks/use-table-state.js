import { shallowRef, shallowReactive, computed, watch } from 'vue';
import {
  CHECKBOX_KEY,
  setRowLevel,
  setRowTreeIndex,
  getRowTreeIndex,
} from '@claritynexus/shared';
import { getRowId } from '../utils/row';
import { traverseTreeData } from '../utils/tree';
import { useDifferenceTracker } from './use-difference-tracker';
import { createTableHistoryStacks } from './create-table-history-stacks';
import { createInsertRowsBatch } from './create-insert-rows-batch';
import { useRowEditCore } from './use-row-edit-core';

/**
 * 管理表格数据、选择与编辑状态，以及行快照、差异和撤销重做事务
 * @param {object} options - 状态依赖
 * @param {object} options.props - 表格属性
 * @param {(event: string, ...args: Array<*>) => void} options.emit - 表格事件派发函数
 * @param {import('vue').Ref<Array<object>>} options.tableColumns - 表格列配置
 * @param {object|null} [options.extension] - 数据覆盖层等扩展能力，默认 null
 * @returns {{
 *   dataSource: {
 *     data: Array<object>,
 *     total: number
 *   },
 *   isVirtualScrollY: import('vue').ComputedRef<boolean>,
 *   isVirtualScrollX: import('vue').ComputedRef<boolean>,
 *   isHeaderVirtualScrollX: import('vue').ComputedRef<boolean>,
 *   rowKeyFn: import('vue').ComputedRef<(row: object) => string>,
 *   currentRow: import('vue').Ref<object|undefined>,
 *   oldRow: import('vue').Ref<object|undefined>,
 *   selectionColumn: import('vue').ComputedRef<object|undefined>,
 *   selectionOptions: import('vue').ComputedRef<Array<*>|null>,
 *   singleSelection: import('vue').ComputedRef<boolean>,
 *   selectableFn: import('vue').ComputedRef<((row: object, index?: number) => boolean)|null>,
 *   selectableRows: import('vue').ComputedRef<Array<object>>,
 *   childrenKey: import('vue').ComputedRef<string>,
 *   hasChildrenKey: import('vue').ComputedRef<string>,
 *   checkStrictly: import('vue').ComputedRef<boolean>,
 *   differenceSource: import('vue').Ref<Array<object>>,
 *   comparisonSource: import('vue').Ref<Array<object>>,
 *   comparisonRowMap: import('vue').ShallowRef<Map<string, object>>,
 *   getDifferenceSource: () => Array<object>,
 *   initRowData: (rows: Array<object>, parentIndex?: string|number, level?: number) => Array<object>,
 *   setDataSource: (val: {
 *     data?: Array<object>,
 *     total?: number
 *   }) => void,
 *   updateDataSource: (prop: string, index: number, value: unknown) => void,
 *   replaceRowValue: (
 *     row: object|null|undefined,
 *     prop: string,
 *     value: unknown,
 *     options?: { deferIdentity?: boolean }
 *   ) => object|null|undefined,
 *   flushDeferredCellEdit: () => object|null,
 *   commitRowPatch: (row: object|null|undefined, patch: Record<string, *>) => object|null|undefined,
 *   runEditBatch: (callback: () => unknown, structure?: {
 *     undo: () => void,
 *     redo: () => void
 *   }) => unknown,
 *   runInsertRowsBatch: (rows: Array<object>, callback: (data: Array<object>) => unknown) => unknown,
 *   undo: () => boolean,
 *   redo: () => boolean,
 *   pushTableSnapshot: () => void,
 *   bindRowIdentityListener: (listener: ((prev: object, next: object) => void)|null) => void,
 *   bindLocateEditedRow: (locator: ((row: object) => {
 *     parent: object|null,
 *     index: number
 *   }|null)|null) => void,
 *   touchData: () => void,
 *   resetDataSource: () => void,
 *   setOldRow: (val: object|undefined) => void,
 *   setCurrentRow: (row?: object|null) => void,
 *   setCurrentEditingRow: (row: object) => void,
 *   setDifferenceSource: (target: object) => void,
 *   resetDifferenceSource: () => void,
 *   insertComparisonSource: (val: Array<object>) => void,
 *   resetComparisonSource: () => void
 * }} 表格响应式状态及数据编辑操作接口
 */
export function useTableState({ props, emit, tableColumns, extension = null }) {
  // --- 状态 ---
  const dataSource = shallowReactive({ data: [], total: 0 });

  const currentRow = shallowRef();

  const oldRow = shallowRef();

  // 闭包可变槽（非响应式）
  let onRowIdentityChange = null;

  let locateEditedRow = null;

  let insertRowsActive = false;

  let editingRow = null;

  let initializedRowArrays = new WeakSet();

  // --- 派生 ---
  const childrenKey = computed(() => props.treeProps?.children ?? 'children');

  const hasChildrenKey = computed(
    () => props.treeProps?.hasChildren ?? 'hasChildren',
  );

  const checkStrictly = computed(() => props.treeProps?.checkStrictly ?? false);

  const isVirtualScrollY = computed(
    () => !!(props.virtualized || props.virtualScrollY),
  );

  const isVirtualScrollX = computed(
    () => !!(props.virtualized || props.virtualScrollX),
  );

  const isHeaderVirtualScrollX = computed(
    () => isVirtualScrollX.value && props.headerVirtualScrollX !== false,
  );

  const selectionColumn = computed(() =>
    tableColumns.value.find((c) => c.type === CHECKBOX_KEY),
  );

  const selectionOptions = computed(
    () => selectionColumn.value?.options ?? null,
  );

  const singleSelection = computed(
    () => !selectionColumn.value && props.rowSelection,
  );

  const selectableFn = computed(() => {
    const columnSelectable = selectionColumn.value?.selectable;

    return columnSelectable ?? props.selectable ?? null;
  });

  /**
   * 独立组合/单测路径的可选行（源数据树摊平）。
   * 完整表格管线由 use-data-pipeline 基于 viewRows 覆盖同名字段，勿在业务侧依赖本副本。
   */
  let selectableCache = { source: null, fn: null, rows: null };

  const selectableRows = computed(() => {
    let currentData = dataSource.data;

    if (props.treeProps) {
      const flat = [];

      traverseTreeData(dataSource.data, childrenKey.value, (row) => {
        flat.push(row);
      });

      currentData = flat;
    }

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

  const isKeepSourceEnabled = computed(
    () => !!props.editable && !!props.keepSource,
  );

  const configuredRowKey = computed(() => props.rowKey);

  const rowKeyFn = computed(
    () => (row) => getRowId(row, configuredRowKey.value),
  );

  // --- 对比快照 & 差异追踪 ---
  const {
    differenceSource,
    comparisonSource,
    comparisonRowMap,
    snapshotRow,
    clearComparisonSource,
    insertComparisonSource,
    resetComparisonSource,
    setDifferenceSource,
    getDifferenceSource,
    resetDifferenceSource,
  } = useDifferenceTracker({ props, isKeepSourceEnabled });

  // --- 方法 ---
  // 接线辅助
  /**
   * 查询扩展数据覆盖层是否激活
   * @returns {*} 覆盖层激活结果，未提供能力时返回 null
   */
  function overlayActive() {
    return extension?.overlay?.active?.() ?? null;
  }

  /**
   * 注册不可变行替换后的身份同步回调
   * @param {((prev: object, next: object) => void)|null} listener - 同步行对象替换监听函数，null 解除订阅
   */
  function bindRowIdentityListener(listener) {
    onRowIdentityChange = listener;
  }

  /**
   * 注册编辑行的父数组位置查询能力
   * @param {((row: object) => {
   *   parent: object|null,
   *   index: number
   * }|null)|null} locator - 行位置查询函数，未找到行时返回 null，传入 null 解除注册
   */
  function bindLocateEditedRow(locator) {
    locateEditedRow = locator;
  }

  /**
   * 替换顶层数据数组引用，通知依赖重新读取原地修改的数据
   */
  function touchData() {
    dataSource.data = dataSource.data.slice();
  }

  // --- 当前行 & 行编辑 ---
  /**
   * 保存上一当前行引用
   * @param {object|undefined} val - 上一行数据
   */
  function setOldRow(val) {
    oldRow.value = val;
  }

  /**
   * 设置或清空当前行引用
   * @param {object|null} [row] - 当前行数据，未指定时清空
   */
  function setCurrentRow(row) {
    currentRow.value = row;
  }

  // replaceRowValue ↔ createEditHistory 环依赖：先声明 history，再定义 flush/replace，稍后赋值实例
  let history;

  const {
    commitRowPatch,
    flushDeferredCellEdit,
    replaceRowValue,
    setCurrentEditingRow,
  } = useRowEditCore({
    props,
    dataSource,
    childrenKey,
    currentRow,
    oldRow,
    getLocateEditedRow: () => locateEditedRow,
    getOnRowIdentityChange: () => onRowIdentityChange,
    getInsertRowsActive: () => insertRowsActive,
    getEditingRow: () => editingRow,
    setEditingRow: (row) => {
      editingRow = row;
    },
    snapshotRow,
    getHistory: () => history,
    setOldRow,
    setCurrentRow,
    isSingleSelection: () => singleSelection.value,
  });

  // --- 行数据预处理 ---
  /**
   * 递归初始化行标识、层级和树序号，同一数组只初始化一次
   * @param {Array<object>} rows - 待初始化行数组
   * @param {string|number} [parentIndex] - 父行树序号，默认 0
   * @param {number} [level] - 当前树层级，默认 0
   * @returns {Array<object>} 初始化后的行数组
   */
  function initRowData(rows, parentIndex = 0, level = 0) {
    const { rowKey, treeIndex } = props;

    const cKey = childrenKey.value;

    if (rows.length === 0) return rows;

    if (initializedRowArrays.has(rows)) return rows;

    initializedRowArrays.add(rows);

    const needTreeIndex = !!treeIndex;

    for (let index = 0; index < rows.length; index += 1) {
      const row = rows[index];

      getRowId(row, rowKey);

      setRowLevel(row, level);

      if (needTreeIndex) {
        setRowTreeIndex(
          row,
          parentIndex ? `${parentIndex}.${index + 1}` : `${index + 1}`,
        );
      }

      const children = row[cKey];

      if (Array.isArray(children) && children.length > 0) {
        row[cKey] = initRowData(
          children,
          needTreeIndex ? getRowTreeIndex(row) : parentIndex,
          level + 1,
        );
      }
    }

    return rows.slice();
  }

  // --- 数据源管理 ---
  /**
   * 初始化并替换数据源，更新总数及已失效的当前行
   * @param {{
   *   data?: Array<object>,
   *   total?: number
   * }} val - 包含可选行数组与总数的数据源补丁，业务行字段开放
   * @throws {Error} 插入行事务期间替换数据源时抛出
   */
  function setDataSource(val) {
    if (insertRowsActive)
      throw new Error(
        'Row insertion transactions cannot replace their data source',
      );

    if (Array.isArray(val.data)) {
      initializedRowArrays = new WeakSet();

      const processed = initRowData(val.data);

      dataSource.data = processed;

      clearComparisonSource();

      if (currentRow.value) {
        const { rowKey } = props;

        const currentId = getRowId(currentRow.value, rowKey);

        let stillExists = false;

        traverseTreeData(processed, childrenKey.value, (row) => {
          if (getRowId(row, rowKey) === currentId) {
            stillExists = true;

            return false;
          }

          return undefined;
        });

        if (!stillExists) setCurrentRow();
      }
    }

    if (typeof val.total === 'number') {
      dataSource.total = val.total;
    }
  }

  /**
   * 清空数据源并将总数归零
   */
  function resetDataSource() {
    setDataSource({ data: [], total: 0 });
  }

  // --- 编辑历史 & 插入事务 ---
  /**
   * 按顶层行索引更新字段，并记录单元格编辑历史
   * @param {string} prop - 目标字段
   * @param {number} index - 顶层数据行索引
   * @param {*} value - 新字段值
   */
  function updateDataSource(prop, index, value) {
    const row = dataSource.data[index];

    if (!row) return;

    replaceRowValue(row, prop, value);
  }

  const {
    history: historyStacks,
    pushTableSnapshot,
    undoEdit,
    redoEdit,
  } = createTableHistoryStacks({
    props,
    emit,
    dataSource,
    childrenKey,
    setDifferenceSource,
    setDataSource,
    replaceRowValue,
  });

  history = historyStacks;

  const runInsertRowsBatch = createInsertRowsBatch({
    props,
    dataSource,
    childrenKey,
    hasChildrenKey,
    comparisonRowMap,
    differenceSource,
    overlayActive,
    initRowData,
    insertComparisonSource,
    history,
    insertLock: {
      get: () => insertRowsActive,
      set: (value) => {
        insertRowsActive = value;
      },
    },
  });

  // --- 侦听 ---
  // DEV：大数据未开纵向虚滚时告警一次（独立阈值，不与 workerThreshold 混用）
  if (import.meta.env?.DEV) {
    const VIRTUAL_SCROLL_WARN_ROWS = 1000;

    let virtualWarnLatched = false;

    watch(
      () => ({
        len: Array.isArray(props.data) ? props.data.length : 0,
        virtual: isVirtualScrollY.value,
      }),
      ({ len, virtual }) => {
        if (virtualWarnLatched || virtual || len <= VIRTUAL_SCROLL_WARN_ROWS) {
          return;
        }

        virtualWarnLatched = true;
        console.warn(
          `[clarity-xtable] data.length (${len}) > ${VIRTUAL_SCROLL_WARN_ROWS} 但未开启纵向虚拟滚动（virtualized / virtualScrollY）。` +
            '大数据场景建议开启，以避免全量挂载行拖垮主线程。',
        );
      },
      { immediate: true },
    );
  }

  watch(
    () => {
      const overlay = overlayActive();

      return overlay
        ? [
            props.data,
            extension.overlay?.result?.value || props.columns,
            overlay,
          ]
        : props.data;
    },
    (val) => {
      const overlay = overlayActive();

      const rows = overlay
        ? extension.overlay?.result?.value?.rows || props.data
        : val;

      setDataSource({ data: rows });
    },
    { immediate: true },
  );

  watch(
    () => dataSource.data,
    (val) => emit('data-change', val),
    { immediate: true },
  );

  watch(isKeepSourceEnabled, (enabled) => {
    if (!enabled) resetComparisonSource();
  });

  return {
    dataSource,
    isVirtualScrollY,
    isVirtualScrollX,
    isHeaderVirtualScrollX,
    rowKeyFn,
    currentRow,
    oldRow,
    selectionColumn,
    selectionOptions,
    singleSelection,
    selectableFn,
    selectableRows,
    childrenKey,
    hasChildrenKey,
    checkStrictly,
    differenceSource,
    comparisonSource,
    comparisonRowMap,
    getDifferenceSource,
    initRowData,
    setDataSource,
    updateDataSource,
    replaceRowValue,
    flushDeferredCellEdit,
    commitRowPatch,
    runEditBatch: history.runBatch,
    runInsertRowsBatch,
    undo: undoEdit,
    redo: redoEdit,
    pushTableSnapshot,
    bindRowIdentityListener,
    bindLocateEditedRow,
    touchData,
    resetDataSource,
    setOldRow,
    setCurrentRow,
    setCurrentEditingRow,
    setDifferenceSource,
    resetDifferenceSource,
    insertComparisonSource,
    resetComparisonSource,
  };
}
