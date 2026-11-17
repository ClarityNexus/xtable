import { COL_KEYS } from '@/constants/column-keys';

/**
 * 按示例开关组合行、单元格、表头样式及只读和排序策略
 * @param {{
 *   useRowClass: import('vue').Ref<boolean>,
 *   useRowStyle: import('vue').Ref<boolean>,
 *   useRowProps: import('vue').Ref<boolean>,
 *   useReadonlyFn: import('vue').Ref<boolean>,
 *   useCellClass: import('vue').Ref<boolean>,
 *   useCellStyle: import('vue').Ref<boolean>,
 *   useCellProps: import('vue').Ref<boolean>,
 *   useCustomNextSortOrderCol: import('vue').Ref<boolean>,
 *   useHeaderCellClass: import('vue').Ref<boolean>,
 *   useHeaderRowStyle: import('vue').Ref<boolean>,
 *   useHeaderCellStyle: import('vue').Ref<boolean>,
 *   useHeaderRowClass: import('vue').Ref<boolean>
 * }} state - 样式、只读和排序策略的响应式开关
 * @param {import('vue').Ref<boolean>} state.useRowClass - 行类名开关引用
 * @param {import('vue').Ref<boolean>} state.useRowStyle - 行样式开关引用
 * @param {import('vue').Ref<boolean>} state.useRowProps - 行属性开关引用
 * @param {import('vue').Ref<boolean>} state.useReadonlyFn - 函数式只读开关引用
 * @param {import('vue').Ref<boolean>} state.useCellClass - 单元格类名开关引用
 * @param {import('vue').Ref<boolean>} state.useCellStyle - 单元格样式开关引用
 * @param {import('vue').Ref<boolean>} state.useCellProps - 单元格属性开关引用
 * @param {import('vue').Ref<boolean>} state.useCustomNextSortOrderCol - 自定义排序轮转开关引用
 * @param {import('vue').Ref<boolean>} state.useHeaderCellClass - 表头单元格类名开关引用
 * @param {import('vue').Ref<boolean>} state.useHeaderRowStyle - 表头行样式开关引用
 * @param {import('vue').Ref<boolean>} state.useHeaderCellStyle - 表头单元格样式开关引用
 * @param {import('vue').Ref<boolean>} state.useHeaderRowClass - 表头行类名开关引用
 * @returns {{
 *   onRowClass: (context: {row: {rating: number}}) => string,
 *   onRowStyle: (context: {rowIndex: number}) => {backgroundColor: string}|null,
 *   onRowPropsCallback: (row: {rating: number}) => {'data-row-level'?: 'high'},
 *   readonlyFn: (row: {rating: number}) => boolean,
 *   onCellClass: (context: {
 *     row: {
 *       rating: number,
 *       salesQty: number
 *     },
 *     column: {prop?: string}
 *   }) => string,
 *   onCellStyleCallback: (context: {
 *     row: {rating: number},
 *     column: {prop?: string}
 *   }) => {
 *     backgroundColor: string,
 *     color: string,
 *     fontWeight: string
 *   }|null,
 *   onCellPropsCallback: (_row: object, column: {prop?: string}|null|undefined) => {style?: {boxShadow: string}},
 *   customColumnSortOrder: (currentOrder: 'ascending'|'descending'|null) => 'ascending'|'descending'|null,
 *   onHeaderCellClass: (context: {column: {prop?: string}}) => string,
 *   onHeaderRowStyleCallback: () => {'--pg-header-bg': string}|null,
 *   onHeaderCellStyleCallback: (context: {column: {prop?: string}}) => {
 *     backgroundColor: string,
 *     color: string
 *   }|null,
 *   onHeaderRowClass: (context: {rowIndex: number}) => string
 * }} 表格样式与行为回调
 */
export function createStyleCallbacks({
  useRowClass,
  useRowStyle,
  useRowProps,
  useReadonlyFn,
  useCellClass,
  useCellStyle,
  useCellProps,
  useCustomNextSortOrderCol,
  useHeaderCellClass,
  useHeaderRowStyle,
  useHeaderCellStyle,
  useHeaderRowClass,
}) {
  return {
    /**
     * 启用行类名时按评分区分高分行与低分行
     * @param {{row: {rating: number}}} context - 包含行数据的上下文
     * @param {{rating: number}} context.row - 当前行评分，其他业务字段不参与判断
     * @returns {string} 评分样式类名或空字符串
     */
    onRowClass({ row }) {
      if (!useRowClass.value) return '';

      if (row[COL_KEYS.RATING] >= 4) return 'playground-row-high-rating';

      if (row[COL_KEYS.RATING] <= 2) return 'playground-row-low-rating';

      return '';
    },

    /**
     * 启用行样式时为奇数索引行设置背景色
     * @param {{rowIndex: number}} context - 包含行索引的上下文
     * @param {number} context.rowIndex - 当前行索引
     * @returns {{backgroundColor: string}|null} 行背景样式或不覆盖样式
     */
    onRowStyle({ rowIndex }) {
      if (!useRowStyle.value) return null;

      if (rowIndex % 2 === 1) return { backgroundColor: '#f5f7fa' };

      return null;
    },

    /**
     * 启用行属性时为高评分行添加等级属性
     * @param {{rating: number}} row - 当前行评分
     * @returns {{'data-row-level'?: 'high'}} 追加到行元素的属性
     */
    onRowPropsCallback(row) {
      if (!useRowProps.value) return {};

      if (row[COL_KEYS.RATING] >= 4) return { 'data-row-level': 'high' };

      return {};
    },

    /**
     * 启用函数式只读时禁止编辑低评分行
     * @param {{rating: number}} row - 当前行评分
     * @returns {boolean} 该行是否只读
     */
    readonlyFn(row) {
      if (!useReadonlyFn.value) return false;

      return row[COL_KEYS.RATING] <= 2;
    },

    /**
     * 启用单元格类名时标记低评分或高销量单元格
     * @param {{
     *   row: {
     *     rating: number,
     *     salesQty: number
     *   },
     *   column: {prop?: string}
     * }} context - 包含行数据与列配置的上下文
     * @param {{
     *   rating: number,
     *   salesQty: number
     * }} context.row - 当前行评分与销量
     * @param {{prop?: string}} context.column - 当前列字段
     * @returns {string} 单元格类名或空字符串
     */
    onCellClass({ row, column }) {
      if (!useCellClass.value) return '';

      if (column.prop === COL_KEYS.RATING && row[COL_KEYS.RATING] <= 2)
        return 'playground-cell-negative';

      if (column.prop === COL_KEYS.SALES_QTY && row[COL_KEYS.SALES_QTY] > 800)
        return 'playground-cell-highlight';

      return '';
    },

    /**
     * 启用单元格样式时按评分设置评分列的背景与文字颜色
     * @param {{
     *   row: {rating: number},
     *   column: {prop?: string}
     * }} context - 包含行数据与列配置的上下文
     * @param {{rating: number}} context.row - 当前行评分
     * @param {{prop?: string}} context.column - 当前列字段
     * @returns {{
     *   backgroundColor: string,
     *   color: string,
     *   fontWeight: string
     * }|null} 评分样式或不覆盖样式
     */
    onCellStyleCallback({ row, column }) {
      if (!useCellStyle.value) return null;

      if (column.prop !== COL_KEYS.RATING) return null;

      if (row[COL_KEYS.RATING] >= 4)
        return {
          backgroundColor: '#f6ffed',
          color: '#237804',
          fontWeight: '700',
        };

      return {
        backgroundColor: '#fff1f0',
        color: '#cf1322',
        fontWeight: '700',
      };
    },

    /**
     * 启用单元格属性时为产品名称列添加内侧阴影
     * @param {object} _row - 行数据，此示例不使用
     * @param {{prop?: string}|null|undefined} column - 列字段配置
     * @returns {{style?: {boxShadow: string}}} 追加到单元格的阴影样式
     */
    onCellPropsCallback(_row, column) {
      if (!useCellProps.value) return {};

      if (column?.prop === COL_KEYS.NAME)
        return { style: { boxShadow: 'inset 3px 0 0 #52c41a' } };

      return {};
    },

    /**
     * 启用自定义排序轮转时在升序与降序之间切换
     * @param {'ascending'|'descending'|null} currentOrder - 当前排序方向
     * @returns {'ascending'|'descending'|null} 下一排序方向，未启用时返回空值
     */
    customColumnSortOrder(currentOrder) {
      if (!useCustomNextSortOrderCol.value) return null;

      return currentOrder === 'descending' ? 'ascending' : 'descending';
    },

    /**
     * 启用表头类名时强调销量与计划量列
     * @param {{column: {prop?: string}}} context - 包含列配置的表头上下文
     * @param {{prop?: string}} context.column - 当前表头列字段
     * @returns {string} 表头类名或空字符串
     */
    onHeaderCellClass({ column }) {
      if (!useHeaderCellClass.value) return '';

      if (
        column.prop === COL_KEYS.SALES_QTY ||
        column.prop === COL_KEYS.PLAN_QTY
      )
        return 'playground-header-em';

      return '';
    },

    /**
     * 启用表头行样式时设置示例表头背景变量
     * @returns {{'--pg-header-bg': string}|null} 表头行样式或不覆盖样式
     */
    onHeaderRowStyleCallback() {
      if (!useHeaderRowStyle.value) return null;

      return { '--pg-header-bg': '#1677ff' };
    },

    /**
     * 启用表头单元格样式时突出销量列
     * @param {{column: {prop?: string}}} context - 包含列配置的表头上下文
     * @param {{prop?: string}} context.column - 当前表头列字段
     * @returns {{
     *   backgroundColor: string,
     *   color: string
     * }|null} 表头单元格样式或不覆盖样式
     */
    onHeaderCellStyleCallback({ column }) {
      if (!useHeaderCellStyle.value) return null;

      if (column?.prop === COL_KEYS.SALES_QTY)
        return { backgroundColor: '#fff4e5', color: '#d46b08' };

      return null;
    },

    /**
     * 启用表头行类名时标记第一层表头
     * @param {{rowIndex: number}} context - 包含表头行索引的上下文
     * @param {number} context.rowIndex - 当前表头层级索引
     * @returns {string} 表头行类名或空字符串
     */
    onHeaderRowClass({ rowIndex }) {
      if (!useHeaderRowClass.value) return '';

      if (rowIndex === 0) return 'playground-header-row-primary';

      return '';
    },
  };
}
