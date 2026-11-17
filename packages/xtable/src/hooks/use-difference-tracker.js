import { shallowRef, triggerRef, toRaw } from 'vue';
import { deepClone } from '../utils/clone';
import { getRowId, isSameRowContent, isSameRowByKey } from '../utils/row';

/**
 * 管理 keepSource 比较快照与差异行登记（无独立生命周期）
 * @param {object} options - 表格属性与开关
 * @param {Record<string, *>} options.props - 表格属性（含 rowKey）
 * @param {import('vue').ComputedRef<boolean>} options.isKeepSourceEnabled - 是否启用原始快照
 * @returns {{
 *   differenceSource: import('vue').ShallowRef<Array<object>>,
 *   comparisonSource: import('vue').ShallowRef<Array<object>>,
 *   comparisonRowMap: import('vue').ShallowRef<Map<string, object>>,
 *   snapshotRow: (row: object) => void,
 *   clearComparisonSource: () => void,
 *   insertComparisonSource: (rows: Array<object>) => void,
 *   resetComparisonSource: () => void,
 *   setDifferenceSource: (target: object) => void,
 *   getDifferenceSource: () => Array<object>,
 *   resetDifferenceSource: () => void
 * }} 差异快照状态与登记操作
 */
export function useDifferenceTracker({ props, isKeepSourceEnabled }) {
  // --- 状态 ---
  const differenceSource = shallowRef([]);

  const comparisonSource = shallowRef([]);

  const comparisonRowMap = shallowRef(new Map());

  // --- 方法 ---
  /**
   * 启用保留原始数据时，在首次编辑前保存行的深拷贝
   * @param {object} row - 待保存原始值的行
   */
  function snapshotRow(row) {
    if (!isKeepSourceEnabled.value || !row) return;

    const id = getRowId(row, props.rowKey);

    const map = comparisonRowMap.value;

    if (map.has(id)) return;

    map.set(id, deepClone(toRaw(row)));
    triggerRef(comparisonRowMap);
  }

  /**
   * 重置行比较快照与比较数据列表
   */
  function clearComparisonSource() {
    comparisonRowMap.value = new Map();
    comparisonSource.value = [];
  }

  /**
   * 为新增行登记首次编辑前的比较快照
   * @param {Array<object>} rows - 待登记的行列表
   */
  function insertComparisonSource(rows) {
    if (!isKeepSourceEnabled.value || !Array.isArray(rows)) return;

    rows.forEach((row) => snapshotRow(row));
  }

  /**
   * 清空保留原始数据产生的比较状态
   */
  function resetComparisonSource() {
    comparisonRowMap.value = new Map();
    comparisonSource.value = [];
  }

  /**
   * 对比原始快照，登记修改行或移除已恢复原值的行
   * @param {object} target - 当前行数据
   */
  function setDifferenceSource(target) {
    const { rowKey } = props;

    const source = comparisonRowMap.value.get(getRowId(target, rowKey));

    if (source && isSameRowContent(target, source)) {
      const next = differenceSource.value.filter(
        (row) => !isSameRowByKey(target, row, rowKey),
      );

      if (next.length !== differenceSource.value.length) {
        differenceSource.value = next;
      }

      return;
    }

    const current = differenceSource.value;

    const index = current.findIndex((row) =>
      isSameRowByKey(target, row, rowKey),
    );

    if (index === -1) {
      differenceSource.value = [...current, target];

      return;
    }

    const next = current.slice();

    next[index] = target;
    differenceSource.value = next;
  }

  /**
   * 获取已登记的修改行列表
   * @returns {Array<object>} 当前差异行列表
   */
  function getDifferenceSource() {
    return differenceSource.value;
  }

  /**
   * 清空修改行记录
   */
  function resetDifferenceSource() {
    differenceSource.value = [];
  }

  return {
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
  };
}
