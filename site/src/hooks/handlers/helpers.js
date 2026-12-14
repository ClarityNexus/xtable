import { numberFormat } from '@claritynexus/shared';
import { COL_KEYS } from '@/constants/column-keys';

/**
 * 为指定数值列创建随开关切换合计或均值的汇总方法
 * @param {string[]} cols - 参与汇总的列字段
 * @param {import('vue').Ref<boolean>} useAverageSummary - 控制均值模式的响应式开关
 * @returns {(context: {
 *   columns: Array<{
 *     prop?: string,
 *     [key: string]: unknown
 *   }>,
 *   data: Array<{[field: string]: unknown}>
 * }) => string[]} 按列顺序同步生成汇总文本，业务行字段由传入的数值字段集合决定
 */
function createSummaryFn(cols, useAverageSummary) {
  const numeric = new Set(cols);

  /**
   * 按当前列顺序生成汇总单元格文本
   * @param {{
   *   columns: Array<{
   *     prop?: string,
   *     [key: string]: unknown
   *   }>,
   *   data: Array<{[field: string]: unknown}>
   * }} context - 汇总上下文
   * @param {Array<{
   *   prop?: string,
   *   [key: string]: unknown
   * }>} context.columns - 当前列配置，保留列扩展字段
   * @param {Array<{[field: string]: unknown}>} context.data - 参与汇总的行数据，按传入的数值字段集合读取
   * @returns {string[]} 每列的汇总显示文本
   */
  return function summaryFn({ columns, data: rows }) {
    const average = !!useAverageSummary?.value;

    return columns.map((col, index) => {
      if (index === 0) return average ? '均值' : '合计';

      if (!numeric.has(col.prop)) return '';

      const sum = rows.reduce(
        (total, row) => total + (Number(row[col.prop]) || 0),
        0,
      );

      const value = average ? sum / (rows.length || 1) : sum;

      return numberFormat(value, average ? 2 : 0);
    });
  };
}

/**
 * 将第五列每三行合并为一个单元格，其余位置保留默认跨度
 * @param {{
 *   rowIndex: number,
 *   columnIndex: number
 * }} context - 单元格位置
 * @param {number} context.rowIndex - 行索引
 * @param {number} context.columnIndex - 列索引
 * @returns {{
 *   rowspan?: number,
 *   colspan?: number
 * }} 合并跨度，空对象表示不覆盖默认值
 */
function objectSpanMethod({ rowIndex, columnIndex }) {
  if (columnIndex === 4 && rowIndex % 3 === 0)
    return { rowspan: 3, colspan: 1 };

  if (columnIndex === 4 && rowIndex % 3 !== 0)
    return { rowspan: 0, colspan: 0 };

  return {};
}

/**
 * 将单元格原值转换为 CSV 文本，空值输出空字符串
 * @param {*} rawValue - 单元格原始值
 * @returns {string} 导出文本
 */
function csvCellFn(rawValue) {
  return rawValue != null ? String(rawValue) : '';
}

/**
 * 优先使用列标题生成 CSV 表头，无标题时使用字段名
 * @param {{
 *   label?: string,
 *   prop?: string,
 *   [key: string]: unknown
 * }} column - 列配置，保留不参与导出的扩展字段
 * @returns {string} 导出表头
 */
function csvHeaderFn(column) {
  return column.label || column.prop || '';
}

/**
 * 组合示例表格的汇总、合并及 CSV 导出回调
 * @param {import('vue').Ref<boolean>} useAverageSummary - 控制均值汇总的响应式开关
 * @returns {{
 *   summaryFn: (context: {
 *     columns: Array<{
 *       prop?: string,
 *       [key: string]: unknown
 *     }>,
 *     data: Array<{[field: string]: unknown}>
 *   }) => string[],
 *   objectSpanMethod: (context: {
 *     rowIndex: number,
 *     columnIndex: number
 *   }) => {
 *     rowspan?: number,
 *     colspan?: number
 *   },
 *   csvCellFn: (rawValue: unknown) => string,
 *   csvHeaderFn: (column: {
 *     label?: string,
 *     prop?: string,
 *     [key: string]: unknown
 *   }) => string
 * }} 可绑定到表格的辅助回调
 */
export function useHelpers(useAverageSummary) {
  const summaryFn = createSummaryFn(
    [COL_KEYS.SALES_QTY, COL_KEYS.PLAN_QTY, COL_KEYS.INVENTORY_TOTAL],
    useAverageSummary,
  );

  return {
    summaryFn,
    objectSpanMethod,
    csvCellFn,
    csvHeaderFn,
  };
}
