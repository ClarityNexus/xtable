<script setup>
import {
  ref,
  shallowRef,
  computed,
  watch,
  onScopeDispose,
  nextTick,
  h,
} from 'vue';
import { ClarityXTable } from '@claritynexus/xtable';
import { formatNumber, useUI } from '@claritynexus/shared';
import {
  pivotDimensionValue,
  filterPivotSource,
  resolvePivot,
  clonePivotConfig,
  pivotColumnValueIds,
  pivotBaseOptions,
} from '@claritynexus/plugin-pivot/utils/pivot';
import {
  PivotChart as PivotSeriesChart,
  PivotWorkbench,
  PivotMemberSettings,
  PivotFilterSettings,
} from '@claritynexus/plugin-pivot';
import {
  createPivotReportStorage,
  filterPivotReportSource,
} from '@claritynexus/plugin-pivot/utils/pivot-report';
import {
  getPivotDimensions,
  isPivotTotal,
  isPivotSubtotal,
  isPivotParent,
} from '@claritynexus/plugin-pivot/utils/pivot-row-meta';
import { generatePivotChartCsv } from '@claritynexus/plugin-export/utils/pivot-chart-csv';
import { saveBlob } from '@claritynexus/plugin-export/utils/download';
import { generateRows } from '../utils/data-generator';
import { createDataTask } from '../hooks/state/create-data-task';
import Layout from './layout.vue';
import PanelGroup from './panel-group.vue';
import FieldBlock from './field-block.vue';
import ButtonGroup from './button-group.vue';
import SwitchRow from './switch-row.vue';
import PivotViews from './pivot-views.vue';
import PivotChart from './pivot-chart.vue';
import PivotGrouping from './pivot-grouping.vue';

const { MessageBox } = useUI();

/** 销售明细字段定义，同时提供透视维度、指标标签和默认数值格式 */
const columns = [
  { prop: 'region', label: '地区' },
  { prop: 'category', label: '品类' },
  { prop: 'quarter', label: '季度' },
  { prop: 'date', label: '销售日期' },
  { prop: 'amount', label: '销售额', format: '#,##0.00' },
  { prop: 'quantity', label: '销量' },
];

const dimensions = columns;

const metrics = [
  ...columns.slice(4),
  { prop: '$calculated', label: '计算指标' },
];

const formulaOperators = [
  { value: 'divide', label: '除以' },
  { value: 'multiply', label: '乘以' },
  { value: 'subtract', label: '减去' },
  { value: 'add', label: '加上' },
];

const dimensionOptions = dimensions.map((field) => ({
  value: field.prop,
  label: field.label,
}));

const metricOptions = metrics.map((field) => ({
  value: field.prop,
  label: field.label,
}));

const sortOptions = [
  { value: 'source', label: '明细出现顺序' },
  { value: 'asc', label: '维度值升序' },
  { value: 'desc', label: '维度值降序' },
];

let metricSequence = 0;

const metricField = ref('amount');

const sourceFilterField = ref('region');

const showAsOptions = [
  { value: 'value', label: '聚合值' },
  { value: 'rowPercent', label: '占行合计' },
  { value: 'columnPercent', label: '占列合计' },
  { value: 'grandPercent', label: '占全局合计' },
  { value: 'parentRowPercent', label: '占父行合计' },
  { value: 'parentColumnPercent', label: '占父列合计' },
  { value: 'index', label: '交叉分布指数' },
  { value: 'rowRankAscending', label: '行排名 · 从小到大' },
  { value: 'rowRankDescending', label: '行排名 · 从大到小' },
  { value: 'columnRankAscending', label: '列排名 · 从小到大' },
  { value: 'columnRankDescending', label: '列排名 · 从大到小' },
  { value: 'rowRunningTotal', label: '行累计值' },
  { value: 'columnRunningTotal', label: '列累计值' },
  { value: 'rowRunningPercent', label: '行累计占比' },
  { value: 'columnRunningPercent', label: '列累计占比' },
  { value: 'rowDifference', label: '行差值' },
  { value: 'columnDifference', label: '列差值' },
  { value: 'rowDifferencePercent', label: '行变化率' },
  { value: 'columnDifferencePercent', label: '列变化率' },
];

const dateOptions = [
  { value: 'year', label: '按年' },
  { value: 'quarter', label: '按季度' },
  { value: 'month', label: '按月' },
  { value: 'week', label: '按 ISO 周' },
];

const aggregates = [
  { value: 'sum', label: '求和' },
  { value: 'avg', label: '平均值' },
  { value: 'count', label: '记录数' },
  { value: 'min', label: '最小值' },
  { value: 'max', label: '最大值' },
  { value: 'validCount', label: '有效数值数' },
  { value: 'distinctCount', label: '去重计数' },
  { value: 'median', label: '中位数' },
  { value: 'nonEmptyCount', label: '非空计数' },
  { value: 'weightedAvg', label: '加权平均' },
  { value: 'populationVariance', label: '总体方差' },
  { value: 'sampleVariance', label: '样本方差' },
  { value: 'populationStdDev', label: '总体标准差' },
  { value: 'sampleStdDev', label: '样本标准差' },
];

/**
 * 生成可重复的销售明细，覆盖地区、品类、季度和跨年日期
 * @param {number} count 待生成的明细数量
 * @returns {Array<{
 *   id: number,
 *   region: string,
 *   category: string,
 *   quarter: string,
 *   date: string,
 *   amount: number,
 *   quantity: number
 * }>} 包含销售额与销量的明细数组
 */
const data = shallowRef(generateRows({ mode: 'pivot' }, 0, 96));

const pivot = shallowRef(null);

/** 未应用的透视配置草稿，包含行列轴、指标、过滤、分组及轴分析 */
const draft = ref({
  rows: [],
  columns: [],
  values: [],
  totals: true,
  filters: [],
  sort: {},
  dateGroups: { date: 'month' },
  axisAnalysis: {},
});

const view = ref('region');

const busy = ref(false);

const generationProgress = ref(null);

let dataTask = null;

let disposed = false;

const pivotState = ref({ status: 'idle', generation: 0 });

const aggregating = computed(() => pivotState.value.status === 'pending');

/**
 * 接收透视计算状态，供界面判断后台聚合进度
 * @param {{
 *   status: string,
 *   generation: number
 * }} state 包含计算状态与代次的通知
 * @param {string} state.status 当前透视计算状态
 * @param {number} state.generation 当前计算代次
 */
function onPivotState(state) {
  pivotState.value = state;
}

const switchingView = ref(false);

const viewSelector = ref(null);

const viewOptions = computed(() => [
  { value: 'region', label: '地区 / 季度' },
  { value: 'multiple', label: '多维多指标' },
  { value: 'hierarchy', label: '列层级与小计' },
  { value: 'rowHierarchy', label: '行层级收起' },
  { value: 'ranking', label: '地区排名' },
  { value: 'running', label: '季度累计' },
  { value: 'comparison', label: '基准比较' },
  { value: 'hiddenComparison', label: '隐藏季度基准' },
  { value: 'calendarComparison', label: '月度同比 / 环比' },
  { value: 'unitPrice', label: '销售单价' },
  { value: 'topRegions', label: '地区 Top 2' },
  { value: 'topPrice', label: '高单价品类' },
  { value: 'numberGroups', label: '销售额区间' },
  { value: 'namedGroups', label: '地区命名分组' },
  ...(view.value === 'custom'
    ? [{ value: 'custom', label: '自定义', disabled: true }]
    : []),
]);

const sourceSize = ref(96);

const appliedConfig = shallowRef(null);

const resultCount = ref(0);

const tableRef = ref(null);

const drillRows = shallowRef([]);

const drillTitle = ref('');

const drillDialog = ref(null);

const errorMessage = ref('');

let drillTrigger = null;

/**
 * 打开指标构成明细弹窗，并记录触发元素以便关闭时恢复焦点
 * @param {object} row 待钻取的透视结果行
 * @param {object} column 待钻取的指标列
 * @param {Event} event 点击事件，提供弹窗触发元素
 * @returns {Promise<void>} 明细与弹窗视图更新完成后的任务
 */
async function openDrilldown(row, column, event) {
  drillTrigger = event.currentTarget;
  const rowTitle = Object.values(getPivotDimensions(row) || {})
    .map((value) => value ?? '空值')
    .join(' / ');

  drillTitle.value = `${rowTitle || '整表'} / ${column.label}`;
  drillDialog.value.showModal();
  drillRows.value = tableRef.value.getPivotDrilldown(row, column);
  await nextTick();
}

/**
 * 将格式化指标渲染为可打开构成明细的按钮
 * @param {{
 *   row: object,
 *   column: object
 * }} context 单元格渲染上下文
 * @param {object} context.row 透视结果行
 * @param {object} context.column 指标列及数值格式
 * @returns {import('vue').VNode} 指标钻取按钮节点
 */
function renderMetric({ row, column }) {
  return h(
    'button',
    {
      type: 'button',
      class: 'pivot-drill-trigger',
      'aria-label': `${formatNumber(row[column.prop], column.format) ?? '空值'}，查看${column.label}的构成明细`,
      /**
       * 点击指标按钮时打开当前结果单元格的构成明细
       * @param {MouseEvent} event 指标按钮的点击事件
       * @returns {Promise<void>} 明细弹窗更新完成后的任务
       */
      onClick: (event) => openDrilldown(row, column, event),
    },
    formatNumber(row[column.prop], column.format) ?? '—',
  );
}

const dirty = computed(
  () =>
    JSON.stringify(draft.value) !== JSON.stringify(appliedConfig.value) ||
    sourceSize.value !== data.value.length,
);

const draftValidation = computed(() => {
  if (!draft.value.values.length) return '至少选择一个指标后才能应用。';

  try {
    const config = resolvePivot(draft.value);

    const filtered = filterPivotSource(data.value, config.filters);

    const fields = Object.keys(config.dimensionGroups);

    if (fields.length)
      filtered.forEach((row) => {
        fields.forEach((field) => {
          pivotDimensionValue(
            row[field],
            undefined,
            config.dimensionGroups[field],
          );
        });
      });

    return '';
  } catch (error) {
    return error.message;
  }
});

const valid = computed(() => !draftValidation.value);

/**
 * 提供计算指标可引用的其他指标，并保留失效引用以便用户修正
 * @param {{
 *   id: string,
 *   formula: {operands: Array<{valueId?: string}>}
 * }} value 正在编辑公式的指标标识与引用操作数
 * @returns {Array<{
 *   value: string,
 *   label: string,
 *   disabled?: boolean
 * }>} 指标引用选项，失效引用标记为禁用
 */
function formulaMetrics(value) {
  const options = draft.value.values
    .filter((item) => item.id !== value.id)
    .map((item) => ({
      value: item.id,
      label: `${draft.value.values.indexOf(item) + 1} · ${item.label || metrics.find((field) => field.prop === item.field)?.label || item.id}`,
    }));

  value.formula.operands.forEach((operand) => {
    if (
      operand.valueId &&
      !options.some((item) => item.value === operand.valueId)
    )
      options.push({
        value: operand.valueId,
        label: `${operand.valueId} · 引用失效`,
        disabled: true,
      });
  });

  return options;
}

/**
 * 识别排名、累计和差值显示方式使用的分析轴
 * @param {{showAs?: string}} value 指标显示方式配置
 * @returns {'rows'|'columns'|null} 分析轴名称，不适用时返回 null
 */
function analysisAxis(value) {
  if (!/^(?:row|column)(?:Rank|Running|Difference)/.test(value.showAs))
    return null;

  return value.showAs.startsWith('row') ? 'rows' : 'columns';
}

/**
 * 构建指标分析轴的基准字段选项，保留不在轴上的失效选择
 * @param {{
 *   showAs?: string,
 *   baseField?: string
 * }} value 正在编辑基准字段的指标显示方式与当前选择
 * @returns {Array<{
 *   value: string,
 *   label: string,
 *   disabled?: boolean
 * }>} 自动选择、可用维度及失效字段选项
 */
function analysisFields(value) {
  const fields = draft.value[analysisAxis(value)] || [];

  return [
    { value: '', label: '自动 · 当前前缀末级' },
    ...fields.map((field) => ({
      value: field,
      label: dimensions.find((item) => item.prop === field)?.label || field,
    })),
    ...(value.baseField && !fields.includes(value.baseField)
      ? [
          {
            value: value.baseField,
            label: `${value.baseField} · 不在分析轴`,
            disabled: true,
          },
        ]
      : []),
  ];
}

/**
 * 从原始明细提取指定轴的唯一层级前缀，供折叠组选择使用
 * @param {'rows'|'columns'} axis 草稿中的分析轴
 * @returns {Array<{
 *   value: string,
 *   label: string
 * }>} 序列化前缀与显示标签组成的选项，草稿无效时为空
 */
function axisGroups(axis) {
  if (draftValidation.value) return [];

  const groups = new Map();

  data.value.forEach((row) => {
    draft.value[axis].slice(0, -1).forEach((_, index) => {
      const parts = draft.value[axis]
        .slice(0, index + 1)
        .map((field) =>
          pivotDimensionValue(
            row[field],
            draft.value.dateGroups?.[field],
            draft.value.dimensionGroups?.[field],
          ),
        );

      groups.set(JSON.stringify(parts), {
        value: JSON.stringify(parts),
        label: parts.map((part) => part ?? '空值').join(' / '),
      });
    });
  });

  return [...groups.values()];
}

const columnGroups = computed(() => axisGroups('columns'));

const rowGroups = computed(() => axisGroups('rows'));

/**
 * 将当前指标可用的比较基准成员转换为选择器选项
 * @param {object} value 使用基准比较的指标配置
 * @returns {Array<{
 *   value: string,
 *   label: string
 * }>} 保留成员标识与标签的选项数组
 */
function baseItems(value) {
  return pivotBaseOptions(draft.value, data.value, value).map((item) => ({
    value: item.id,
    label: item.label,
  }));
}

/**
 * 切换比较基准方式，清除旧范围并补全日历基准字段或固定成员
 * @param {object} value 待更新的指标配置
 * @param {string} mode 固定成员、前期或日历比较等基准方式
 */
function setBaseMode(value, mode) {
  delete value.baseScope;
  if (['calendarPrevious', 'yearAgo'].includes(mode)) {
    value.baseField ||= draft.value[analysisAxis(value)].find(
      (field) => draft.value.dateGroups[field],
    );
    value.baseItem = { period: mode === 'yearAgo' ? 'yearAgo' : 'previous' };

    return;
  }

  value.baseItem =
    mode === 'fixed'
      ? { value: JSON.parse(baseItems(value)[0]?.value || '[null]')[0] }
      : mode;
}

const title = computed(() => {
  if (!pivot.value) return '销售明细';

  const rows = pivot.value.rows.map(
    (prop) => dimensions.find((field) => field.prop === prop)?.label || prop,
  );

  return rows.length ? `${rows.join(' × ')}分析` : '整表指标分析';
});

/**
 * 复制透视配置及嵌套编辑字段，使草稿修改不影响已应用配置
 * @param {object} config 含行列轴与指标数组的透视配置
 * @returns {{
 *   rows: Array<string>,
 *   columns: Array<string>,
 *   values: Array<object>,
 *   filters: Array<object>,
 *   sort: object,
 *   dateGroups: object,
 *   limits?: object,
 *   axisAnalysis: object,
 *   rowHierarchy: object|null,
 *   columnHierarchy: object|null
 * }} 可独立编辑的配置副本，保留原配置的其余字段
 */
function copyConfig(config) {
  return {
    ...clonePivotConfig(config),
    rows: [...config.rows],
    columns: [...config.columns],
    values: config.values.map((value) => ({
      ...clonePivotConfig(value),
      ...(value.formula
        ? {
            formula: {
              ...value.formula,
              operands: value.formula.operands.map((operand) => ({
                ...operand,
              })),
            },
          }
        : {}),
      ...(typeof value.baseItem === 'object'
        ? { baseItem: { ...value.baseItem } }
        : {}),
    })),
    filters: (config.filters || []).map((filter) => ({
      ...filter,
      ...(filter.values ? { values: [...filter.values] } : {}),
    })),
    sort: { ...config.sort },
    dateGroups: { ...config.dateGroups },
    ...(config.limits ? { limits: { ...config.limits } } : {}),
    axisAnalysis: Object.fromEntries(
      Object.entries(config.axisAnalysis || {}).map(([axis, rule]) => [
        axis,
        { ...rule },
      ]),
    ),
    rowHierarchy: config.rowHierarchy
      ? {
          ...clonePivotConfig(config.rowHierarchy),
          collapsed: (config.rowHierarchy.collapsed || []).map((parts) => [
            ...parts,
          ]),
        }
      : null,
    columnHierarchy: config.columnHierarchy
      ? {
          ...clonePivotConfig(config.columnHierarchy),
          collapsed: (config.columnHierarchy.collapsed || []).map((parts) => [
            ...parts,
          ]),
        }
      : null,
  };
}

/**
 * 为隐藏基准、地区排名及高单价视角生成轴分析规则
 * @param {string} id 预设视角标识
 * @param {string} valueId 默认用于轴排名的指标标识
 * @returns {{
 *   rows?: object,
 *   columns?: object
 * }} 行列轴分析规则，不适用的视角返回空对象
 */
function axisAnalysisPreset(id, valueId) {
  if (id === 'hiddenComparison')
    return { columns: { field: 'quarter', valueId, top: 2, order: 'desc' } };

  if (id === 'topRegions')
    return { rows: { field: 'region', valueId, top: 2, order: 'desc' } };

  if (id === 'topPrice')
    return {
      rows: { field: 'category', valueId: 'unit-price', top: 1, order: 'desc' },
      columns: { field: 'quarter', valueId: 'sales', top: 2, order: 'desc' },
    };

  return {};
}

/**
 * 为隐藏季度基准或月度同比、环比视角补充比较指标与日期轴
 * @param {object} config 正在构建的预设配置
 * @param {string} id 预设视角标识
 */
function comparisonPreset(config, id) {
  if (id === 'hiddenComparison') {
    config.values.push({
      field: 'amount',
      aggregate: 'sum',
      showAs: 'columnDifferencePercent',
      baseField: 'quarter',
      baseItem: { value: 'Q1' },
      baseScope: 'source',
    });
  }

  if (id === 'calendarComparison') {
    config.columns = ['date'];
    config.sort = { columns: 'asc' };
    config.values.push(
      ...['previous', 'yearAgo'].map((period) => ({
        field: 'amount',
        aggregate: 'sum',
        showAs: 'columnDifferencePercent',
        baseField: 'date',
        baseItem: { period },
        label: period === 'yearAgo' ? '月度同比' : '月度环比',
      })),
    );
  }
}

/**
 * 为销售额区间或地区命名分组视角设置维度分组与排序
 * @param {object} config 正在构建的预设配置
 * @param {string} id 预设视角标识
 */
function groupingPreset(config, id) {
  if (id === 'numberGroups') {
    config.rows = ['amount', 'region'];
    config.dimensionGroups = {
      amount: { type: 'number', start: 0, end: 10000, interval: 2000 },
    };
    config.sort = { rows: 'asc' };
  }

  if (id === 'namedGroups') {
    config.rows = ['region', 'category'];
    config.dimensionGroups = {
      region: {
        type: 'custom',
        groups: [{ label: '东南区域', values: ['华东', '华南'] }],
        unmatched: 'other',
        otherLabel: '其他区域',
      },
    };
    config.sort = { rows: 'asc' };
  }
}

/**
 * 将比较与维度分组的专项设置补充到预设配置
 * @param {object} config 正在构建的预设配置
 * @param {string} id 预设视角标识
 */
function completePreset(config, id) {
  comparisonPreset(config, id);
  groupingPreset(config, id);
}

/**
 * 切换销售分析预设并同步草稿；明细视角保留上次已应用的透视配置
 * @param {string} id 待应用的预设视角标识
 */
function preset(id) {
  view.value = id;
  errorMessage.value = '';
  sourceSize.value = data.value.length;

  if (id === 'detail') {
    if (pivot.value) appliedConfig.value = copyConfig(pivot.value);

    draft.value = copyConfig(appliedConfig.value);
    pivot.value = null;

    return;
  }

  const config = {
    rows: ['multiple', 'rowHierarchy'].includes(id)
      ? ['region', 'category']
      : ['region'],
    columns: id === 'hierarchy' ? ['quarter', 'category'] : ['quarter'],
    values: [
      { field: 'amount', aggregate: 'sum', format: '#,##0.00' },
      ...(id === 'multiple' ? [{ field: 'quantity', aggregate: 'sum' }] : []),
    ],
    totals: true,
    filters: [],
    sort: {},
    dateGroups: { date: 'month' },
    worker: false,
    workerThreshold: 5000,
    rowHierarchy:
      id === 'rowHierarchy'
        ? {
            depth: 2,
            subtotals: false,
            keepGroups: false,
            paginateGroups: false,
            tree: false,
            collapsed: [],
          }
        : null,
    columnHierarchy:
      id === 'hierarchy' ? { depth: 2, subtotals: true, collapsed: [] } : null,
  };

  if (['ranking', 'running', 'comparison'].includes(id)) {
    config.rows = ['region', 'category'];
    config.columns = ['quarter'];
    config.sort = { columns: 'asc' };
    config.values = [
      { field: 'amount', aggregate: 'sum', showAs: 'value' },
      {
        field: 'amount',
        aggregate: 'sum',
        showAs: {
          ranking: 'rowRankDescending',
          running: 'columnRunningTotal',
          comparison: 'columnDifferencePercent',
        }[id],
        baseField: id === 'ranking' ? 'region' : 'quarter',
        ...(id === 'comparison' ? { baseItem: { value: 'Q1' } } : {}),
      },
      ...(id === 'running'
        ? [
            {
              field: 'amount',
              aggregate: 'sum',
              showAs: 'columnRunningPercent',
              baseField: 'quarter',
            },
          ]
        : []),
    ];
  }

  if (['unitPrice', 'topPrice'].includes(id)) {
    Object.assign(config, {
      rows: ['region', 'category'],
      values: [
        { id: 'sales', field: 'amount', aggregate: 'sum' },
        { id: 'units', field: 'quantity', aggregate: 'sum' },
        {
          id: 'unit-price',
          field: '$calculated',
          label: '销售单价',
          formula: {
            operator: 'divide',
            operands: [{ valueId: 'sales' }, { valueId: 'units' }],
          },
        },
      ],
    });
  }

  completePreset(config, id);

  config.values = config.values.map((value) => {
    metricSequence += 1;

    return {
      ...value,
      id: value.id || `metric-${metricSequence}`,
      showAs: value.showAs || 'value',
      label:
        value.label ||
        `${metrics.find((field) => field.prop === value.field)?.label} · ${showAsOptions.find((item) => item.value === (value.showAs || 'value'))?.label}`,
      weightField: 'quantity',
      renderCell: renderMetric,
    };
  });
  config.axisAnalysis = axisAnalysisPreset(id, config.values[0].id);
  [pivot.value, appliedConfig.value, draft.value] = [
    config,
    config,
    copyConfig(config),
  ];
}

/**
 * 在确认丢弃未应用改动后切换视角，等待确认期间维持原单选状态
 * @param {string} id 用户选择的预设视角标识
 * @returns {Promise<void>} 切换或取消处理完成后的任务
 */
async function selectView(id) {
  // 原生单选框先改变 checked；确认前恢复已应用视角，取消后也不会留下错误选中。
  viewSelector.value
    ?.querySelectorAll('input[type="radio"]')
    .forEach((input, index) => {
      input.checked = viewOptions.value[index].value === view.value;
    });

  if (id === view.value || busy.value || switchingView.value) return;

  switchingView.value = true;

  try {
    if (dirty.value) {
      try {
        await MessageBox.confirm(
          '切换视角会丢弃未应用的配置和明细规模修改，是否继续？',
          '有未应用的修改',
          {
            confirmButtonText: '丢弃并切换',
            cancelButtonText: '继续编辑',
            autofocus: false,
            closeOnClickModal: false,
          },
        );
      } catch {
        return;
      }
    }

    preset(id);
  } finally {
    switchingView.value = false;
  }
}

/**
 * 将所选字段添加为草稿指标，为计算指标补全初始公式引用
 */
function addMetric() {
  const field = metricField.value;

  metricSequence += 1;
  draft.value.values.push({
    id: `metric-${metricSequence}`,
    field,
    aggregate: 'sum',
    showAs: 'value',
    weightField: 'quantity',
    renderCell: renderMetric,
    ...(field === '$calculated'
      ? {
          formula: {
            operator: 'divide',
            operands: [
              { valueId: draft.value.values[0]?.id || '' },
              {
                valueId:
                  draft.value.values[1]?.id || draft.value.values[0]?.id || '',
              },
            ],
          },
        }
      : {}),
    ...(field === 'amount' ? { format: '#,##0.00' } : {}),
  });
}

/**
 * 交换行列维度、分析方向与排序规则，并重置不兼容的层级状态
 */
function swapAxes() {
  const config = draft.value;

  [config.rows, config.columns] = [config.columns, config.rows];
  config.values.forEach((value) => {
    if (analysisAxis(value))
      value.showAs = value.showAs.startsWith('row')
        ? value.showAs.replace(/^row/, 'column')
        : value.showAs.replace(/^column/, 'row');
  });
  if (config.columnHierarchy) config.columnHierarchy.collapsed = [];

  config.rowHierarchy = null;

  config.sort = {
    ...(config.sort.columns ? { rows: config.sort.columns } : {}),
    ...(config.sort.rows ? { columns: config.sort.rows } : {}),
  };
  config.axisAnalysis = {
    ...(config.axisAnalysis?.columns
      ? { rows: config.axisAnalysis.columns }
      : {}),
    ...(config.axisAnalysis?.rows ? { columns: config.axisAnalysis.rows } : {}),
  };
}

/**
 * 启用指定轴的默认指标分析规则或移除已有规则
 * @param {string} axis rows 或 columns 轴
 * @param {boolean} enabled 是否启用轴分析
 */
function setAxisAnalysis(axis, enabled) {
  draft.value.axisAnalysis ||= {};

  if (enabled)
    draft.value.axisAnalysis[axis] = {
      field: draft.value[axis][0] || '',
      valueId: draft.value.values[0]?.id || '',
      order: 'desc',
    };
  else delete draft.value.axisAnalysis[axis];
}

/**
 * 提供轴分析的维度或指标选项，并保留已失效的选择
 * @param {string} axis rows 或 columns 轴
 * @param {string} kind field 表示维度，valueId 表示指标
 * @returns {Array<{
 *   value: string,
 *   label: string,
 *   disabled?: boolean
 * }>} 可用及失效选择构成的选项数组
 */
function axisAnalysisOptions(axis, kind) {
  const options =
    kind === 'field'
      ? draft.value[axis].map((field) => ({
          value: field,
          label: dimensions.find((item) => item.prop === field)?.label || field,
        }))
      : draft.value.values.map((value, index) => ({
          value: value.id,
          label: `${index + 1} · ${value.label || metrics.find((item) => item.prop === value.field)?.label || value.id}`,
        }));

  const selected = draft.value.axisAnalysis?.[axis]?.[kind];

  if (selected && !options.some((item) => item.value === selected))
    options.push({
      value: selected,
      label: `${selected} · 选择失效`,
      disabled: true,
    });

  return options;
}

/**
 * 切换轴分析的前几名、后几名或不限数量模式，保留已有数量
 * @param {{
 *   top?: number,
 *   bottom?: number,
 *   [key: string]: unknown
 * }} rule 待编辑的轴分析规则，其他分析配置保持不变
 * @param {string} mode top、bottom 或 all 模式
 */
function setAxisLimit(rule, mode) {
  const count = rule.top ?? rule.bottom ?? 5;

  delete rule.top;
  delete rule.bottom;
  if (mode !== 'all') rule[mode] = count;
}

/**
 * 设置轴分析的数值边界，空值表示移除该边界
 * @param {{
 *   min?: number,
 *   max?: number,
 *   [key: string]: unknown
 * }} rule 待编辑的轴分析规则，其他分析配置保持不变
 * @param {string} key 边界配置字段名
 * @param {number|null|undefined} value 边界数值或清除标记
 */
function setAxisBound(rule, key, value) {
  if (value == null) delete rule[key];
  else rule[key] = value;
}

/**
 * 将指定维度前移一位，并清空该轴原有的层级折叠记录
 * @param {string} axis rows 或 columns 轴
 * @param {number} index 待前移维度的索引，必须大于零
 */
function moveDimension(axis, index) {
  const fields = draft.value[axis];

  [fields[index - 1], fields[index]] = [fields[index], fields[index - 1]];
  if (axis === 'columns' && draft.value.columnHierarchy)
    draft.value.columnHierarchy.collapsed = [];

  if (axis === 'rows' && draft.value.rowHierarchy)
    draft.value.rowHierarchy.collapsed = [];
}

/**
 * 设置维度轴排序，明细出现顺序通过删除显式排序恢复
 * @param {string} axis rows 或 columns 轴
 * @param {string} order asc、desc 或 source 顺序
 */
function setSort(axis, order) {
  if (order === 'source') delete draft.value.sort[axis];
  else draft.value.sort[axis] = order;
}

/**
 * 按当前列维度深度建立列层级配置，或关闭列层级
 * @param {boolean} enabled 是否启用列层级
 */
function setColumnHierarchy(enabled) {
  draft.value.columnHierarchy = enabled
    ? {
        depth: Math.max(1, draft.value.columns.length),
        subtotals: false,
        collapsed: [],
      }
    : null;
}

/**
 * 清除已移出两轴的维度分组与成员设置，并重置变更轴的折叠记录
 * @param {string} axis 发生维度变更的 rows 或 columns 轴
 */
function onAxisChange(axis) {
  for (const key of ['dimensionGroups', 'dimensionMembers']) {
    for (const field of Object.keys(draft.value[key] || {})) {
      if (![...draft.value.rows, ...draft.value.columns].includes(field))
        delete draft.value[key][field];
    }
  }

  if (axis === 'columns' && draft.value.columnHierarchy)
    draft.value.columnHierarchy.collapsed = [];

  if (axis === 'rows' && draft.value.rowHierarchy)
    draft.value.rowHierarchy.collapsed = [];
}

/**
 * 按当前行维度深度建立行层级配置，或关闭行层级
 * @param {boolean} enabled 是否启用行层级
 */
function setRowHierarchy(enabled) {
  draft.value.rowHierarchy = enabled
    ? {
        depth: Math.max(1, draft.value.rows.length),
        subtotals: false,
        keepGroups: false,
        paginateGroups: false,
        tree: false,
        collapsed: [],
      }
    : null;
}

/**
 * 日期分组变更后重新清理两轴的维度设置与折叠记录
 */
function onDateGroupChange() {
  onAxisChange('rows');
  onAxisChange('columns');
}

/**
 * 为所选字段添加包含全部现有成员的明细过滤条件
 */
function addSourceFilter() {
  const field = sourceFilterField.value;

  draft.value.filters = [
    ...draft.value.filters,
    {
      field,
      operator: 'in',
      values: [...new Set(data.value.map((row) => row[field]))],
    },
  ];
}

/**
 * 关闭钻取明细后释放明细数据并恢复触发元素的焦点
 */
function onDrillClose() {
  drillRows.value = [];
  drillTrigger?.focus();
  drillTrigger = null;
}

/**
 * 将透视计算错误显示在分析面板中
 * @param {Error} error 透视计算报告的错误
 */
function onPivotError(error) {
  errorMessage.value = error.message;
}

/**
 * 同步表格产生的配置变化，仅向维度设置一致的草稿同步层级折叠状态
 * @param {object} config 表格通知的最新透视配置
 */
function onPivotChange(config) {
  const previous = appliedConfig.value;

  pivot.value = config;
  appliedConfig.value = copyConfig(config);
  ['rows', 'columns'].forEach((axis) => {
    const hierarchy = axis === 'rows' ? 'rowHierarchy' : 'columnHierarchy';

    if (
      draft.value[hierarchy] &&
      config[hierarchy] &&
      JSON.stringify(previous?.[hierarchy]?.collapsed || []) !==
        JSON.stringify(config[hierarchy].collapsed || []) &&
      JSON.stringify(draft.value[axis]) === JSON.stringify(config[axis]) &&
      JSON.stringify(draft.value.dateGroups) ===
        JSON.stringify(config.dateGroups) &&
      JSON.stringify(draft.value.dimensionGroups) ===
        JSON.stringify(config.dimensionGroups) &&
      JSON.stringify(draft.value.dimensionMembers) ===
        JSON.stringify(config.dimensionMembers)
    )
      draft.value[hierarchy].collapsed = appliedConfig.value[
        hierarchy
      ].collapsed.map((parts) => [...parts]);
  });
}

/**
 * 按草稿规模生成透视明细，卸载后不提交结果
 * @returns {Promise<void>} 数据生成任务
 */
async function updateSourceData() {
  if (sourceSize.value === data.value.length) return;

  const count = sourceSize.value;

  generationProgress.value = 0;
  dataTask = createDataTask({ mode: 'pivot', count }, (completed, total) => {
    generationProgress.value = total ? completed / total : 1;
  });
  const rows = await dataTask.promise;

  if (!disposed) data.value = rows;
}

/**
 * 应用有效草稿与明细规模，补全指标标签和显示格式并重建草稿副本
 * @returns {Promise<void>} 配置提交与界面更新完成后的任务，不等待后台聚合
 */
async function apply() {
  if (!valid.value || busy.value) return;

  busy.value = true;

  try {
    await nextTick();
    await new Promise((resolve) => {
      window.requestAnimationFrame(resolve);
    });
    if (disposed) return;

    await updateSourceData();
    if (disposed) return;

    const config = copyConfig(draft.value);

    config.values = config.values.map((value) => ({
      ...value,
      label:
        value.label ||
        (value.formula
          ? '计算指标'
          : `${metrics.find((field) => field.prop === value.field)?.label} · ${aggregates.find((item) => item.value === value.aggregate)?.label} · ${showAsOptions.find((item) => item.value === (value.showAs || 'value'))?.label}`),
      format:
        value.format ||
        (value.showAs?.includes('Rank')
          ? '0'
          : (value.showAs &&
              ![
                'value',
                'index',
                'rowRunningTotal',
                'columnRunningTotal',
                'rowDifference',
                'columnDifference',
              ].includes(value.showAs) &&
              'percent') ||
            (value.formula
              ? '#,##0.00'
              : metrics.find((field) => field.prop === value.field)?.format)),
    }));
    pivot.value = config;
    appliedConfig.value = config;
    draft.value = copyConfig(pivot.value);
    errorMessage.value = '';
    view.value = 'custom';
    await nextTick();
  } catch (error) {
    if (!disposed && error.name !== 'AbortError')
      errorMessage.value = `数据生成或配置应用失败：${error.message}`;
  } finally {
    dataTask = null;
    generationProgress.value = null;
    busy.value = false;
  }
}

onScopeDispose(() => {
  disposed = true;
  dataTask?.cancel();
});

/**
 * 放弃未应用的透视配置与明细规模改动，恢复已应用状态
 */
function cancel() {
  draft.value = copyConfig(appliedConfig.value);

  sourceSize.value = data.value.length;
}

/**
 * 将保存的视图恢复到草稿，补全指标渲染能力并推进指标标识序号
 * @param {object} config 保存或导入的透视视图配置
 */
function restoreView(config) {
  const restored = copyConfig(config);

  restored.totals = restored.totals !== false;
  restored.values = restored.values.map((value) => ({
    ...value,
    showAs: value.showAs || 'value',
    weightField: value.weightField || 'quantity',
    renderCell: renderMetric,
  }));
  restored.values.forEach((value) => {
    const match = /^metric-(\d+)$/.exec(value.id);

    if (match && Number.isSafeInteger(Number(match[1])))
      metricSequence = Math.max(metricSequence, Number(match[1]));
  });
  draft.value = restored;
}

/**
 * 清除指标的自动标签，必要时同时清除旧显示格式以便应用时重新推导
 * @param {object} value 待更新的指标草稿
 * @param {boolean} [display] 是否同时清除显示格式，默认保留格式
 */
function resetMetricDisplay(value, display = false) {
  if (display) delete value.format;

  if (!value.formula) delete value.label;
}

const chartEnabled = ref(false);

const chartValueId = ref('');

const chartColumnProp = ref('');

const chartMultiple = ref(false);

const chartValueIds = ref([]);

const chartColumnProps = ref([]);

const chartScale = ref('series');

const chartType = ref('grouped');

const hiddenSeries = ref([]);

const crossFilter = ref(null);

const reportSlicers = ref([
  { field: 'region', values: ['华东', '华南', '华北'] },
]);

const reportDateRanges = ref([{ field: 'date' }]);

const dateBounds = computed(() => {
  const dates = data.value
    .map((row) => row.date)
    .filter((d) => typeof d === 'string' && d.length >= 10)
    .sort();

  if (!dates.length) return {};

  return { date: { min: dates[0], max: dates.at(-1) } };
});

const reportColumnOrder = ref(null);

const reportResultFilters = ref([]);

const reportResultSorts = ref([]);

const reportColumnState = ref([]);

const reportRules = ref([]);

const reportFilterValues = computed(() =>
  Object.fromEntries(
    reportResultFilters.value.map((item) => [item.prop, item.values]),
  ),
);

const reportSortOrders = computed(() =>
  Object.fromEntries(
    reportResultSorts.value.map((item) => [
      item.prop,
      item.order === 'asc' ? 'ascending' : 'descending',
    ]),
  ),
);

/** 当前浏览器中的完整分析报表存储，限定销售数据源与允许字段 */
const reportStorage = createPivotReportStorage({
  storage: {
    /**
     * 从浏览器存储读取报表文本
     * @param {string} key 报表存储键
     * @returns {string|null} 已保存的文本或不存在标记
     */
    getItem: (key) => window.localStorage.getItem(key),
    /**
     * 将报表文本写入浏览器存储
     * @param {string} key 报表存储键
     * @param {string} text 序列化的报表文本
     */
    setItem: (key, text) => {
      window.localStorage.setItem(key, text);
    },
    /**
     * 删除浏览器存储中的报表
     * @param {string} key 待删除的报表存储键
     */
    removeItem: (key) => {
      window.localStorage.removeItem(key);
    },
  },
  key: 'clarity-pivot-analysis-report',
  source: 'sales-demo',
  fields: columns.map((column) => column.prop),
});

/** 可保存的报表状态，组合透视、图表、切片器、结果过滤排序和列配置 */
const reportState = computed(() => ({
  pivot: appliedConfig.value,
  chart: {
    type: chartType.value,
    scale: chartScale.value,
    hiddenSeries: hiddenSeries.value,
  },
  slicers: reportSlicers.value,
  dateRanges: reportDateRanges.value,
  result: {
    filters: reportResultFilters.value,
    sorts: reportResultSorts.value,
  },
  columns: reportColumnState.value,
  ...(reportColumnOrder.value ? { columnOrder: reportColumnOrder.value } : {}),
  pivotCellRules: reportRules.value,
}));

const reportData = computed(() =>
  filterPivotReportSource(data.value, {
    slicers: reportSlicers.value,
    dateRanges: reportDateRanges.value,
  }),
);

/**
 * 恢复完整报表与指标钻取渲染，清除交叉过滤并延后同步表格列和过滤状态
 * @param {object} state 包含透视及可选图表、切片器、结果和列设置的报表
 */
function applyReport(state) {
  appliedConfig.value = copyConfig(state.pivot);
  draft.value = copyConfig(state.pivot);
  pivot.value = {
    ...copyConfig(state.pivot),
    values: state.pivot.values.map((value) => ({
      ...value,
      renderCell: renderMetric,
    })),
  };
  reportSlicers.value = state.slicers || [];
  reportDateRanges.value = state.dateRanges || [];
  chartType.value = state.chart?.type || 'grouped';
  chartScale.value = state.chart?.scale || 'series';
  hiddenSeries.value = state.chart?.hiddenSeries || [];
  reportResultFilters.value = state.result?.filters || [];
  reportResultSorts.value = state.result?.sorts || [];
  reportColumnState.value = state.columns || [];
  reportColumnOrder.value = state.columnOrder || null;
  reportRules.value = state.pivotCellRules || [];
  chartEnabled.value = true;
  chartMultiple.value = true;
  tableRef.value?.clearPivotCrossFilter?.();
  crossFilter.value = null;
  nextTick(() => {
    tableRef.value?.clearFilter?.();
    tableRef.value?.filter?.(reportFilterValues.value);
    reportColumnState.value.forEach((column) => {
      if (column.hidden !== undefined)
        tableRef.value?.setColumnVisible?.(column.prop, !column.hidden);

      if (column.width !== undefined)
        tableRef.value?.onHeaderDragend?.(column.width, undefined, {
          prop: column.prop,
        });
    });

    if (reportColumnOrder.value)
      tableRef.value?.setColumnOrder?.(reportColumnOrder.value);
  });
}

/**
 * 按拖拽位置重排结果叶子列，并同步可保存的列顺序
 * @param {number} oldIndex 拖拽列原先在叶子列中的索引
 * @param {number} newIndex 拖拽列目标索引
 */
function onColumnDragSort(oldIndex, newIndex) {
  const allColumns = tableRef.value?.getColumns?.();

  if (!allColumns?.length) return;

  const leaves = allColumns.filter((col) => !col.children?.length);

  const props = leaves.map((col) => col.prop).filter(Boolean);

  if (!props.length) return;

  const order = [...props];

  const [moved] = order.splice(oldIndex, 1);

  order.splice(newIndex, 0, moved);
  reportColumnOrder.value = order;
  tableRef.value?.setColumnOrder?.(order);
}

/**
 * 将表格过滤字段映射转换为可保存的报表结果过滤列表
 * @param {object} filters 以结果列字段为键的过滤值映射
 */
function onReportFilters(filters) {
  reportResultFilters.value = Object.entries(filters).map(([prop, values]) => ({
    prop,
    values,
  }));
}

/**
 * 将表格排序通知转换为报表排序状态，无有效排序时清空列表
 * @param {object|null|undefined} sort 当前结果列及其排序方向
 * @param {string} [sort.prop] 结果列字段名
 * @param {'ascending'|'descending'|false|null} [sort.order] 当前排序方向或取消标记
 */
function onReportSort(sort) {
  reportResultSorts.value =
    sort?.prop && sort?.order
      ? [
          {
            prop: sort.prop,
            order: sort.order === 'ascending' ? 'asc' : 'desc',
          },
        ]
      : [];
}

watch(
  () => pivotState.value.status,
  (status) => {
    if (status === 'ready')
      nextTick(() => {
        tableRef.value?.clearFilter?.();
        tableRef.value?.filter?.(reportFilterValues.value);
      });
  },
);

const chartData = shallowRef(null);

const chartError = ref('');

const chartDisabled = computed(
  () => busy.value || aggregating.value || !!errorMessage.value,
);

const chartMessage = computed(() => {
  if (chartError.value) return chartError.value;

  if (errorMessage.value) return '计算失败，暂无图表结果。';

  if (aggregating.value) return '后台聚合中，等待新结果。';

  if (busy.value) return '正在更新结果。';

  return !pivot.value ? '原始明细模式不生成透视图表。' : '';
});

const chartMetrics = computed(() => [
  ...new Map(
    (chartData.value?.columns || []).flatMap((column) =>
      (column.pivot.values
        ? pivotColumnValueIds(column)
        : [column.pivot.valueId]
      ).map((id) => [
        id,
        {
          value: id,
          label:
            appliedConfig.value?.values.find((value) => value.id === id)
              ?.label ||
            (column.pivot.values?.[id] || column.pivot).field ||
            id,
        },
      ]),
    ),
  ).values(),
]);

const chartColumns = computed(() =>
  (chartData.value?.columns || [])
    .filter(
      (column) =>
        column.pivot.valueId === chartValueId.value ||
        chartValueId.value in (column.pivot.values || {}),
    )
    .map((column) => ({
      value: column.prop,
      label:
        (appliedConfig.value?.columns || [])
          .filter((field) => field in (column.pivot.dimensions || {}))
          .map((field) => column.pivot.dimensions[field] ?? '空值')
          .join(' / ') || column.label,
    })),
);

const chartSeriesColumns = computed(() =>
  (chartData.value?.columns || []).map((column) => ({
    value: column.prop,
    label:
      (appliedConfig.value?.columns || [])
        .filter((field) => field in (column.pivot.dimensions || {}))
        .map((field) => column.pivot.dimensions[field] ?? '空值')
        .concat(column.pivot.valueId || '')
        .filter((part) => part !== '')
        .join(' / ') || column.label,
  })),
);

/**
 * 在视图更新后读取单指标或多系列图表快照，计算不可用时清空图表
 * @returns {Promise<void>} 图表读取及状态更新完成后的任务
 */
async function refreshChart() {
  chartData.value = null;
  chartError.value = '';
  await nextTick();
  if (!chartEnabled.value || !pivot.value || chartDisabled.value) return;

  try {
    const snapshot = chartMultiple.value
      ? tableRef.value?.getPivotChartSeries?.({
          valueIds: chartValueIds.value.length
            ? chartValueIds.value
            : undefined,
          columnProps: chartColumnProps.value.length
            ? chartColumnProps.value
            : undefined,
          maxCategories: 100,
          maxSeries: 12,
        })
      : tableRef.value?.getPivotChartData?.({
          valueId: chartValueId.value || undefined,
          columnProp: chartColumnProp.value || undefined,
          maxPoints: 100,
        });

    chartData.value = snapshot || null;
    if (!chartMultiple.value) {
      chartValueId.value = snapshot?.valueId || '';
      chartColumnProp.value = snapshot?.column?.prop || '';
    }
  } catch (error) {
    chartError.value = error?.message || '图表读取失败';
  }
}

/**
 * 统计排除合计、小计和父级后的结果行数，并启动图表刷新
 * @param {object[]} rows 表格通知的当前结果行
 */
function onDataChange(rows) {
  resultCount.value = rows.filter(
    (row) => !isPivotTotal(row) && !isPivotSubtotal(row) && !isPivotParent(row),
  ).length;
  refreshChart();
}

watch(
  [
    chartEnabled,
    chartValueId,
    chartColumnProp,
    chartMultiple,
    chartValueIds,
    chartColumnProps,
    chartDisabled,
    pivot,
    pivotState,
  ],
  refreshChart,
);

/**
 * 在图表可用时打开数据点对应的指标构成明细
 * @param {{
 *   row: object,
 *   column: object,
 *   event: MouseEvent
 * }} point 包含结果行、指标列和触发事件的数据点
 * @param {object} point.row 下钻使用的透视结果行
 * @param {object} point.column 下钻使用的指标列
 * @param {MouseEvent} point.event 数据点点击事件，用于恢复触发元素焦点
 */
function onChartDrilldown(point) {
  if (chartDisabled.value || !chartData.value) return;

  openDrilldown(point.row, point.column, point.event);
}

/**
 * 在图表可用时应用交叉过滤，并读取表格接受后的过滤状态
 * @param {object|null} filter 图表提交的交叉过滤条件或清除标记
 */
function onChartCrossFilter(filter) {
  if (chartDisabled.value) return;

  tableRef.value?.setPivotCrossFilter?.(filter);
  crossFilter.value = tableRef.value?.getPivotCrossFilter?.() || null;
}

/**
 * 将当前多系列图表快照下载为 CSV，并显示导出错误
 * @returns {Promise<void>} 图表导出处理完成后的任务
 */
async function exportChart() {
  if (chartDisabled.value || !chartData.value?.series) return;

  try {
    await saveBlob({
      fileName: 'pivot-chart',
      blob: new Blob([generatePivotChartCsv(chartData.value)], {
        type: 'text/csv;charset=utf-8',
      }),
      extension: 'csv',
      mime: 'text/csv',
      description: 'Pivot chart data',
    });
  } catch (error) {
    chartError.value = error?.message || '图表导出失败';
  }
}

const exporting = ref(false);

const exportError = ref('');

/**
 * 在计算与导出空闲时打印结果或下载 CSV、XLSX，并维护导出状态
 * @param {string} format csv、xlsx 或 print 导出方式
 * @returns {Promise<void>} 导出调用处理完成后的任务，打印不等待用户操作
 */
async function exportResult(format) {
  if (busy.value || aggregating.value || exporting.value || errorMessage.value)
    return;

  exporting.value = true;
  exportError.value = '';
  try {
    if (format === 'print') tableRef.value.print({ title: title.value });
    else {
      const method = format === 'csv' ? 'downloadCsv' : 'downloadXlsx';

      await tableRef.value[method]({
        fileName: 'pivot-analysis',
        sheetName: 'Pivot',
      });
    }
  } catch (error) {
    exportError.value = error?.message || '导出失败';
  } finally {
    exporting.value = false;
  }
}

preset('region');

defineExpose({
  addMetric,
  aggregating,
  analysisFields,
  appliedConfig,
  apply,
  axisAnalysisOptions,
  baseItems,
  busy,
  cancel,
  chartColumns,
  chartData,
  chartEnabled,
  chartMultiple,
  chartValueIds,
  columns,
  copyConfig,
  data,
  dirty,
  draft,
  draftValidation,
  drillDialog,
  drillRows,
  errorMessage,
  exportError,
  exportResult,
  exporting,
  metricField,
  onAxisChange,
  onChartDrilldown,
  onDataChange,
  onPivotChange,
  onPivotState,
  pivot,
  refreshChart,
  reportColumnOrder,
  reportSlicers,
  reportState,
  rowGroups,
  selectView,
  setAxisAnalysis,
  setBaseMode,
  setRowHierarchy,
  sourceSize,
  swapAxes,
  tableRef,
  title,
  valid,
  view,
});
</script>

<template>
  <Layout
    title="透视分析"
    class="pivot-workbench"
    :aria-busy="busy || aggregating"
  >
    <template #table>
      <section
        class="pivot-results"
        aria-label="销售分析"
      >
        <header class="pivot-heading">
          <div>
            <h2>{{ title }}</h2>
            <p>选择分析视角，或在右侧编辑配置后应用。</p>
          </div>
          <div
            class="pivot-status"
            role="status"
            aria-live="polite"
          >
            <span class="pivot-pill is-muted">
              销售数据集 · {{ data.length.toLocaleString() }} 条
            </span>
            <span
              v-if="aggregating"
              class="pivot-pill is-busy"
            >
              聚合中
            </span>
            <span
              v-else-if="busy"
              class="pivot-pill is-busy"
            >
              应用中
            </span>
            <span
              v-else-if="dirty"
              class="pivot-pill is-accent"
            >
              草稿未应用
            </span>
            <span
              v-else
              class="pivot-pill is-muted"
            >
              已同步
            </span>
          </div>
        </header>

        <div class="pivot-toolbar">
          <div
            ref="viewSelector"
            class="pivot-view-selector"
          >
            <ui-segmented
              :model-value="view === 'detail' ? undefined : view"
              :options="viewOptions"
              size="small"
              aria-label="透视分析视角"
              :disabled="busy || switchingView"
              @update:model-value="selectView"
            />
          </div>
          <div class="pivot-toolbar-actions">
            <ui-button
              size="small"
              :type="view === 'detail' ? 'primary' : 'default'"
              :plain="view !== 'detail'"
              :aria-pressed="view === 'detail'"
              :disabled="busy || switchingView"
              @click="selectView('detail')"
            >
              原始明细
            </ui-button>
            <span
              v-if="dirty"
              class="pivot-view-hint"
            >
              当前结果未包含草稿修改
            </span>
          </div>
        </div>

        <section
          class="pivot-output"
          aria-label="分析结果"
        >
          <div
            class="pivot-result-meta"
            aria-live="polite"
          >
            <span class="pivot-meta-stat">
              <strong>{{ resultCount.toLocaleString() }}</strong>
              {{ pivot ? '个分析分组' : '条明细' }}
            </span>
            <span class="pivot-pill is-muted">
              {{
                pivot
                  ? `${pivot.values.length} 个指标 · ${pivot.totals ? '包含合计' : '不含合计'}`
                  : '虚拟滚动 · 按需渲染'
              }}
            </span>
            <span
              v-if="pivot?.filters.length"
              class="pivot-pill"
            >
              明细筛选：{{
                pivot.filters.map((filter) => filter.value).join(' / ')
              }}
            </span>
          </div>
          <ClarityXTable
            ref="tableRef"
            :pivot="pivot"
            :columns="columns"
            :data="reportData"
            :sort-orders="reportResultSorts.length ? reportSortOrders : null"
            :pivot-cell-rules="reportRules"
            :loading="aggregating"
            :pager="!!pivot?.rowHierarchy?.paginateGroups"
            :page-size="2"
            :page-sizes="[1, 2, 3, 5, 10]"
            paginate-single-page
            :virtualized="!pivot"
            :height="pivot ? undefined : 420"
            :max-height="420"
            :row-class-name="
              ({ row }) =>
                [
                  isPivotTotal(row) && 'pivot-total-row',
                  isPivotSubtotal(row) && 'pivot-subtotal-row',
                  isPivotParent(row) && 'pivot-parent-row',
                ]
                  .filter(Boolean)
                  .join(' ')
            "
            table-layout="auto"
            column-drag
            fit
            @data-change="onDataChange"
            @column-drag-sort="onColumnDragSort"
            @update:filters="onReportFilters"
            @sort-change="onReportSort"
            @pivot-error="onPivotError"
            @pivot-state-change="onPivotState"
            @update:pivot="onPivotChange"
          />
          <div
            v-if="chartEnabled"
            class="pivot-chart-slot"
          >
            <PivotSeriesChart
              v-if="chartMultiple"
              v-model:type="chartType"
              v-model:hidden-series="hiddenSeries"
              :data="chartData"
              :scale="chartScale"
              :highlighted-keys="crossFilter?.categoryKeys || []"
              :highlighted-value-ids="crossFilter?.valueIds || []"
              :disabled="chartDisabled"
              :message="chartMessage"
              @cross-filter="onChartCrossFilter"
              @drilldown="onChartDrilldown"
            />
            <PivotChart
              v-else
              :data="chartData"
              :disabled="chartDisabled"
              :message="chartMessage"
              @drilldown="onChartDrilldown"
            />
          </div>
          <p
            v-if="errorMessage"
            class="pivot-error"
            role="alert"
          >
            {{ errorMessage }}
          </p>
          <footer class="pivot-footnote">
            {{
              pivot
                ? '行维度与表头箭头即时展开或收起分组；点击指标查看构成明细。合计基于筛选后的原始明细。'
                : '原始数据未修改，切换视角可回到透视分析。'
            }}
          </footer>
        </section>
      </section>
    </template>

    <div
      class="pivot-config"
      aria-label="透视配置"
    >
      <PivotViews
        :config="draft"
        :fields="columns.map((column) => column.prop)"
        :dirty="dirty"
        :disabled="busy || switchingView"
        :valid="valid"
        @restore="restoreView"
      />
      <PanelGroup title="分析工作台">
        <PivotWorkbench
          v-if="appliedConfig"
          :state="reportState"
          source="sales-demo"
          :fields="columns.map((column) => column.prop)"
          :members="{ region: ['华东', '华南', '华北'] }"
          :date-bounds="dateBounds"
          :storage="reportStorage"
          :disabled="busy || aggregating"
          @apply="applyReport"
        />
      </PanelGroup>
      <PanelGroup title="行列维度">
        <div
          v-for="zone in [
            { key: 'rows', label: '行维度' },
            { key: 'columns', label: '列维度' },
          ]"
          :key="zone.key"
          class="pivot-axis"
        >
          <FieldBlock :label="zone.label">
            <ui-select-v2
              v-model="draft[zone.key]"
              :options="dimensionOptions"
              multiple
              clearable
              collapse-tags
              collapse-tags-tooltip
              size="small"
              class="w-full"
              :aria-label="zone.label"
              placeholder="不分组"
              :disabled="busy"
              @update:model-value="onAxisChange(zone.key)"
            />
          </FieldBlock>
          <FieldBlock
            v-if="draft[zone.key].includes('date')"
            label="日期分组"
            class="pivot-date-group"
          >
            <ui-select-v2
              v-model="draft.dateGroups.date"
              :options="dateOptions"
              size="small"
              class="w-full"
              aria-label="销售日期分组"
              :disabled="busy"
              @update:model-value="onDateGroupChange"
            />
          </FieldBlock>
          <div
            v-if="draft[zone.key].length > 1"
            class="pivot-dimension-order"
          >
            <span
              v-for="(field, index) in draft[zone.key]"
              :key="field"
            >
              {{ index + 1 }}.
              {{ dimensions.find((item) => item.prop === field)?.label }}
              <ui-button
                v-if="index"
                size="small"
                text
                :disabled="busy"
                :aria-label="`前移${zone.label}${dimensions.find((item) => item.prop === field)?.label}`"
                @click="moveDimension(zone.key, index)"
              >
                前移
              </ui-button>
            </span>
          </div>
          <FieldBlock :label="`${zone.label}排序`">
            <ui-select-v2
              :model-value="draft.sort[zone.key] || 'source'"
              :options="sortOptions"
              size="small"
              class="w-full"
              :aria-label="`${zone.label}排序`"
              :disabled="busy"
              @update:model-value="setSort(zone.key, $event)"
            />
          </FieldBlock>
        </div>
        <ButtonGroup>
          <ui-button
            size="small"
            :disabled="busy || (!draft.rows.length && !draft.columns.length)"
            @click="swapAxes"
          >
            交换行列轴
          </ui-button>
        </ButtonGroup>
      </PanelGroup>
      <PanelGroup title="行层级">
        <SwitchRow
          :model-value="!!draft.rowHierarchy"
          label="行层级聚合"
          :disabled="busy || !draft.rows.length"
          @update:model-value="setRowHierarchy"
        />
        <template v-if="draft.rowHierarchy && draft.rows.length">
          <FieldBlock label="行可见层数">
            <ui-select-v2
              :model-value="
                Math.min(draft.rowHierarchy.depth, draft.rows.length)
              "
              :options="
                draft.rows.map((_, index) => ({
                  value: index + 1,
                  label: `前 ${index + 1} 层`,
                }))
              "
              size="small"
              class="w-full"
              aria-label="行维度可见层数"
              :disabled="busy"
              @update:model-value="draft.rowHierarchy.depth = $event"
            />
          </FieldBlock>
          <SwitchRow
            v-model="draft.rowHierarchy.subtotals"
            label="行层级小计"
            :disabled="
              busy || Math.min(draft.rowHierarchy.depth, draft.rows.length) < 2
            "
          />
          <SwitchRow
            v-model="draft.rowHierarchy.tree"
            label="紧凑父子层级"
            :disabled="busy"
          />
          <SwitchRow
            v-model="draft.rowHierarchy.paginateGroups"
            label="按顶层组分页"
            :disabled="busy"
          />
          <SwitchRow
            v-model="draft.rowHierarchy.keepGroups"
            label="保持行分组连续"
            :disabled="
              busy ||
              draft.rowHierarchy.paginateGroups ||
              draft.rowHierarchy.tree ||
              Math.min(draft.rowHierarchy.depth, draft.rows.length) < 2
            "
          />
          <FieldBlock
            v-if="draft.rows.length > 1"
            label="收起行分组"
          >
            <ui-select-v2
              :model-value="
                (draft.rowHierarchy.collapsed || []).map((parts) =>
                  JSON.stringify(parts),
                )
              "
              :options="rowGroups"
              multiple
              clearable
              collapse-tags
              collapse-tags-tooltip
              size="small"
              class="w-full"
              aria-label="收起行分组"
              placeholder="全部展开"
              :disabled="busy"
              @update:model-value="
                draft.rowHierarchy.collapsed = $event.map((key) =>
                  JSON.parse(key),
                )
              "
            />
          </FieldBlock>
          <p
            v-if="draft.rowHierarchy.tree"
            class="control-hint"
          >
            紧凑层级将行维度合并为一列，父组在子项之前显示完整聚合值，自动保持组连续。父组不参与结果筛选、排序和分页计数；按普通行分页时每页重复显示对应父组。
          </p>
          <p class="control-hint">
            行维度箭头即时展开或收起前缀；小计按完整筛选明细聚合，不受结果分页影响。
          </p>
          <p
            v-if="draft.rowHierarchy.paginateGroups"
            class="control-hint"
          >
            按顶层组分页时自动保持组连续，每页组数固定；组内全部子行与小计随组显示，实际行数可超过每页组数。表头排序按首个排序子行决定组位置，收起后的聚合值可能改变组顺序。
          </p>
        </template>
        <p
          v-if="!draft.rows.length"
          class="control-hint"
        >
          先选择行维度，再设置层级。
        </p>
      </PanelGroup>
      <PanelGroup title="列层级">
        <SwitchRow
          :model-value="!!draft.columnHierarchy"
          label="列层级表头"
          :disabled="busy || !draft.columns.length"
          @update:model-value="setColumnHierarchy"
        />
        <template v-if="draft.columnHierarchy && draft.columns.length">
          <FieldBlock label="列可见层数">
            <ui-select-v2
              :model-value="
                Math.min(draft.columnHierarchy.depth, draft.columns.length)
              "
              :options="
                draft.columns.map((_, index) => ({
                  value: index + 1,
                  label: `前 ${index + 1} 层`,
                }))
              "
              size="small"
              class="w-full"
              aria-label="列维度可见层数"
              :disabled="busy"
              @update:model-value="draft.columnHierarchy.depth = $event"
            />
          </FieldBlock>
          <SwitchRow
            v-model="draft.columnHierarchy.subtotals"
            label="列层级小计"
            :disabled="
              busy ||
              Math.min(draft.columnHierarchy.depth, draft.columns.length) < 2
            "
          />
          <FieldBlock
            v-if="draft.columns.length > 1"
            label="收起列分组"
          >
            <ui-select-v2
              :model-value="
                (draft.columnHierarchy.collapsed || []).map((parts) =>
                  JSON.stringify(parts),
                )
              "
              :options="columnGroups"
              multiple
              clearable
              collapse-tags
              collapse-tags-tooltip
              size="small"
              class="w-full"
              aria-label="收起列分组"
              placeholder="全部展开"
              :disabled="busy"
              @update:model-value="
                draft.columnHierarchy.collapsed = $event.map((key) =>
                  JSON.parse(key),
                )
              "
            />
          </FieldBlock>
          <p class="control-hint">
            可按层数或单独选择分组收起；收起值与小计从完整筛选明细聚合，不对显示值再次求和。
          </p>
        </template>
        <p
          v-if="!draft.columns.length"
          class="control-hint"
        >
          先选择列维度，再设置层级。
        </p>
      </PanelGroup>
      <PanelGroup title="指标">
        <div
          v-for="(value, index) in draft.values"
          :key="value.id"
          class="pivot-metric"
        >
          <div class="pivot-metric-heading">
            <span>
              <small class="pivot-metric-number">{{ index + 1 }}</small>
              {{
                value.formula
                  ? value.label || '计算指标'
                  : metrics.find((field) => field.prop === value.field)?.label
              }}
            </span>
            <ui-button
              size="small"
              text
              :disabled="busy"
              :aria-label="`移除指标 ${index + 1}`"
              @click="draft.values.splice(index, 1)"
            >
              移除
            </ui-button>
          </div>
          <template v-if="value.formula">
            <FieldBlock label="名称">
              <ui-input
                v-model="value.label"
                size="small"
                class="w-full"
                :disabled="busy"
                :aria-label="`指标 ${index + 1} 名称`"
                placeholder="计算指标"
              />
            </FieldBlock>
            <template
              v-for="(_, operandIndex) in value.formula.operands"
              :key="operandIndex"
            >
              <FieldBlock :label="operandIndex ? '右操作数' : '左操作数'">
                <ui-select-v2
                  :model-value="
                    Object.hasOwn(
                      value.formula.operands[operandIndex],
                      'constant',
                    )
                      ? 'constant'
                      : 'valueId'
                  "
                  :options="[
                    { value: 'valueId', label: '指标' },
                    { value: 'constant', label: '常量' },
                  ]"
                  size="small"
                  class="w-full"
                  :disabled="busy"
                  :aria-label="`指标 ${index + 1} 操作数 ${operandIndex + 1} 类型`"
                  @update:model-value="
                    value.formula.operands[operandIndex] =
                      $event === 'constant'
                        ? { constant: 1 }
                        : { valueId: formulaMetrics(value)[0]?.value || '' }
                  "
                />
              </FieldBlock>
              <FieldBlock :label="operandIndex ? '右值' : '左值'">
                <ui-input-number
                  v-if="
                    Object.hasOwn(
                      value.formula.operands[operandIndex],
                      'constant',
                    )
                  "
                  v-model="value.formula.operands[operandIndex].constant"
                  :controls="false"
                  size="small"
                  class="w-full"
                  :disabled="busy"
                  :aria-label="`指标 ${index + 1} 常量 ${operandIndex + 1}`"
                />
                <ui-select-v2
                  v-else
                  :model-value="value.formula.operands[operandIndex].valueId"
                  :options="formulaMetrics(value)"
                  size="small"
                  class="w-full"
                  :disabled="busy"
                  :aria-label="`指标 ${index + 1} 操作数 ${operandIndex + 1}`"
                  @update:model-value="
                    value.formula.operands[operandIndex] = { valueId: $event }
                  "
                />
              </FieldBlock>
            </template>
            <FieldBlock label="运算">
              <ui-select-v2
                v-model="value.formula.operator"
                :options="formulaOperators"
                size="small"
                class="w-full"
                :disabled="busy"
                :aria-label="`指标 ${index + 1} 运算`"
              />
            </FieldBlock>
            <p class="control-hint">
              指标引用使用同一交叉桶的原始聚合值，可选有限数字常量；总计从完整明细的依赖聚合值计算，不求和子项比值。依赖删除或循环时禁止应用，零除与非有限数值为空。
            </p>
          </template>
          <FieldBlock
            v-else
            label="聚合方式"
          >
            <ui-select-v2
              v-model="value.aggregate"
              :aria-label="`指标 ${index + 1} 聚合方式`"
              :options="aggregates"
              size="small"
              class="w-full"
              :disabled="busy"
              @update:model-value="resetMetricDisplay(value)"
            />
          </FieldBlock>
          <FieldBlock
            v-if="!value.formula && value.aggregate === 'weightedAvg'"
            label="权重字段"
            class="pivot-metric-setting"
          >
            <ui-select-v2
              v-model="value.weightField"
              :options="
                metricOptions.filter((field) => field.value !== '$calculated')
              "
              size="small"
              class="w-full"
              :aria-label="`指标 ${index + 1} 权重字段`"
              :disabled="busy"
            />
          </FieldBlock>
          <FieldBlock
            label="显示方式"
            class="pivot-metric-setting"
          >
            <label
              :for="`pivot-show-as-${index}`"
              class="site-integration-label"
            >
              指标 {{ index + 1 }} 显示方式
            </label>
            <ui-select-v2
              :id="`pivot-show-as-${index}`"
              v-model="value.showAs"
              :options="showAsOptions"
              size="small"
              class="w-full"
              :aria-label="`指标 ${index + 1} 显示方式`"
              :disabled="busy"
              placeholder="聚合值"
              @update:model-value="resetMetricDisplay(value, true)"
            />
          </FieldBlock>
          <FieldBlock
            v-if="analysisAxis(value)"
            label="分析字段"
            class="pivot-metric-setting"
          >
            <ui-select-v2
              :model-value="value.baseField || ''"
              :options="analysisFields(value)"
              :empty-values="[null, undefined]"
              size="small"
              class="w-full"
              :aria-label="`指标 ${index + 1} 分析字段`"
              :disabled="busy"
              @update:model-value="
                $event ? (value.baseField = $event) : delete value.baseField
              "
            />
          </FieldBlock>
          <p
            v-if="analysisAxis(value)"
            class="control-hint"
          >
            自动使用当前前缀末级；指定字段时仅改变该字段，保留前后层及另一轴约束。字段因收起不可见时为空；移出分析轴后请重新选择，交换行列会同步转换分析方向。
          </p>
          <p
            v-if="
              [
                'populationVariance',
                'sampleVariance',
                'populationStdDev',
                'sampleStdDev',
              ].includes(value.aggregate)
            "
            class="control-hint"
          >
            总体方差除以有效数值数，样本方差除以有效数值数减一；标准差为对应方差的平方根。样本少于两个有效数值时显示空值，合计从完整明细计算。
          </p>
          <p
            v-if="
              ['parentRowPercent', 'parentColumnPercent'].includes(value.showAs)
            "
            class="control-hint"
          >
            按当前单元格直接父级的完整明细计算，并保留另一轴约束；顶层以该轴整体为父级。结果筛选与分页不重算分母，收起后按实际层级确定父级。
          </p>
          <p
            v-if="value.showAs === 'index'"
            class="control-hint"
          >
            指数 = 单元格值 × 全局合计 ÷（行合计 ×
            列合计），不是百分比。非负可加指标中，1 表示与总体分布一致，大于 1
            表示相对集中；零分母显示空值。
          </p>
          <p
            v-if="value.showAs?.includes('Rank')"
            class="control-hint"
          >
            在分析字段的同层可见项中比较。并列同名次且后续跳号，空值不参与；排名轴总计为空。结果筛选、排序与分页不重排名，收起会改变比较范围。
          </p>
          <p
            v-if="value.showAs?.includes('Running')"
            class="control-hint"
          >
            按分析字段维度顺序累加同层聚合值；累计占比分母为这些聚合值之和。缺失组合及空值跳过，累计轴总计为空，结果排序筛选与分页不重算；平均值等指标不是合并明细后的统计值。
          </p>
          <p
            v-if="value.showAs?.includes('Difference')"
            class="control-hint"
          >
            变化率为差值除以基准原值。无对应基准、空值或零基准变化率为空；结果筛选排序与分页不重算。前后同级项按维度顺序，日历比较按真实期间，不跳过期间缺口。
          </p>
          <FieldBlock
            v-if="value.showAs?.includes('Difference')"
            label="比较基准"
          >
            <ui-select-v2
              :model-value="
                value.baseItem?.period
                  ? value.baseItem.period === 'previous'
                    ? 'calendarPrevious'
                    : 'yearAgo'
                  : typeof value.baseItem === 'object'
                    ? 'fixed'
                    : value.baseItem || 'previous'
              "
              :options="[
                { value: 'previous', label: '前一同级项' },
                { value: 'next', label: '后一同级项' },
                { value: 'fixed', label: '指定同级值' },
                { value: 'calendarPrevious', label: '日历上一期间' },
                { value: 'yearAgo', label: '日历去年同期' },
              ]"
              size="small"
              class="w-full"
              :aria-label="`指标 ${index + 1} 比较基准`"
              :disabled="busy"
              @update:model-value="setBaseMode(value, $event)"
            />
          </FieldBlock>
          <FieldBlock
            v-if="
              value.showAs?.includes('Difference') &&
              typeof value.baseItem === 'object' &&
              !value.baseItem?.period
            "
            label="基准值"
          >
            <ui-select-v2
              :model-value="JSON.stringify([value.baseItem.value])"
              :options="baseItems(value)"
              size="small"
              class="w-full"
              filterable
              :aria-label="`指标 ${index + 1} 基准值`"
              :disabled="busy"
              placeholder="选择指定值"
              @update:model-value="
                value.baseItem = { value: JSON.parse($event)[0] }
              "
            />
          </FieldBlock>
          <FieldBlock
            v-if="
              value.showAs?.includes('Difference') &&
              typeof value.baseItem === 'object' &&
              !value.baseItem?.period
            "
            label="基准范围"
          >
            <ui-select-v2
              :model-value="value.baseScope || 'visible'"
              :options="[
                { value: 'visible', label: '可见同级项' },
                { value: 'source', label: '完整筛选明细' },
              ]"
              size="small"
              class="w-full"
              :aria-label="`指标 ${index + 1} 基准范围`"
              :disabled="busy"
              @update:model-value="
                $event === 'source'
                  ? (value.baseScope = 'source')
                  : delete value.baseScope
              "
            />
          </FieldBlock>
          <p
            v-if="
              value.showAs?.includes('Difference') && value.baseItem?.period
            "
            class="control-hint"
          >
            请选择分析轴上的日期字段并设置年、季、月或 ISO
            周分组。日历基准使用完整筛选明细，不受收起与 Top N 隐藏影响；ISO
            周同比匹配上个周年同周号，不存在的第 53
            周为空。明细筛选仍会移除基准。
          </p>
          <p
            v-if="
              value.showAs?.includes('Difference') &&
              typeof value.baseItem === 'object' &&
              !value.baseItem?.period
            "
            class="control-hint"
          >
            完整明细范围可读取被收起或 Top N
            隐藏的基准，仍保留其余字段及另一轴约束；明细筛选会移除基准。可见范围只比较显示的同级项。切换轴或筛选不会自动替换已选基准。
          </p>
        </div>
        <FieldBlock label="添加字段">
          <ui-select-v2
            v-model="metricField"
            :options="metricOptions"
            size="small"
            class="w-full"
            aria-label="添加指标字段"
            :disabled="busy"
          />
        </FieldBlock>
        <ButtonGroup>
          <ui-button
            size="small"
            :disabled="busy"
            @click="addMetric"
          >
            添加指标
          </ui-button>
        </ButtonGroup>
        <p class="control-hint">同一字段可添加多个指标，分别设置聚合方式。</p>
        <p
          v-if="!valid"
          class="pivot-validation"
          role="status"
        >
          {{ draftValidation }}
        </p>
      </PanelGroup>
      <PanelGroup title="值筛选与排序">
        <p class="control-hint">
          聚合后按所选字段的前缀完整合计比较，同父组内独立筛选；两轴各自使用完整另一轴，不按某个交叉单元格比较。
        </p>
        <template
          v-for="axis in ['rows', 'columns']"
          :key="axis"
        >
          <SwitchRow
            :model-value="!!draft.axisAnalysis?.[axis]"
            :label="axis === 'rows' ? '启用行值分析' : '启用列值分析'"
            :disabled="
              busy ||
              (!draft.axisAnalysis?.[axis] &&
                (!draft[axis].length || !draft.values.length))
            "
            @update:model-value="setAxisAnalysis(axis, $event)"
          />
          <template v-if="draft.axisAnalysis?.[axis]">
            <FieldBlock :label="axis === 'rows' ? '行分析字段' : '列分析字段'">
              <ui-select-v2
                v-model="draft.axisAnalysis[axis].field"
                :options="axisAnalysisOptions(axis, 'field')"
                size="small"
                class="w-full"
                :disabled="busy"
                :aria-label="`${axis} 值分析字段`"
              />
            </FieldBlock>
            <FieldBlock label="依据指标">
              <ui-select-v2
                v-model="draft.axisAnalysis[axis].valueId"
                :options="axisAnalysisOptions(axis, 'valueId')"
                size="small"
                class="w-full"
                :disabled="busy"
                :aria-label="`${axis} 值分析指标`"
              />
            </FieldBlock>
            <FieldBlock label="显示顺序">
              <ui-select-v2
                :model-value="draft.axisAnalysis[axis].order || 'source'"
                :options="[
                  { value: 'source', label: '维度初始顺序' },
                  { value: 'desc', label: '指标值降序' },
                  { value: 'asc', label: '指标值升序' },
                ]"
                size="small"
                class="w-full"
                :disabled="busy"
                :aria-label="`${axis} 值分析顺序`"
                @update:model-value="
                  $event === 'source'
                    ? delete draft.axisAnalysis[axis].order
                    : (draft.axisAnalysis[axis].order = $event)
                "
              />
            </FieldBlock>
            <FieldBlock label="保留方式">
              <ui-select-v2
                :model-value="
                  draft.axisAnalysis[axis].top != null
                    ? 'top'
                    : draft.axisAnalysis[axis].bottom != null
                      ? 'bottom'
                      : 'all'
                "
                :options="[
                  { value: 'all', label: '全部范围内项' },
                  { value: 'top', label: 'Top N · 最大值' },
                  { value: 'bottom', label: 'Bottom N · 最小值' },
                ]"
                size="small"
                class="w-full"
                :disabled="busy"
                :aria-label="`${axis} 值分析保留方式`"
                @update:model-value="
                  setAxisLimit(draft.axisAnalysis[axis], $event)
                "
              />
            </FieldBlock>
            <template
              v-if="
                'top' in draft.axisAnalysis[axis] ||
                'bottom' in draft.axisAnalysis[axis]
              "
            >
              <FieldBlock label="保留数量">
                <ui-input-number
                  :model-value="
                    draft.axisAnalysis[axis].top ??
                    draft.axisAnalysis[axis].bottom
                  "
                  :min="1"
                  :controls="false"
                  size="small"
                  class="w-full"
                  :disabled="busy"
                  :aria-label="`${axis} 值分析数量`"
                  @update:model-value="
                    draft.axisAnalysis[axis][
                      Object.hasOwn(draft.axisAnalysis[axis], 'top')
                        ? 'top'
                        : 'bottom'
                    ] = $event ?? 0
                  "
                />
              </FieldBlock>
              <SwitchRow
                :model-value="!!draft.axisAnalysis[axis].includeTies"
                :label="axis === 'rows' ? '行保留边界并列' : '列保留边界并列'"
                :disabled="busy"
                @update:model-value="
                  draft.axisAnalysis[axis].includeTies = $event
                "
              />
            </template>
            <FieldBlock
              v-for="bound in ['min', 'max']"
              :key="bound"
              :label="bound === 'min' ? '最小值' : '最大值'"
            >
              <ui-input-number
                :model-value="draft.axisAnalysis[axis][bound]"
                :controls="false"
                placeholder="不限"
                size="small"
                class="w-full"
                :disabled="busy"
                :aria-label="`${axis} 值分析 ${bound}`"
                @update:model-value="
                  setAxisBound(draft.axisAnalysis[axis], bound, $event)
                "
              />
            </FieldBlock>
          </template>
        </template>
        <p class="control-hint">
          范围包含边界，先范围筛选再取 N；默认精确保留 N
          项，同值遵循维度初始顺序。指标采用原始聚合或公式值，不采用显示占比。父组、总计、占比分母保持完整明细口径；收起隐藏的分析字段不拆开祖先。Top
          N 不绕过聚合预算，结果排序仍可覆盖行顺序。
        </p>
      </PanelGroup>
      <PanelGroup title="维度分组">
        <PivotGrouping
          v-for="field in [
            ...new Set([...draft.rows, ...draft.columns]),
          ].filter((field) => field !== 'date')"
          :key="field"
          :pivot="draft"
          :field="field"
          :label="
            dimensions.find((item) => item.prop === field)?.label || field
          "
          :data="data"
          :disabled="busy"
          @change="draft = $event"
        />
        <p class="control-hint">
          数值维度可选择销售额或销量。日期沿用 UTC
          日期分组；此处修改仅作用于草稿。
        </p>
      </PanelGroup>
      <PanelGroup title="成员排序与空项">
        <PivotMemberSettings
          v-for="field in [...new Set([...draft.rows, ...draft.columns])]"
          :key="field"
          :pivot="draft"
          :field="field"
          :label="
            dimensions.find((item) => item.prop === field)?.label || field
          "
          :data="data"
          :disabled="busy"
          :on-change="(config) => (draft = config)"
        />
        <p class="control-hint">
          每个字段可独立排序。读取成员会合并源筛选后的分组值，保留目录中的空项；添加使用
          JSON 标量区分数字与文本。仅应用后更新报表，不生成虚构明细。
        </p>
      </PanelGroup>
      <PanelGroup title="明细筛选">
        <p class="control-hint">聚合前生效，同时决定合计和下钻口径。</p>
        <FieldBlock label="筛选字段">
          <ui-select-v2
            v-model="sourceFilterField"
            aria-label="筛选字段"
            :options="dimensionOptions"
            size="small"
            class="w-full"
            :disabled="busy"
          />
        </FieldBlock>
        <ui-button
          size="small"
          :disabled="busy"
          @click="addSourceFilter"
        >
          添加筛选
        </ui-button>
        <div
          v-for="(filter, index) in draft.filters"
          :key="`${filter.field}:${index}`"
        >
          <PivotFilterSettings
            :filter="filter"
            :label="
              dimensions.find((field) => field.prop === filter.field)?.label ||
              filter.field
            "
            :data="data"
            :disabled="busy"
            :on-change="
              (rule) => {
                draft.filters = draft.filters.map((item, cursor) =>
                  cursor === index ? rule : item,
                );
              }
            "
          />
          <ui-button
            size="small"
            :disabled="busy"
            @click="
              draft.filters = draft.filters.filter(
                (_, cursor) => cursor !== index,
              )
            "
          >
            移除筛选
          </ui-button>
        </div>
      </PanelGroup>
      <PanelGroup title="数据与显示">
        <FieldBlock label="报表布局">
          <ui-select-v2
            :model-value="draft.layout || 'legacy'"
            :options="[
              { label: '沿用层级设置', value: 'legacy' },
              { label: '紧凑布局', value: 'compact' },
              { label: '大纲布局', value: 'outline' },
              { label: '表格布局', value: 'tabular' },
            ]"
            aria-label="报表布局"
            size="small"
            class="w-full"
            :disabled="busy"
            @update:model-value="
              draft.layout = $event === 'legacy' ? undefined : $event
            "
          />
        </FieldBlock>
        <FieldBlock label="指标位置">
          <ui-select-v2
            :model-value="draft.valuesAxis || 'columns'"
            :options="[
              { label: '列轴', value: 'columns' },
              { label: '行轴', value: 'rows' },
            ]"
            aria-label="指标位置"
            size="small"
            class="w-full"
            :disabled="busy"
            @update:model-value="draft.valuesAxis = $event"
          />
        </FieldBlock>
        <SwitchRow
          :model-value="draft.repeatLabels !== false"
          label="重复维度标签"
          :disabled="busy"
          @update:model-value="draft.repeatLabels = $event"
        />
        <SwitchRow
          :model-value="draft.rowTotals ?? draft.totals !== false"
          label="显示右侧行合计"
          :disabled="busy"
          @update:model-value="draft.rowTotals = $event"
        />
        <SwitchRow
          :model-value="draft.columnTotals ?? draft.totals !== false"
          label="显示底部列合计"
          :disabled="busy"
          @update:model-value="draft.columnTotals = $event"
        />
        <FieldBlock label="明细规模">
          <label
            for="pivot-source-size"
            class="site-integration-label"
          >
            明细规模
          </label>
          <ui-select-v2
            id="pivot-source-size"
            v-model="sourceSize"
            :options="[
              { label: '96 条 · 功能演示', value: 96 },
              { label: '10,000 条 · 聚合演示', value: 10000 },
              { label: '100,000 条 · 大数据', value: 100000 },
              { label: '1,000,000 条 · 极端', value: 1000000 },
              { label: '10,000,000 条 · 千万级', value: 10000000 },
            ]"
            size="small"
            class="w-full"
            :disabled="busy"
          />
        </FieldBlock>
        <SwitchRow
          v-model="draft.totals"
          label="显示行列合计"
          :disabled="busy"
        />
      </PanelGroup>
      <PanelGroup title="聚合执行">
        <SwitchRow
          :model-value="draft.worker === true"
          label="启用聚合 Worker"
          :disabled="busy"
          @update:model-value="draft.worker = $event"
        />
        <FieldBlock
          v-if="draft.worker"
          label="启用行数阈值"
        >
          <ui-input-number
            v-model="draft.workerThreshold"
            :controls="false"
            :min="0"
            :precision="0"
            size="small"
            class="w-full"
            aria-label="聚合 Worker 行数阈值"
            :disabled="busy"
          />
        </FieldBlock>
        <p
          class="control-hint"
          role="status"
        >
          {{
            aggregating
              ? '后台聚合中，可修改配置后重新应用以取消旧任务。'
              : pivotState.status === 'fallback'
                ? `已降级主线程：${pivotState.reason?.message || 'Worker 不可用'}`
                : pivotState.status === 'ready'
                  ? '后台聚合完成。'
                  : '默认同步；达到阈值才创建 Worker，设为 0 可验证小数据异步路径。'
          }}
        </p>
      </PanelGroup>
      <PanelGroup title="结果图表">
        <SwitchRow
          v-model="chartEnabled"
          label="显示条形图"
          :disabled="busy"
        />
        <template v-if="chartEnabled">
          <SwitchRow
            v-model="chartMultiple"
            label="多系列对比"
            :disabled="chartDisabled"
          />
          <template v-if="chartMultiple">
            <FieldBlock label="图表指标">
              <ui-select-v2
                v-model="chartValueIds"
                :options="chartMetrics"
                multiple
                size="small"
                class="w-full"
                aria-label="多系列图表指标"
                :disabled="chartDisabled"
              />
            </FieldBlock>
            <FieldBlock label="图表列分组">
              <ui-select-v2
                v-model="chartColumnProps"
                :options="chartSeriesColumns"
                multiple
                size="small"
                class="w-full"
                aria-label="多系列图表列分组"
                :disabled="chartDisabled"
              />
            </FieldBlock>
            <FieldBlock label="数值尺度">
              <ui-select-v2
                v-model="chartScale"
                :options="[
                  { value: 'series', label: '各系列独立' },
                  { value: 'shared', label: '同单位共用' },
                ]"
                size="small"
                class="w-full"
                aria-label="图表数值尺度"
              />
            </FieldBlock>
            <ui-button
              size="small"
              :disabled="chartDisabled || !chartData?.categories?.length"
              @click="exportChart"
            >
              导出图表数据 CSV
            </ui-button>
          </template>
          <FieldBlock
            v-else
            label="图表指标"
          >
            <ui-select-v2
              v-model="chartValueId"
              :options="chartMetrics"
              size="small"
              class="w-full"
              aria-label="图表指标"
              :disabled="chartDisabled || !chartMetrics.length"
              @update:model-value="chartColumnProp = ''"
            />
          </FieldBlock>
          <FieldBlock
            v-if="!chartMultiple"
            label="图表列分组"
          >
            <ui-select-v2
              v-model="chartColumnProp"
              :options="chartColumns"
              size="small"
              class="w-full"
              aria-label="图表列分组"
              :disabled="chartDisabled || !chartColumns.length"
            />
          </FieldBlock>
        </template>
        <p class="control-hint">
          图表读取已应用的分页前筛选排序结果，不应用草稿。多系列最多展示 100
          个类别与 12
          个系列，空多选表示全部；空值保留缺口，图例只切换展示。默认各系列独立缩放，跨单位不能共用尺度。CSV
          导出当前有界矩阵，不是图像或 Excel 图表；点击条形查看当前单元格明细。
        </p>
      </PanelGroup>
      <PanelGroup title="结果导出">
        <ButtonGroup>
          <ui-button
            v-for="format in ['csv', 'xlsx', 'print']"
            :key="format"
            size="small"
            :disabled="busy || aggregating || exporting || !!errorMessage"
            :aria-label="`导出结果 ${format}`"
            @click="exportResult(format)"
          >
            {{ format === 'print' ? '打印' : format.toUpperCase() }}
          </ui-button>
        </ButtonGroup>
        <p class="control-hint">
          导出已应用的全部筛选排序结果，不限当前页；保留显示层级、小计和完整口径总计，不应用草稿。多格选区打印仅输出当前选区。
        </p>
        <p
          v-if="exportError"
          class="pivot-error"
          role="alert"
        >
          {{ exportError }}
        </p>
      </PanelGroup>
      <details class="pivot-help">
        <summary>计算口径与性能边界</summary>
        <p>
          日期使用 UTC，周分组遵循 ISO
          周；占比分母来自完整筛选明细，零分母显示空值。加权平均仅使用非负有效权重。
        </p>
        <p>
          Worker
          仅迁移聚合计算，字段投影、传输、结果渲染与下钻仍在主线程，不代表百万行性能。函数聚合或不支持的字段值自动降级，不改变计算口径。
        </p>
      </details>
    </div>
    <template #panel-footer>
      <p
        class="pivot-draft-status"
        :class="{ 'is-dirty': dirty }"
        role="status"
      >
        {{
          generationProgress !== null
            ? `正在生成数据：${Math.round(generationProgress * 100)}%（${sourceSize.toLocaleString('zh-CN')} 行）`
            : busy
              ? '正在更新结果'
              : dirty
                ? '有未应用的修改'
                : '配置已同步'
        }}
        <span>{{ dirty ? '应用后更新结果' : '编辑不会立即重算' }}</span>
      </p>
      <ButtonGroup>
        <ui-button
          type="primary"
          size="small"
          :loading="busy"
          :disabled="!valid || busy || (!dirty && !!pivot)"
          @click="apply"
        >
          {{ busy ? '正在应用…' : pivot ? '应用配置' : '返回透视分析' }}
        </ui-button>
        <ui-button
          size="small"
          :disabled="busy || !dirty"
          @click="cancel"
        >
          撤销修改
        </ui-button>
      </ButtonGroup>
    </template>
    <dialog
      ref="drillDialog"
      class="pivot-drill-dialog"
      aria-labelledby="pivot-drill-title"
      @close="onDrillClose"
    >
      <header class="pivot-heading">
        <div>
          <h3 id="pivot-drill-title">{{ drillTitle }} · 构成明细</h3>
          <p>
            {{ drillRows.length.toLocaleString() }} 条原始记录，不修改源数据。
          </p>
        </div>
        <ui-button
          size="small"
          autofocus
          @click="drillDialog.close()"
        >
          关闭明细
        </ui-button>
      </header>
      <ClarityXTable
        v-if="drillRows.length"
        :columns="columns"
        :data="drillRows"
        :pager="true"
        :page-size="50"
        :page-sizes="[25, 50, 100]"
        :total="drillRows.length"
        :height="360"
        virtualized
        fit
      />
      <p v-else>该组合没有构成明细。</p>
    </dialog>
  </Layout>
</template>

<style scoped>
.pivot-workbench {
  min-height: 0;
  color: var(--site-ink);
  background: var(--site-bg);
}

.pivot-workbench :deep(.control-field-block) {
  grid-template-columns: 84px minmax(0, 1fr);
}

.pivot-workbench :deep(.site-table-wrapper) {
  min-width: 0;
}

.pivot-workbench :deep(.control-hint) {
  color: var(--site-muted);
}

.pivot-results {
  display: grid;
  gap: 14px;
  min-width: 0;
  padding: 16px 18px 18px;
}

.pivot-heading {
  display: flex;
  flex-wrap: wrap;
  gap: 14px 20px;
  align-items: flex-start;
  justify-content: space-between;
}

.pivot-heading h2,
.pivot-heading h3 {
  margin: 0 0 4px;
  font-size: 18px;
  font-weight: 650;
  letter-spacing: -0.02em;
}

.pivot-heading h3 {
  font-size: 16px;
}

.pivot-heading p {
  max-width: 42ch;
  margin: 0;
  font-size: 13px;
  line-height: 1.55;
  color: var(--site-muted);
}

.pivot-status {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  justify-content: flex-end;
}

.pivot-pill {
  display: inline-flex;
  align-items: center;
  min-height: 26px;
  padding: 0 10px;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  color: var(--site-ink);
  background: var(--site-paper);
  border: 1px solid var(--site-line);
  border-radius: 999px;
}

.pivot-pill.is-muted {
  color: var(--site-muted);
}

.pivot-pill.is-busy,
.pivot-pill.is-accent {
  color: var(--site-accent);
  background: color-mix(in srgb, var(--site-accent) 8%, var(--site-paper));
  border-color: color-mix(in srgb, var(--site-accent) 35%, var(--site-line));
}

.pivot-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
  justify-content: space-between;
  padding: 10px 12px;
  background: var(--site-paper);
  border: 1px solid var(--site-line);
  border-radius: 12px;
  box-shadow: 0 8px 22px color-mix(in srgb, var(--site-ink) 4%, transparent);
}

.pivot-toolbar-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.pivot-view-selector {
  max-width: 100%;
  overflow-x: auto;
  scrollbar-width: thin;
}

.pivot-view-selector :deep(.ant-segmented),
.pivot-view-selector :deep(.el-segmented) {
  vertical-align: middle;
}

.pivot-view-selector :deep(.ant-segmented-item-label),
.pivot-view-selector :deep(.el-segmented__item-label) {
  white-space: nowrap;
}

.pivot-view-hint {
  font-size: 12px;
  color: var(--site-muted);
}

.pivot-error {
  padding: 10px 12px;
  margin: 0;
  font-size: 13px;
  color: var(--site-ink);
  background: color-mix(in srgb, rgb(225 29 72) 8%, var(--site-paper));
  border: 1px solid color-mix(in srgb, rgb(225 29 72) 28%, var(--site-line));
  border-radius: 8px;
}

.pivot-output {
  overflow: hidden;
  background: var(--site-paper);
  border: 1px solid var(--site-line);
  border-radius: 12px;
  box-shadow: 0 10px 28px color-mix(in srgb, var(--site-ink) 5%, transparent);
}

.pivot-output :deep(.clarity-xtable) {
  height: auto;
}

.pivot-result-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  padding: 12px 14px;
  background: color-mix(in srgb, var(--site-bg) 55%, var(--site-paper));
  border-bottom: 1px solid var(--site-line);
}

.pivot-meta-stat {
  margin-right: auto;
  font-size: 12px;
  color: var(--site-muted);
}

.pivot-meta-stat strong {
  margin-right: 4px;
  font-size: 16px;
  font-weight: 650;
  font-variant-numeric: tabular-nums;
  color: var(--site-ink);
}

.pivot-chart-slot {
  padding: 12px 14px;
  border-top: 1px solid var(--site-line);
}

.pivot-footnote {
  padding: 12px 14px;
  font-size: 12px;
  line-height: 1.55;
  color: var(--site-faint);
  border-top: 1px solid var(--site-line);
}

.pivot-config {
  min-width: 0;
}

.w-full {
  width: 100%;
}

.pivot-dimension-order {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 0 0 10px;
  font-size: 12px;
  color: var(--site-muted);
}

.pivot-dimension-order > span {
  display: inline-flex;
  gap: 4px;
  align-items: center;
  padding: 2px 6px;
  color: var(--site-ink);
  background: var(--site-bg);
  border: 1px solid var(--site-line);
  border-radius: 4px;
}

.pivot-axis + .pivot-axis {
  padding-top: 12px;
  margin-top: 12px;
  border-top: 1px solid var(--site-hair);
}

.pivot-metric {
  padding: 10px;
  margin-bottom: 10px;
  background: var(--site-bg);
  border: 1px solid var(--site-line);
  border-radius: 4px;
}

.pivot-metric-setting,
.pivot-date-group {
  margin-top: 10px;
}

.pivot-draft-status {
  display: flex;
  gap: 8px;
  justify-content: space-between;
  margin: 0 0 10px;
  font-size: 12px;
  color: var(--site-ink);
}

.pivot-draft-status.is-dirty {
  color: var(--site-accent);
}

.pivot-draft-status span {
  color: var(--site-muted);
}

.pivot-workbench :deep(.control-panel-footer .ant-btn:first-child),
.pivot-workbench :deep(.control-panel-footer .el-button:first-child) {
  flex: 1;
}

.pivot-metric-heading {
  display: flex;
  gap: 6px;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
  font-size: 12px;
}

.pivot-metric-number {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  margin-right: 6px;
  font-size: 11px;
  color: var(--site-muted);
  border: 1px solid var(--site-line);
  border-radius: 3px;
}

.pivot-validation {
  margin: 12px 0 0;
  font-size: 12px;
  color: var(--site-accent);
}

.pivot-help {
  margin-top: 22px;
  font-size: 12px;
  line-height: 1.7;
  color: var(--site-muted);
}

.pivot-help summary {
  cursor: pointer;
}

.pivot-help p {
  margin: 10px 0;
}

.pivot-output :deep(.pivot-drill-trigger:focus-visible),
.pivot-help summary:focus-visible {
  outline: 2px solid var(--site-accent);
  outline-offset: 3px;
}

/* 示例使用右侧草稿编辑器，避免内置即时字段栏与草稿配置形成两个入口。 */
.pivot-output :deep(.clarity-xtable--pivot) {
  display: none;
}

.pivot-output :deep(.pivot-total-row td) {
  font-weight: 600;
  background: var(--site-bg);
}

.pivot-output :deep(.pivot-subtotal-row td) {
  font-weight: 600;
  border-top: 1px solid var(--site-line);
}

.pivot-output :deep(.pivot-parent-row td) {
  font-weight: 600;
  background: var(--site-bg);
}

.pivot-output :deep(td) {
  font-variant-numeric: tabular-nums;
}

.pivot-output :deep(.pivot-drill-trigger) {
  width: 100%;
  padding: 0;
  font-variant-numeric: tabular-nums;
  color: inherit;
  text-align: right;
  cursor: pointer;
  background: transparent;
  border: 0;
}

.pivot-output :deep(.pivot-drill-trigger:hover) {
  color: var(--site-accent);
  text-decoration: underline;
}

.pivot-drill-dialog {
  box-sizing: border-box;
  width: 900px;
  max-width: calc(100vw - 32px);
  max-height: calc(100vh - 32px);
  padding: 20px;
  color: var(--site-ink);
  background: var(--site-paper);
  border: 1px solid var(--site-line);
  border-radius: 14px;
  box-shadow: 0 24px 60px color-mix(in srgb, var(--site-ink) 18%, transparent);
}

.pivot-drill-dialog::backdrop {
  background: rgb(0 0 0 / 35%);
}

.pivot-drill-dialog .pivot-heading {
  margin-bottom: 18px;
}

.pivot-drill-dialog :deep(.clarity-xtable--wrapper) {
  height: auto;
}

@media (width <= 900px) {
  .pivot-results {
    padding: 12px;
  }

  .pivot-config :deep(.clarity-xtable--pivot-workbench) {
    grid-template-columns: minmax(0, 1fr);
  }

  .pivot-config :deep(.clarity-xtable--pivot-workbench *) {
    min-width: 0;
  }

  .pivot-workbench {
    display: block;
    overflow: auto;
  }

  .pivot-workbench :deep(.site-table-wrapper) {
    flex: none;
    overflow: visible;
  }

  .pivot-workbench :deep(.control-panel-wrapper) {
    width: 100%;
    overflow: visible;
    border-top: 1px solid var(--site-line);
    border-left: 0;
  }
}
</style>
