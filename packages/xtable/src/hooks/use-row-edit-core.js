import { onScopeDispose } from 'vue';
import {
  setRowMarkedEditable,
  isRowKeepEditable,
  transferRowMeta,
} from '@claritynexus/shared';
import { getRowId, isSameRowByKey } from '../utils/row';

/**
 * 行补丁、延迟编辑与编辑行切换（与 history.push 环依赖：history 稍后注入）
 * 含 onScopeDispose，须在 setup / 作用域内调用
 * @param {object} options - 数据源、当前行与历史依赖
 * @param {Record<string, *>} options.props - 表格属性（含 rowKey）
 * @param {{ data: Array<object>, total: number }} options.dataSource - 浅响应数据源
 * @param {import('vue').ComputedRef<string>} options.childrenKey - 子节点字段名
 * @param {import('vue').Ref<object|undefined>} options.currentRow - 当前行引用
 * @param {import('vue').Ref<object|undefined>} options.oldRow - 切换前的当前行引用
 * @param {() => ((row: object) => {
 *   parent: object|null,
 *   index: number
 * }|null)|null} options.getLocateEditedRow - 读取行在树中的定位器
 * @param {() => ((prev: object, next: object) => void)|null} options.getOnRowIdentityChange - 读取行标识变更监听
 * @param {() => boolean} options.getInsertRowsActive - 是否处于追加行事务
 * @param {() => object|undefined} options.getEditingRow - 读取当前编辑行
 * @param {(row: object) => void} options.setEditingRow - 设置当前编辑行
 * @param {(row: object) => void} options.snapshotRow - 登记编辑前原始快照
 * @param {() => ReturnType<typeof import('../utils/edit-history').createEditHistory>} options.getHistory - 读取编辑历史实例
 * @param {(val: object|undefined) => void} options.setOldRow - 设置旧当前行
 * @param {(row?: object|null) => void} options.setCurrentRow - 设置当前行
 * @param {() => boolean} options.isSingleSelection - 是否为单选编辑模式
 * @returns {{
 *   commitRowPatch: (row: object|null|undefined, patch: Record<string, *>) => object|null|undefined,
 *   flushDeferredCellEdit: () => object|null,
 *   replaceRowValue: (
 *     row: object|null|undefined,
 *     prop: string,
 *     value: unknown,
 *     options?: { deferIdentity?: boolean }
 *   ) => object|null|undefined,
 *   setCurrentEditingRow: (row: object) => void,
 *   setSingleSelectionEditingRow: (data: Array<object>, row: object) => void,
 *   setMultiSelectionEditingRow: (row: object, editable?: boolean) => void
 * }} 行编辑核心 API
 */
export function useRowEditCore({
  props,
  dataSource,
  childrenKey,
  currentRow,
  oldRow,
  getLocateEditedRow,
  getOnRowIdentityChange,
  getInsertRowsActive,
  getEditingRow,
  setEditingRow,
  snapshotRow,
  getHistory,
  setOldRow,
  setCurrentRow,
  isSingleSelection,
}) {
  // --- 方法 ---
  /**
   * 优先使用行索引定位，否则递归查找并替换树中的行对象
   * @param {Array<object>} nodes - 当前层级的行数组或树根
   * @param {object} prev - 待替换的原行引用
   * @param {object} next - 替换后的新行对象
   * @param {string} cKey - 子节点字段名
   * @returns {boolean} 是否成功替换
   */
  function swapInTree(nodes, prev, next, cKey) {
    if (!Array.isArray(nodes)) return false;

    const spot = getLocateEditedRow()?.(prev);

    if (spot) {
      const list = spot.parent ? spot.parent[cKey] : nodes;

      if (Array.isArray(list) && list[spot.index] === prev) {
        list[spot.index] = next;

        return true;
      }
    }

    const index = nodes.indexOf(prev);

    if (index !== -1) {
      nodes[index] = next;

      return true;
    }

    for (let i = 0; i < nodes.length; i += 1) {
      const children = nodes[i][cKey];

      if (Array.isArray(children) && swapInTree(children, prev, next, cKey)) {
        return true;
      }
    }

    return false;
  }

  let deferredCellEdit = null;

  let flushDeferredCellEdit = () => null;

  /**
   * 合并行补丁并同步当前行、编辑行与外部索引引用
   * @param {object|null|undefined} row - 待补丁的行
   * @param {Record<string, *>} [patch] - 字段补丁，空对象时仅刷新引用
   * @returns {object|null|undefined} 补丁后的行对象
   */
  function commitRowPatch(row, patch) {
    if (!row) return row;

    if (deferredCellEdit) {
      const deferredRow = deferredCellEdit.row;

      const flushed = flushDeferredCellEdit();

      if (row === deferredRow && flushed) {
        if (!patch || Object.keys(patch).length === 0) return flushed;

        row = flushed;
      }
    }

    const next = { ...row, ...patch };

    if (
      getInsertRowsActive() &&
      getRowId(next, props.rowKey) !== getRowId(row, props.rowKey)
    )
      throw new Error('Row insertion transactions cannot change row keys');

    swapInTree(dataSource.data, row, next, childrenKey.value);

    if (currentRow.value === row) currentRow.value = next;

    if (oldRow.value === row) oldRow.value = next;

    if (getEditingRow() === row) setEditingRow(next);

    transferRowMeta(row, next);
    getOnRowIdentityChange()?.(row, next);

    return next;
  }

  flushDeferredCellEdit = () => {
    if (!deferredCellEdit) return null;

    const { row, prop, baseline, id } = deferredCellEdit;

    deferredCellEdit = null;

    const value = row[prop];

    if (Object.is(value, baseline)) return row;

    getHistory().push({ id, prop, prev: baseline, next: value });

    return commitRowPatch(row, {});
  };

  // --- 生命周期 ---
  onScopeDispose(() => {
    flushDeferredCellEdit();
  });

  /**
   * 单选模式下切换编辑行并登记快照
   * @param {Array<object>} data - 数据源根数组（用于树内定位）
   * @param {object} row - 进入编辑的目标行
   */
  function setSingleSelectionEditingRow(data, row) {
    flushDeferredCellEdit();

    snapshotRow(row);

    const editingRow = getEditingRow();

    if (editingRow && editingRow !== row) {
      setRowMarkedEditable(editingRow, false);
      commitRowPatch(editingRow, {});
    }

    setRowMarkedEditable(row, true);
    setEditingRow(commitRowPatch(row, {}));
  }

  /**
   * 多选模式下切换当前行与可编辑标记
   * @param {object} row - 进入编辑的目标行
   * @param {boolean} [editable] - 是否标记为可编辑，默认 true
   */
  function setMultiSelectionEditingRow(row, editable = true) {
    if (currentRow.value && isSameRowByKey(currentRow.value, row, props.rowKey))
      return;

    flushDeferredCellEdit();

    snapshotRow(row);

    setOldRow(currentRow.value);

    setRowMarkedEditable(row, editable);
    const next = commitRowPatch(row, {});

    setCurrentRow(next);

    if (oldRow.value == null) return;

    if (isRowKeepEditable(oldRow.value)) return;

    setRowMarkedEditable(oldRow.value, false);
    commitRowPatch(oldRow.value, {});
  }

  /**
   * 按选择模式切换当前编辑行
   * @param {object} row - 进入编辑的目标行
   */
  function setCurrentEditingRow(row) {
    if (isSingleSelection()) {
      setSingleSelectionEditingRow(dataSource.data, row);
    } else {
      setMultiSelectionEditingRow(row);
    }
  }

  /**
   * 更新单元格字段，并登记原始快照与单元格编辑历史
   * @param {object|null|undefined} row - 目标行
   * @param {string} prop - 字段名
   * @param {unknown} value - 新值
   * @param {{ deferIdentity?: boolean }} [options] - deferIdentity 为 true 时延迟提交历史
   * @returns {object|null|undefined} 更新后的行对象
   */
  function replaceRowValue(row, prop, value, options) {
    if (!row) return row;

    if (options?.deferIdentity) {
      if (Object.is(row[prop], value)) return row;

      if (
        !deferredCellEdit ||
        deferredCellEdit.row !== row ||
        deferredCellEdit.prop !== prop
      ) {
        if (deferredCellEdit) flushDeferredCellEdit();

        snapshotRow(row);

        deferredCellEdit = {
          row,
          prop,
          baseline: row[prop],
          id: getRowId(row, props.rowKey),
        };
      }

      row[prop] = value;

      return row;
    }

    if (
      deferredCellEdit &&
      deferredCellEdit.row === row &&
      deferredCellEdit.prop === prop
    ) {
      row[prop] = value;

      return flushDeferredCellEdit() ?? row;
    }

    if (deferredCellEdit) flushDeferredCellEdit();

    if (Object.is(row[prop], value)) return row;

    const prev = row[prop];

    snapshotRow(row);

    const next = commitRowPatch(row, { [prop]: value });

    getHistory().push({
      id: getRowId(row, props.rowKey),
      prop,
      prev,
      next: value,
    });

    return next;
  }

  return {
    commitRowPatch,
    flushDeferredCellEdit: () => flushDeferredCellEdit(),
    replaceRowValue,
    setCurrentEditingRow,
    setSingleSelectionEditingRow,
    setMultiSelectionEditingRow,
  };
}
