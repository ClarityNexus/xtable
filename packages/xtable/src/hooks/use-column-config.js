import { shallowRef, computed, watch } from 'vue';
import {
  CHECKBOX_KEY,
  EXPAND_KEY,
  SPECIAL_TYPE_KEYS,
  RADIO_KEY,
  DRAG_KEY,
  getColumnKey,
} from '@claritynexus/shared';
import {
  IS_SPECIAL_TYPE,
  IS_FIXED,
  FIXED_DIR,
  INJECTED_COLUMN,
} from '../constants/column';
import { resolveColumnFixed } from '../utils/column-fixed';
import {
  isColumnVisible,
  withVisibility,
  filterVisibleColumns,
} from '../utils/column-visible';
import { getRowsAndCols } from '../utils/header';
import { getColumnDeep } from '../utils/column-tree';
import { createColumnActions } from './create-column-actions';

/**
 * 管理独立于列配置的可见性覆盖，并提供按字段查询能力
 * @param {(field: string) => (object|undefined)} getColumn - 按字段读取列配置的函数
 * @returns {{
 *   state: import('vue').ShallowRef<Record<string, boolean>>,
 *   setColumnVisible: (field: string, visible: boolean) => void,
 *   getColumnVisible: (field: string) => boolean,
 *   resetColumnVisible: () => void
 * }} 可见性状态与设置、查询、重置接口
 */
function createColumnVisibility(getColumn) {
  const state = shallowRef({});

  /**
   * 记录有效字段的可见性覆盖，仅显式 false 隐藏列
   * @param {string} field - 列字段
   * @param {boolean} visible - 可见性配置
   */
  function setColumnVisible(field, visible) {
    if (field == null) return;

    state.value = { ...state.value, [field]: visible !== false };
  }

  /**
   * 优先读取覆盖状态，否则求值列配置的可见性
   * @param {string} field - 列字段
   * @returns {boolean} 是否可见，不存在的列返回 false
   */
  function getColumnVisible(field) {
    if (Object.prototype.hasOwnProperty.call(state.value, field)) {
      return state.value[field] !== false;
    }

    const column = getColumn(field);

    return column ? isColumnVisible(column) : false;
  }

  /**
   * 清空所有列可见性覆盖
   */
  function resetColumnVisible() {
    state.value = {};
  }

  return { state, setColumnVisible, getColumnVisible, resetColumnVisible };
}

/**
 * 复制列树并归一可见性、序号、特殊类型及继承的固定状态
 * @param {Array<object>} columns - 原始列树
 * @param {boolean|string} inheritedFixed - 父分组可选的固定配置
 * @returns {Array<{
 *   seq: number,
 *   'v-if': boolean|Function,
 *   fixed?: boolean|'left'|'right',
 *   children?: Array<object>
 * }>} 归一后的列树，保留原列业务和插件字段与内部 Symbol 元数据，子列递归使用同一结构
 */
function normalizeColumns(columns, inheritedFixed) {
  return columns.map((column, index) => {
    const { vIf: vvIf = true, 'v-if': vIf = vvIf, children = [] } = column;

    const resolvedFixed =
      column.fixed !== undefined ? column.fixed : inheritedFixed;

    const { isFixed, fixedDir } = resolveColumnFixed({
      fixed: resolvedFixed,
    });

    const col = {
      ...column,
      seq: index,
      'v-if': vIf,
      [IS_SPECIAL_TYPE]: SPECIAL_TYPE_KEYS.has(column.type),
      [IS_FIXED]: isFixed,
      [FIXED_DIR]: fixedDir,
    };

    if (resolvedFixed !== undefined) col.fixed = resolvedFixed;

    if (children.length)
      col.children = normalizeColumns(children, resolvedFixed);

    return col;
  });
}

/**
 * 按行选择和拖拽开关在原数组前补入缺失的功能列
 * 原地更新列列表
 * @param {Array<object>} cols - 待补充的列列表
 * @param {object} options - 行选择与拖拽开关
 * @param {boolean} options.rowSelection - 是否补入行选择列
 * @param {boolean} options.rowDrag - 是否补入行拖拽列
 */
function injectSpecialColumns(cols, { rowSelection, rowDrag }) {
  if (rowSelection) {
    const hasSelectionCol = cols.some(
      (c) => c.type === CHECKBOX_KEY || c.type === RADIO_KEY,
    );

    if (!hasSelectionCol) {
      cols.unshift({
        type: RADIO_KEY,
        key: '_radio_',
        [IS_SPECIAL_TYPE]: true,
        [INJECTED_COLUMN]: true,
      });
    }
  }

  if (rowDrag) {
    const hasDragCol = cols.some((c) => c.drag === true || c.type === DRAG_KEY);

    if (!hasDragCol) {
      cols.unshift({
        type: DRAG_KEY,
        key: '_drag_',
        [IS_SPECIAL_TYPE]: true,
        [INJECTED_COLUMN]: true,
      });
    }
  }
}

/**
 * 派生可见列视图，保留完整列树的身份与独立可见性覆盖
 * @param {import('vue').Ref<Array<object>>} tableColumns - 完整列树
 * @param {import('vue').Ref<Record<string, boolean>>} columnVisibility - 可见性覆盖
 * @returns {object} 可见表头、叶子列及相关派生状态
 */
function createColumnView(tableColumns, columnVisibility) {
  const visibilityOverlay = computed(() =>
    withVisibility(tableColumns.value, columnVisibility.value),
  );

  const visibleColumns = computed(() =>
    filterVisibleColumns(visibilityOverlay.value),
  );

  const parsed = computed(() => getRowsAndCols(visibleColumns.value));

  const rows = computed(() => parsed.value.rows);

  const leafColumns = computed(() => parsed.value.cols);

  const dataRelatedCols = computed(() =>
    leafColumns.value.filter(
      (c) => c.type !== CHECKBOX_KEY && c.type !== EXPAND_KEY,
    ),
  );

  const hasEllipsis = computed(() => parsed.value.hasEllipsis);

  return { rows, leafColumns, dataRelatedCols, hasEllipsis };
}

/**
 * 维护核心或插件覆盖列树，派生可见表头并提供列结构与可见性操作
 * @param {object} options - 表格属性与可选管线扩展
 * @param {{
 *   columns: Array<object>,
 *   data: Array<object>,
 *   rowSelection?: boolean,
 *   rowDrag?: boolean
 * }} options.props - 列配置、数据与功能列开关
 * @param {object|null} [options.extension] - 插件列配置覆盖能力，默认不使用扩展
 * @returns {{
 *   tableColumns: import('vue').Ref<Array<*|object>>,
 *   rows: import('vue').ComputedRef<Array<Array<object>>>,
 *   leafColumns: import('vue').ComputedRef<Array<*|object>>,
 *   dataRelatedCols: import('vue').ComputedRef<Array<*|object>>,
 *   hasEllipsis: import('vue').ComputedRef<boolean>,
 *   getColumns: () => Array<object>,
 *   getFullColumns: () => Array<object>,
 *   getColumnByField: (field: string) => (object|undefined),
 *   setColumnVisible: (field: string, visible: boolean) => void,
 *   getColumnVisible: (field: string) => boolean,
 *   resetColumnVisible: () => void,
 *   setColumns: (columns: Array<object>) => void,
 *   resetColumns: () => void,
 *   freezeColumns: (field: string) => void,
 *   unfreezeColumns: () => void,
 *   listFrozenColumnKeys: () => Array<string>,
 *   insertColumn: (field: string, side: 'before'|'after') => (string|undefined),
 *   deleteColumn: (field: string) => void
 * }} 列状态、解析视图与列操作接口，包含输入列与合成功能列及新增列，并附带归一化字段和内部 Symbol 元数据
 */
export function useColumnConfig({ props, extension = null }) {
  // --- 状态 ---
  // 列树与查找
  /**
   * 读取插件数据覆盖层当前的激活状态
   * @returns {*} 覆盖层状态，未提供时为 null
   */
  function overlayActive() {
    return extension?.overlay?.active?.() ?? null;
  }

  const tableColumns = shallowRef([]);

  /**
   * 替换内部列树状态
   * @param {Array<object>} val - 新列树
   */
  function setColumns(val) {
    // 过滤可见性前分配全树身份，分组副本直接继承键，无需按叶子集合回写。
    getRowsAndCols(val);
    tableColumns.value = val;
  }

  /**
   * 在完整列树中按标识查找列（含分组与功能列）。
   * 查找优先级（短路）：
   * 1. `prop` 精确匹配（未配置 `prop` 时回退 `type`，覆盖特殊列类型）
   * 2. 规范化列键 `getColumnKey(col)` 精确匹配
   * @param {string} field - 目标字段、特殊列类型或列键
   * @returns {object|undefined} 匹配列配置
   */
  function getColumnByField(field) {
    return (
      getColumnDeep(
        tableColumns.value,
        ({ type, prop = type }) => prop === field,
      ) ||
      getColumnDeep(tableColumns.value, (col) => getColumnKey(col) === field)
    );
  }

  /**
   * 归一新数据列并重新注入功能列，提交内部列树
   * @param {Array<object>} cols - 新数据列树
   */
  function commitDataColumns(cols) {
    const formatted = normalizeColumns(cols);

    injectSpecialColumns(formatted, {
      rowSelection: props.rowSelection,
      rowDrag: props.rowDrag,
    });

    setColumns(formatted);
  }

  /**
   * 清空内部列树
   */
  function resetColumns() {
    tableColumns.value = [];
  }

  // --- 可见性覆盖 ---
  const {
    state: columnVisibility,
    setColumnVisible,
    getColumnVisible,
    resetColumnVisible,
  } = createColumnVisibility(getColumnByField);

  // --- 派生 ---
  const { rows, leafColumns, dataRelatedCols, hasEllipsis } = createColumnView(
    tableColumns,
    columnVisibility,
  );

  // --- 方法 ---
  /**
   * 读取当前可见叶子列
   * @returns {Array<object>} 可见叶子列副本
   */
  function getColumns() {
    return leafColumns.value.slice(0);
  }

  /**
   * 读取全量列树（含分组与功能列）
   * @returns {Array<object>} 全量列树顶层副本
   */
  function getFullColumns() {
    return tableColumns.value.slice(0);
  }

  // 冻结 / 增删列
  const {
    freezeColumns,
    unfreezeColumns,
    listFrozenColumnKeys,
    insertColumn,
    deleteColumn,
  } = createColumnActions({
    tableColumns,
    commitDataColumns,
    getColumnByField,
    leafColumns,
  });

  // 外部列树按数组引用替换后归一化，不深监听嵌套修改；内部列操作走独立状态。
  // --- 侦听 ---
  watch(
    () => {
      const overlay = overlayActive();

      return overlay
        ? [
            props.columns,
            extension.overlay?.result?.value || props.data,
            overlay,
          ]
        : props.columns;
    },
    (source) => {
      const overlay = overlayActive();

      const columns = overlay
        ? extension.overlay?.result?.value?.columns || props.columns
        : source;

      const formatted = normalizeColumns(columns);

      injectSpecialColumns(formatted, {
        rowSelection: props.rowSelection,
        rowDrag: props.rowDrag,
      });

      setColumns(formatted);
    },
    { immediate: true },
  );

  // rowSelection / rowDrag 变化时：仅重新注入特殊列，跳过 normalizeColumns 全量解析
  watch(
    () => [props.rowSelection, props.rowDrag],
    () => {
      const cols = tableColumns.value.filter((c) => !c[INJECTED_COLUMN]);

      injectSpecialColumns(cols, {
        rowSelection: props.rowSelection,
        rowDrag: props.rowDrag,
      });

      setColumns(cols);
    },
  );

  return {
    tableColumns,
    rows,
    leafColumns,
    dataRelatedCols,
    hasEllipsis,
    getColumns,
    getFullColumns,
    getColumnByField,
    setColumnVisible,
    getColumnVisible,
    resetColumnVisible,
    setColumns,
    resetColumns,
    freezeColumns,
    unfreezeColumns,
    listFrozenColumnKeys,
    insertColumn,
    deleteColumn,
  };
}
