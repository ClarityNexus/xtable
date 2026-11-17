/**
 * 组装公开 API 的交互域表面
 * @param {object} api - 已装配的表格能力（字段名对齐 createPublicApi 入参）
 * @returns {Record<string, *>} 该域公开字段
 */
export function createPublicApiInteraction(api) {
  const {
    scrollToRow,
    scrollToCell,
    scrollTo,
    setScrollTop,
    setScrollLeft,
    onCellClick,
    onCellDblClick,
    onCellContextmenu,
    onRowClick,
    onRowDblClick,
    onRowContextmenu,
  } = api;

  return {
    /**
     * 定位目标行；支持 `scrollToRow(index)` 与
     * `scrollToRow(row|rowid, fieldOrColumn?, options?)`
     * @param {number|object|string} rowOrIndex - 当前页零基索引、行对象或行 id
     * @param {number|string|object} [fieldOrColumn] - 可选列索引 / 字段 / 列配置
     * @param {{ isAlignCenter?: boolean }} [options] - `isAlignCenter` 时垂直居中目标行
     */
    scrollToRow,
    /**
     * 定位目标单元格；支持 `scrollToCell(rowIndex, columnIndex)` 与
     * `scrollToCell(row|rowid, field|column)`
     * @param {number|object|string} rowOrIndex - 当前页零基索引、行对象或行 id
     * @param {number|string|object} columnOrIndex - 零基列索引、字段或列配置
     */
    scrollToCell,
    /**
     * 设置表体偏移；支持 `(x, y)` 数字重载或 `{ left, top, index, position }`
     * @param {number|{
     *   left?: number,
     *   top?: number,
     *   index?: number,
     *   position?: string
     * }} [optionsOrX] - 横向偏移或滚动配置
     * @param {number} [yCoord] - 数字重载时的纵向偏移
     */
    scrollTo,
    /**
     * 设置纵向滚动位置
     * @param {number} [top=0] - 纵向像素偏移
     */
    setScrollTop,
    /**
     * 设置横向滚动位置
     * @param {number} [left=0] - 横向像素偏移
     */
    setScrollLeft,
    /**
     * 派发单元格点击通知
     * @param {object} row - 行数据
     * @param {object} column - 列配置
     * @param {HTMLElement} cell - 单元格元素
     * @param {MouseEvent} event - 原始点击事件
     */
    onCellClick,
    /**
     * 派发单元格双击通知
     * @param {object} row - 行数据
     * @param {object} column - 列配置
     * @param {HTMLElement} cell - 单元格元素
     * @param {MouseEvent} event - 原始双击事件
     */
    onCellDblClick,
    /**
     * 派发单元格右键通知
     * @param {object} row - 行数据
     * @param {object} column - 列配置
     * @param {HTMLElement} cell - 单元格元素
     * @param {MouseEvent} event - 原始右键事件
     */
    onCellContextmenu,
    /**
     * 派发行点击通知并按配置更新行选择和编辑状态
     * @param {object} row - 行数据
     * @param {object} column - 事件所在列
     * @param {MouseEvent} event - 原始点击事件
     */
    onRowClick,
    /**
     * 派发行双击通知并按配置开启非只读行编辑
     * @param {object} row - 行数据
     * @param {object} column - 事件所在列
     * @param {MouseEvent} event - 原始双击事件
     */
    onRowDblClick,
    /**
     * 派发行右键通知
     * @param {object} row - 行数据
     * @param {object} column - 事件所在列
     * @param {MouseEvent} event - 原始右键事件
     */
    onRowContextmenu,
  };
}
