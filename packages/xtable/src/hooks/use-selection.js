import { watch } from 'vue';
import { getRowId } from '../utils/row';
import {
  resolveStrictKeys,
  syncDescendantKeys,
  syncAncestorKeys,
  resolveShiftRange,
} from '../utils/selection-key-ops';
import { useSelectionState } from './use-selection-state';
import { createSelectionAll } from './create-selection-all';

/**
 * 管理行勾选、树级联、Shift 范围选择及受控选择事件
 * @param {object} options - 表格属性、事件、数据源、选择配置与行索引
 * @param {Record<string, *>} options.props - 表格属性
 * @param {(event: string, ...args: Array<*>) => void} options.emit - 事件派发函数
 * @param {{ data: Array<object>, total: number }} options.dataSource - 响应式数据源
 * @param {import('vue').Ref<object>} options.selectionColumn - 选择列配置
 * @param {import('vue').Ref<Function>} options.selectableFn - 行可选性判断函数
 * @param {import('vue').Ref<Array<object>>} options.selectableRows - 可选根行
 * @param {import('vue').Ref<string>} options.childrenKey - 子节点字段
 * @param {import('vue').Ref<boolean>} options.checkStrictly - 严格选择状态
 * @param {{ index: import('vue').ShallowRef<object> }} options.rowIndex - 行及父子关系索引（读 `index.value.*`）
 * @returns {{
 *   mergedCheckedKeySet: import('vue').ComputedRef<Set<string>>,
 *   mergedIndeterminateKeySet: import('vue').ComputedRef<Set<string>>,
 *   isAllChecked: import('vue').ComputedRef<boolean>,
 *   isIndeterminate: import('vue').ComputedRef<boolean>,
 *   doCheck: (rowKeyVal: string|number, rowInfo: object) => void,
 *   doUncheck: (rowKeyVal: string|number, rowInfo: object) => void,
 *   doCheckAll: () => void,
 *   doUncheckAll: () => void,
 *   toggleAllSelection: (selected?: boolean) => void,
 *   clearSelection: () => void,
 *   toggleRowSelection: (row: object, selected?: boolean) => void,
 *   onRowCheck: (row: object, options?: {
 *     selected?: boolean,
 *     event?: MouseEvent
 *   }) => void
 * }} 选择状态及单行、范围、全选操作接口
 */
export function useSelection({
  props,
  emit,
  dataSource,
  selectionColumn,
  selectableFn,
  selectableRows,
  childrenKey,
  checkStrictly,
  rowIndex,
}) {
  // --- 状态 ---
  // Shift 连续选择锚点（非响应式）；勾选 key 状态由 useSelectionState 持有
  let shiftAnchorKey = null;

  // --- 派生 ---
  const {
    uncontrolledCheckedRowKeys,
    mergedCheckedRowKeys,
    mergedCheckedKeySet,
    mergedIndeterminateKeySet,
    selectableKeySet,
    isIndeterminate,
    isAllChecked,
  } = useSelectionState({
    props,
    selectableRows,
    checkStrictly,
    rowIndex,
  });

  // --- 方法 ---
  /**
   * 读取当前行标识到行对象的索引
   * @returns {Map<string, object>} 行对象索引
   */
  function getKeyRowMap() {
    return rowIndex.index.value.byKey;
  }

  /**
   * 按选择标识顺序收集仍存在于行索引中的行
   * @param {Set<string>} keySet - 已选标识集合
   * @param {Map<string, object>} rowMap - 行对象索引
   * @returns {Array<object>} 已选且存在的行
   */
  function collectSelectedRows(keySet, rowMap) {
    const rows = [];

    keySet.forEach((k) => {
      const row = rowMap.get(k);

      if (row) rows.push(row);
    });

    return rows;
  }

  /**
   * 保存非受控选择并派发包含行数据与操作元信息的标识更新事件
   * @param {object} options - 选择更新上下文
   * @param {Array<string>} options.keys - 新的选择标识
   * @param {string} options.action - 选择操作名
   * @param {object} options.row - 可选的操作目标行
   */
  function doUpdateCheckedRowKeys({ keys, action, row }) {
    // 受控模式只派发事件，避免切回非受控时冒出陈旧 keys
    if (props.checkedRowKeys == null) {
      uncontrolledCheckedRowKeys.value = keys;
    }

    const rowMap = getKeyRowMap();

    const keySet = new Set(keys);

    const rows = collectSelectedRows(keySet, rowMap);

    emit('update:checkedRowKeys', keys, rows, { row, action });
  }

  /**
   * 根据严格选择配置更新目标标识，非严格模式同步后代与祖先状态
   * @param {Array<string>} baseKeys - 原选择标识
   * @param {Array<string>} targetKeys - 待操作标识
   * @param {boolean} checked - 目标勾选状态
   * @returns {Array<string>} 级联更新后的选择标识
   */
  function cascadeKeys(baseKeys, targetKeys, checked) {
    const { rowKey: rowKeyProp } = props;

    const cKey = childrenKey.value;

    if (checkStrictly.value)
      return resolveStrictKeys(baseKeys, targetKeys, checked);

    const rowMap = getKeyRowMap();

    const parentMap = rowIndex.index.value.parentOf;

    const selectedKeySet = new Set(baseKeys);

    const treeKeys = { childrenKey: cKey, rowKey: rowKeyProp };

    for (const k of targetKeys) {
      const node = rowMap.get(k);

      if (node) {
        syncDescendantKeys(selectedKeySet, node, treeKeys, checked);
        syncAncestorKeys(selectedKeySet, k, parentMap, treeKeys);
      }
    }

    return [...selectedKeySet];
  }

  /**
   * 比较两组选择键是否表示同一集合
   * @param {Array<string>} a - 原键列表
   * @param {Array<string>} b - 新键列表
   * @returns {boolean} 是否同集
   */
  function isSameKeySet(a, b) {
    if (a.length !== b.length) return false;

    const set = new Set(a);

    for (let i = 0; i < b.length; i += 1) {
      if (!set.has(b[i])) return false;
    }

    return true;
  }

  /**
   * 更新单行及其级联选择，保存 Shift 锚点并按需派发选择事件
   * @param {string|number} rowKeyVal - 行标识
   * @param {object} rowInfo - 目标行数据
   * @param {boolean} checked - 目标勾选状态
   * @param {{ emitSelect?: boolean }} [options] - 事件选项
   * @param {boolean} [options.emitSelect] - 是否派发 select（公开 API 切换时为 false）
   */
  function doToggleSingleRow(
    rowKeyVal,
    rowInfo,
    checked,
    { emitSelect = true } = {},
  ) {
    if (props.loading) return;

    const keyStr = String(rowKeyVal);

    const currentKeys = mergedCheckedRowKeys.value.map(String);

    const newKeys = cascadeKeys(currentKeys, [keyStr], checked);

    if (isSameKeySet(currentKeys, newKeys)) return;

    doUpdateCheckedRowKeys({
      keys: newKeys,
      action: checked ? 'check' : 'uncheck',
      row: rowInfo,
    });

    shiftAnchorKey = keyStr;

    const rowMap = getKeyRowMap();

    const keySet = new Set(newKeys);

    const selection = collectSelectedRows(keySet, rowMap);

    if (emitSelect) emit('select', selection, rowInfo);

    emit('selection-change', selection);
  }

  /**
   * 勾选指定行并应用树级联规则
   * @param {string|number} rowKeyVal - 行标识
   * @param {object} rowInfo - 目标行数据
   */
  function doCheck(rowKeyVal, rowInfo) {
    doToggleSingleRow(rowKeyVal, rowInfo, true);
  }

  /**
   * 取消指定行勾选并应用树级联规则
   * @param {string|number} rowKeyVal - 行标识
   * @param {object} rowInfo - 目标行数据
   */
  function doUncheck(rowKeyVal, rowInfo) {
    doToggleSingleRow(rowKeyVal, rowInfo, false);
  }

  /**
   * 更新锚点到目标行的范围选择，无法解析范围时仅重设锚点
   * @param {string} keyStr - 目标行标识
   * @param {boolean} isSelected - 范围目标勾选状态
   * @param {object} row - 目标行数据
   * @returns {boolean} 是否已处理有效的范围选择
   */
  function doShiftSelect(keyStr, isSelected, row) {
    const { rowKey: rowKeyProp } = props;

    const range = resolveShiftRange(
      shiftAnchorKey,
      keyStr,
      selectableRows.value,
      rowKeyProp,
    );

    if (!range) {
      shiftAnchorKey = keyStr;

      return false;
    }

    const currentKeys = mergedCheckedRowKeys.value.map(String);

    const newKeys = cascadeKeys(currentKeys, range.rangeKeys, isSelected);

    doUpdateCheckedRowKeys({
      keys: newKeys,
      action: isSelected ? 'check' : 'uncheck',
      row,
    });
    shiftAnchorKey = keyStr;

    const rowMap = getKeyRowMap();

    const keySet = new Set(newKeys);

    const selection = collectSelectedRows(keySet, rowMap);

    emit('select', selection, row);
    emit('selection-change', selection);

    return true;
  }

  /**
   * 处理行勾选交互，支持显式目标状态与 Shift 连续选择
   * @param {object} row - 目标行数据
   * @param {{
   *   selected?: boolean,
   *   event?: MouseEvent
   * }} [options] - 勾选交互选项，默认空对象
   * @param {boolean} [options.selected] - 目标勾选状态，未指定时取反
   * @param {MouseEvent} [options.event] - 可包含 Shift 状态的原始事件
   */
  function onRowCheck(row, { selected, event } = {}) {
    const { rowKey: rowKeyProp } = props;

    const rowId = getRowId(row, rowKeyProp);

    const keySet = mergedCheckedKeySet.value;

    const isChecked = keySet.has(rowId);

    const isSelected = selected === undefined ? !isChecked : selected;

    if (event?.shiftKey && shiftAnchorKey !== null) {
      const handled = doShiftSelect(rowId, isSelected, row);

      if (handled) return;
    }

    if (isSelected) {
      doCheck(rowId, row);
    } else {
      doUncheck(rowId, row);
    }
  }

  const { doCheckAll, doUncheckAll, toggleAllSelection } = createSelectionAll({
    props,
    emit,
    selectionColumn,
    selectableRows,
    isAllChecked,
    isIndeterminate,
    cascadeKeys,
    doUpdateCheckedRowKeys,
    getKeyRowMap,
    collectSelectedRows,
    mergedCheckedRowKeys,
  });

  /**
   * 清空选择标识并派发空选择列表；已空时不再通知
   */
  function clearSelection() {
    if (mergedCheckedRowKeys.value.length === 0) return;

    doUpdateCheckedRowKeys({ keys: [], action: 'uncheckAll' });
    emit('selection-change', []);
  }

  /**
   * 通过公共接口设置或切换指定行选择，不执行 Shift 范围交互
   * 不派发 select，仅在状态变化时派发 selection-change
   * @param {object} row - 目标行数据
   * @param {boolean|undefined} selected - 指定勾选状态，未指定时取反
   * @param {boolean} [ignoreSelectable] - 为 false 时尊重 selectable
   */
  function toggleRowSelection(row, selected, ignoreSelectable = true) {
    const { rowKey: rowKeyProp } = props;

    const rowId = getRowId(row, rowKeyProp);

    if (!ignoreSelectable) {
      const fn = selectableFn.value;

      if (fn) {
        const index = selectableRows.value.findIndex(
          (item) => getRowId(item, rowKeyProp) === rowId,
        );

        if (index < 0 || !fn(row, index)) return;
      }
    }

    const keySet = mergedCheckedKeySet.value;

    const isChecked = keySet.has(rowId);

    const isSelected = selected === undefined ? !isChecked : selected;

    doToggleSingleRow(rowId, row, isSelected, { emitSelect: false });
  }

  /**
   * 返回当前已选行的浅拷贝
   * @returns {Array<object>} 已选行列表
   */
  function getSelectionRows() {
    const keySet = mergedCheckedKeySet.value;

    return collectSelectedRows(keySet, getKeyRowMap()).slice();
  }

  /**
   * 返回当前半选行的浅拷贝
   * @returns {Array<object>} 半选行列表
   */
  function getHalfSelectionRows() {
    const keySet = mergedIndeterminateKeySet.value;

    return collectSelectedRows(keySet, getKeyRowMap()).slice();
  }

  // --- 侦听 ---
  // 数据集变化时清零 Shift 锚点，避免跨数据集误触批量选
  watch(
    () => dataSource.data,
    () => {
      shiftAnchorKey = null;
    },
  );

  return {
    mergedCheckedKeySet,
    mergedIndeterminateKeySet,
    selectableKeySet,
    isAllChecked,
    isIndeterminate,
    doCheck,
    doUncheck,
    doCheckAll,
    doUncheckAll,
    toggleAllSelection,
    clearSelection,
    toggleRowSelection,
    getSelectionRows,
    getHalfSelectionRows,
    onRowCheck,
  };
}
