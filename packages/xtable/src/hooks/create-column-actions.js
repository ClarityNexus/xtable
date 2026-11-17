import { IS_SPECIAL_TYPE } from '../constants/column';
import { isLeftFixed } from '../utils/column-fixed';
import {
  readColumnKey,
  freezeThrough,
  getColumnLocator,
  getColumnDeep,
  unfreezeLeft,
  insertBeside,
  removeColumn,
  leafCount,
} from '../utils/column-tree';

/**
 * 组装列树结构变更动作（非 setup hook：冻结 / 插入 / 删除等，注入依赖后返回闭包）
 * @param {object} options - 依赖注入
 * @param {import('vue').Ref<Array<object>>} options.tableColumns - 完整列树
 * @param {(cols: Array<object>) => void} options.commitDataColumns - 归一并提交数据列
 * @param {(field: string) => (object|undefined)} options.getColumnByField - 按字段查找列
 * @param {import('vue').ComputedRef<Array<object>>} options.leafColumns - 可见叶子列
 * @returns {{
 *   freezeColumns: (field: string) => void,
 *   unfreezeColumns: () => void,
 *   listFrozenColumnKeys: () => Array<string>,
 *   insertColumn: (field: string, side: 'before'|'after') => (string|undefined),
 *   deleteColumn: (field: string) => void
 * }} 列结构操作接口
 */
export function createColumnActions({
  tableColumns,
  commitDataColumns,
  getColumnByField,
  leafColumns,
}) {
  // --- 方法 ---
  /**
   * 读取排除顶层特殊功能列的数据列配置
   * @returns {Array<object>} 顶层数据列列表
   */
  function dataColumns() {
    return tableColumns.value.filter((col) => !col[IS_SPECIAL_TYPE]);
  }

  /**
   * 冻结目标列及之前的数据列并更新列树
   * @param {string} field - 目标列定位字段
   */
  function freezeColumns(field) {
    if (field == null) return;

    commitDataColumns(freezeThrough(dataColumns(), field));
  }

  /**
   * 取消数据列左固定状态并重新提交列树
   */
  function unfreezeColumns() {
    commitDataColumns(unfreezeLeft(dataColumns()));
  }

  /**
   * 在目标列旁插入带唯一字段和默认标题宽度的新列
   * @param {string} field - 目标列定位字段
   * @param {string} side - 插入方向 before 或 after
   * @returns {string|undefined} 新列字段，无目标字段时为 undefined
   */
  function insertColumn(field, side) {
    if (field == null || (side !== 'before' && side !== 'after'))
      return undefined;

    const current = dataColumns();

    const target = getColumnDeep(
      current,
      (col) => !col.children?.length && getColumnLocator(col) === field,
    );

    if (!target) return undefined;

    const base = `column_${Date.now().toString(36)}`;

    let prop = base;

    let suffix = 0;

    while (getColumnByField(prop)) {
      suffix += 1;
      prop = `${base}_${suffix}`;
    }

    commitDataColumns(
      insertBeside(dataColumns(), field, side, {
        prop,
        key: prop,
        label: `新列${leafCount(dataColumns()) + 1}`,
        width: 120,
      }),
    );

    return prop;
  }

  /**
   * 删除指定数据列，同时保留至少一个数据叶子列
   * @param {string} field - 待删除列定位字段
   */
  function deleteColumn(field) {
    if (field == null) return;

    const current = dataColumns();

    if (leafCount(current) <= 1) return;

    const next = removeColumn(current, field);

    if (!leafCount(next)) return;

    commitDataColumns(next);
  }

  /**
   * 列出当前左固定叶子列的标识
   * @returns {Array} 左固定列标识列表
   */
  function listFrozenColumnKeys() {
    return leafColumns.value
      .filter((col) => isLeftFixed(col))
      .map((col, index) => readColumnKey(col, index));
  }

  return {
    freezeColumns,
    unfreezeColumns,
    listFrozenColumnKeys,
    insertColumn,
    deleteColumn,
  };
}
