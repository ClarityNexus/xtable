import { getPropValue } from './get';

export {
  isInternalRowProp,
  transferRowMeta,
  transferRowEditMeta,
  isRowMarkedEditable,
  setRowMarkedEditable,
  isRowKeepEditable,
  setRowKeepEditable,
  getRowInternalId,
  ensureRowInternalId,
  getRowLevel,
  setRowLevel,
  getRowTreeIndex,
  setRowTreeIndex,
  isGroupRow,
  isGroupFooter,
  getGroupKey,
  getGroupField,
  getGroupValue,
  getGroupCount,
  getGroupChildren,
  setGroupChildren,
  getGroupAggregates,
  setGroupAggregates,
  createGroupRow,
  createGroupFooterRow,
} from './row-meta';

/**
 * 列是否声明为始终可编辑（不依赖行进入编辑态）
 *
 * 支持：
 * - `'ALL'` / `true`：始终可编
 * - `Function`：按行求值，真值视为始终可编
 * - 其它（含 `false` / 未配置）：不开启列级始终可编；行编辑态仍可编，禁用请用 `readonly`
 * @param {{
 *   editable?: boolean|string|((row: object, column?: object, index?: number) => boolean),
 *   [key: string]: unknown
 * }} col - 列配置
 * @param {object} [row] - 当前行，函数形式求值时使用
 * @param {number} [index] - 行索引，传给 editable 函数
 * @returns {boolean} 是否列级始终可编辑
 */
export function isColumnAlwaysEditable(col, row, index) {
  const { editable } = col ?? {};

  if (editable === 'ALL' || editable === true) return true;

  if (typeof editable === 'function')
    return !!getPropValue(editable, row, col, index);

  return false;
}
