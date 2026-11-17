/**
 * 判断列是否通过排序配置或受控排序方向声明排序能力
 * @param {object} col - 列配置
 * @returns {boolean} 是否声明排序能力
 */
export function isColumnSortable(col) {
  return (
    col.sortable != null ||
    col.sorter != null ||
    typeof col.sortOrder !== 'undefined'
  );
}

/**
 * 优先使用列级选择许可函数，否则使用表格级函数，未配置时允许选择
 * @param {object} column - 列配置
 * @param {object} row - 当前行
 * @param {number} rowIndex - 行索引
 * @param {(row: object, index?: number) => boolean} tableSelectable - 表格级选择许可函数
 * @returns {*} 选择许可函数的结果，未配置时为 true
 */
export function resolveRowSelectable(column, row, rowIndex, tableSelectable) {
  const checkFn = column?.selectable ?? tableSelectable;

  if (typeof checkFn === 'function') return checkFn(row, rowIndex);

  return true;
}
