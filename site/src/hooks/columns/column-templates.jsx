import { COL_KEYS, COL_TYPES } from '@/constants/column-keys';
import {
  filterOptions,
  categoryEnum,
  statusTagEnum,
  validationRules,
} from '@/constants/column-static-data';

/**
 * 构建含选择、展开、排序、筛选与状态展示的基础产品列
 * @param {{[field: string]: Array<string|{
 *   value: unknown,
 *   label: string
 * }>}} filterOpts - 各字段的筛选候选项映射
 * @returns {Array<{
 *   type?: string,
 *   prop?: string,
 *   label?: string,
 *   width?: number,
 *   sortable?: boolean,
 *   fixed?: string,
 *   filterOptions?: Array<string|object>,
 *   render?: Function,
 *   expandable?: Function,
 *   formatter?: Function
 * }>} 基础列配置
 */
export const baseColumnsFn = (filterOpts) => [
  {
    type: COL_TYPES.EXPAND,
    /**
     * 展示产品及销售计划的展开明细
     * @param {{row: object}} context - 展开行渲染上下文
     * @param {object} context.row - 当前产品行
     * @returns {import('vue').VNode} 展开明细节点
     */
    render: ({ row }) => (
      <>
        <p>产品名称：{row[COL_KEYS.NAME]}</p>
        <p>型号：{row[COL_KEYS.MODEL]}</p>
        <p>
          销量：{row[COL_KEYS.SALES_QTY]} / 计划量：{row[COL_KEYS.PLAN_QTY]}
        </p>
      </>
    ),
    /**
     * 禁止索引为三的倍数的产品行展开
     * @param {object} _ - 当前产品行，此回调不读取
     * @param {number} rowIndex - 当前行索引，从零开始
     * @returns {boolean} 当前行是否允许展开
     */
    expandable: (_, rowIndex) => rowIndex % 3 !== 0,
  },
  { type: COL_TYPES.SELECTION },
  { type: COL_TYPES.RADIO },
  { type: COL_TYPES.INDEX, width: 52, align: 'center', resizable: false },
  {
    prop: COL_KEYS.NAME,
    label: '产品名称',
    width: 120,
    sortable: true,
  },
  { prop: COL_KEYS.MODEL, label: '型号', width: 100 },
  {
    prop: COL_KEYS.CATEGORY,
    label: '品类',
    width: 80,
    sortable: true,
    filterOptions: filterOpts[COL_KEYS.CATEGORY],
    /**
     * 将品类原值映射为带图标的名称
     * @param {object} row - 当前产品行，此回调不读取
     * @param {object} col - 当前列配置，此回调不读取
     * @param {string} val - 品类原值
     * @returns {string} 枚举名称或未匹配的原值
     */
    formatter: (row, col, val) => categoryEnum[val] || val,
  },
  { prop: COL_KEYS.SALES_QTY, label: '销量', width: 80, sortable: true },
  { prop: COL_KEYS.PLAN_QTY, label: '计划量', width: 80 },
  {
    prop: COL_KEYS.INVENTORY_TOTAL,
    label: '库存',
    width: 80,
    sortable: true,
  },
  { prop: COL_KEYS.SUPPLIER, label: '供应商', width: 100, sortable: true },
  {
    prop: COL_KEYS.LOGISTICS_MODE,
    label: '运输',
    width: 80,
    filterOptions: filterOpts[COL_KEYS.LOGISTICS_MODE],
  },
  {
    prop: COL_KEYS.TRANSPORT_DAYS,
    label: '天数',
    width: 70,
    sortable: true,
  },
  {
    prop: COL_KEYS.RATING,
    label: '评分',
    width: 100,
    /**
     * 按产品评分显示五颗实心或空心星
     * @param {{row: object}} context - 单元格渲染上下文
     * @param {object} context.row - 包含评分的产品行
     * @returns {import('vue').VNode} 评分节点
     */
    render: ({ row }) => {
      const stars =
        '★'.repeat(row[COL_KEYS.RATING]) + '☆'.repeat(5 - row[COL_KEYS.RATING]);

      return <span class="site-stars">{stars}</span>;
    },
  },
  { prop: COL_KEYS.MARKET_SHARE, label: '市场份额%', width: 90 },
  { prop: COL_KEYS.CREDIT_LEVEL, label: '信用', width: 70 },
  {
    prop: COL_KEYS.SERVICE_STATION,
    label: '服务站',
    width: 80,
    sortable: true,
  },
  {
    prop: COL_KEYS.STATUS,
    label: '状态',
    width: 100,
    fixed: 'right',
    /**
     * 按产品状态显示语义标签
     * @param {{row: object}} context - 单元格渲染上下文
     * @param {object} context.row - 包含状态的产品行
     * @returns {import('vue').VNode} 状态标签节点
     */
    render: ({ row }) => {
      const cfg = statusTagEnum[row[COL_KEYS.STATUS]] || {
        text: row[COL_KEYS.STATUS],
        type: 'info',
      };

      return (
        <ui-tag
          size="small"
          type={cfg.type}
        >
          {cfg.text}
        </ui-tag>
      );
    },
  },
];

/**
 * 构建按产品、销售与物流分组的多层表头列
 * @param {{[field: string]: Array<string|{
 *   value: unknown,
 *   label: string
 * }>}} filterOpts - 各字段的筛选候选项映射
 * @returns {Array<{
 *   type?: string,
 *   prop?: string,
 *   label?: string,
 *   width?: number,
 *   sortable?: boolean,
 *   filterOptions?: Array<string|object>,
 *   fixed?: string,
 *   children?: Array<object>
 * }>} 多层表头列配置
 */
export const multiHeaderColumnsFn = (filterOpts) => [
  { type: COL_TYPES.SELECTION },
  { type: COL_TYPES.INDEX, width: 52, align: 'center', resizable: false },
  {
    label: '产品信息',
    children: [
      {
        prop: COL_KEYS.NAME,
        label: '产品名称',
        width: 120,
        sortable: true,
      },
      { prop: COL_KEYS.MODEL, label: '型号', width: 100 },
      {
        label: '分类',
        children: [
          {
            prop: COL_KEYS.CATEGORY,
            label: '品类',
            width: 80,
            sortable: true,
            filterOptions: filterOpts[COL_KEYS.CATEGORY],
          },
          {
            prop: COL_KEYS.SUPPLIER,
            label: '供应商',
            width: 100,
            sortable: true,
          },
        ],
      },
    ],
  },
  {
    label: '销售数据',
    children: [
      {
        prop: COL_KEYS.SALES_QTY,
        label: '销量',
        width: 80,
        sortable: true,
      },
      { prop: COL_KEYS.PLAN_QTY, label: '计划量', width: 80 },
      {
        label: '金额',
        children: [
          { prop: COL_KEYS.SALES_AMT, label: '销售额', width: 90 },
          { prop: COL_KEYS.COST_AMT, label: '成本额', width: 90 },
          { prop: COL_KEYS.PROFIT_AMT, label: '利润额', width: 90 },
        ],
      },
    ],
  },
  {
    label: '库存与物流',
    children: [
      {
        prop: COL_KEYS.INVENTORY_TOTAL,
        label: '库存总量',
        width: 90,
        sortable: true,
      },
      {
        prop: COL_KEYS.LOGISTICS_MODE,
        label: '运输方式',
        width: 90,
        filterOptions: filterOpts[COL_KEYS.LOGISTICS_MODE],
      },
      {
        prop: COL_KEYS.TRANSPORT_DAYS,
        label: '运输天数',
        width: 90,
        sortable: true,
      },
    ],
  },
  { prop: COL_KEYS.MARKET_SHARE, label: '市场份额%', width: 100 },
  {
    prop: COL_KEYS.SERVICE_STATION,
    label: '服务站',
    width: 90,
    sortable: true,
  },
  {
    prop: COL_KEYS.STATUS,
    label: '状态',
    width: 70,
    fixed: 'right',
  },
];

/**
 * 为支持编辑的产品字段配置输入控件与校验，递归处理子列
 * @param {{
 *   prop?: string,
 *   children?: Array<object>,
 *   [key: string]: *
 * }} c - 原列配置，保留业务及插件扩展字段
 * @returns {{
 *   prop?: string,
 *   component?: Function,
 *   rules?: Array<object>,
 *   required?: boolean,
 *   children?: Array<object>,
 *   [key: string]: *
 * }} 编辑列配置，未匹配的列保持原对象及其扩展字段
 */
export function makeEditableColumn(c) {
  if (c.prop === COL_KEYS.SALES_QTY)
    return {
      ...c,
      /**
       * 渲染销量数值编辑框；须用 InputNumber 提交 number，勿用 Input type=number（字符串）
       * @param {{ error?: string }} scope - 单元格编辑作用域
       * @returns {import('vue').VNode} 数值输入节点
       */
      component: ({ error } = {}) => (
        <ui-input-number
          class="site-editable-input"
          controls={false}
          aria-invalid={error ? 'true' : undefined}
        />
      ),
      rules: validationRules[COL_KEYS.SALES_QTY],
      required: true,
    };

  if (c.prop === COL_KEYS.NAME)
    return {
      ...c,
      /**
       * 渲染产品名称编辑框；scope.error 供集成端按需透传控件状态
       * @param {{ error?: string }} scope - 单元格编辑作用域
       * @returns {import('vue').VNode} 文本输入节点
       */
      component: ({ error } = {}) => (
        <ui-input
          class="site-editable-input"
          aria-invalid={error ? 'true' : undefined}
        />
      ),
      rules: validationRules[COL_KEYS.NAME],
      required: true,
    };

  if (c.prop === COL_KEYS.PLAN_QTY)
    return {
      ...c,
      /**
       * 渲染计划量数值编辑框；与销量一致提交 number
       * @returns {import('vue').VNode} 数值输入节点
       */
      component: () => (
        <ui-input-number
          class="site-editable-input"
          controls={false}
        />
      ),
    };

  if (c.prop === COL_KEYS.SUPPLIER)
    return {
      ...c,
      /**
       * 渲染供应商编辑框
       * @returns {import('vue').VNode} 文本输入节点
       */
      component: () => <ui-input class="site-editable-input" />,
    };

  if (c.children) return { ...c, children: c.children.map(makeEditableColumn) };

  return c;
}

/**
 * 为销量列添加排序图标，为状态列添加标签渲染
 * @param {{
 *   prop?: string,
 *   [key: string]: *
 * }} c - 原列配置，保留业务及插件扩展字段
 * @returns {{
 *   prop?: string,
 *   renderSorterIcon?: Function,
 *   render?: Function,
 *   [key: string]: *
 * }} 自定义渲染列配置，保留原列扩展字段
 */
export function makeCustomRenderColumn(c) {
  if (c.prop === COL_KEYS.SALES_QTY)
    return {
      ...c,
      /**
       * 根据排序方向显示升序、降序或未排序标记
       * @param {{order: 'ascending'|'descending'|false|null}} context - 排序图标上下文
       * @param {'ascending'|'descending'|false|null} context.order - 当前排序方向
       * @returns {string} 排序方向字符
       */
      renderSorterIcon: ({ order }) => {
        if (order === 'ascending') return '▲';

        if (order === 'descending') return '▼';

        return '⇅';
      },
    };

  if (c.prop === COL_KEYS.STATUS)
    return {
      ...c,
      /**
       * 将产品状态渲染为对应语义标签
       * @param {{row: object}} context - 单元格渲染上下文
       * @param {object} context.row - 包含状态的产品行
       * @returns {import('vue').VNode} 状态标签节点
       */
      render: ({ row }) => {
        const status = row[COL_KEYS.STATUS];

        const cfg = statusTagEnum[status] || {
          text: status,
          type: 'info',
        };

        return (
          <ui-tag
            size="small"
            type={cfg.type}
          >
            {cfg.text}
          </ui-tag>
        );
      },
    };

  return c;
}

/**
 * 使用默认筛选候选项的基础产品列
 * @type {object[]}
 */
export const baseColumns = baseColumnsFn(filterOptions);

/**
 * 使用默认筛选候选项的多层表头列
 * @type {object[]}
 */
export const multiHeaderColumns = multiHeaderColumnsFn(filterOptions);

/**
 * 基于基础列生成的编辑与校验列
 * @type {object[]}
 */
export const editableColumns = baseColumns.map(makeEditableColumn);

/**
 * 基于基础列生成的自定义图标和标签列
 * @type {object[]}
 */
export const customRenderColumns = baseColumns.map(makeCustomRenderColumn);

/**
 * 在原列末尾追加用于横向虚拟滚动测试的扩展列
 * @param {object[]} columns - 原列配置
 * @param {number} count - 追加列数量
 * @returns {Array<{
 *   prop?: string,
 *   label?: string|object,
 *   width?: number|string,
 *   [key: string]: *
 * }>} 包含扩展列的新列数组，原列保留业务及插件扩展字段
 */
export function appendExtraColumns(columns, count) {
  const extras = Array.from({ length: count }, (_, i) => ({
    prop: `_ext_${i}`,
    label: `列${i}`,
    width: 80,
  }));

  return [...columns, ...extras];
}
