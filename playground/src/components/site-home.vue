<script setup>
import { h, nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import { ClarityXTable } from '@clarity/xtable';
import { enterMotion } from '../hooks/use-enter-motion';
import SiteMarkIcon from './site-mark-icon.vue';
import SiteStart from './site-start.vue';

const emit = defineEmits([
  /**
   * 请求打开示例页面
   * @param {string} id 目标示例标识，来自功能项的 id 或固定的 virtual
   */
  'open-example',
]);

const categories = ['家电', '数码', '家具', '服装'];

const regions = ['华东', '华南', '华北', '西南'];

const statuses = ['在售', '预售', '缺货', '下架'];

const rows = Array.from({ length: 36 }, (_, index) => ({
  id: index + 1,
  name: `产品 ${String(index + 1).padStart(2, '0')}`,
  category: categories[index % categories.length],
  region: regions[index % regions.length],
  status: statuses[index % statuses.length],
  stock: ((index * 13) % 200) + 5,
  sales: ((index * 37) % 900) + 12,
}));

/** 首页预览表高度：由宿主 aspect-ratio 实测，回退按 tasteskill 1200/694 */
const stageTableHeight = ref(Math.round((1000 * 694) / 1200));

/** 首页交互表格列：铺满舞台，避免 fit 后中段留白 */
const columns = [
  { type: 'index', label: '#', width: 52, align: 'center', resizable: false },
  {
    prop: 'name',
    label: '产品',
    sortable: true,
    minWidth: 128,
    resizable: false,
  },
  { prop: 'category', label: '品类', minWidth: 88, resizable: false },
  { prop: 'region', label: '区域', minWidth: 88, resizable: false },
  { prop: 'status', label: '状态', minWidth: 80, resizable: false },
  {
    prop: 'stock',
    label: '库存',
    minWidth: 80,
    sortable: true,
    align: 'right',
    resizable: false,
  },
  {
    prop: 'sales',
    label: '销量',
    minWidth: 88,
    sortable: true,
    align: 'right',
    resizable: false,
  },
];

/** 标题按字拆分，对齐 tasteskill hero-word 错峰 */
const heroTitleWords = [
  {
    line: 0,
    words: [
      { char: '企', w: 0, l: 0 },
      { char: '业', w: 1, l: 0 },
      { char: '级', w: 2, l: 0 },
    ],
  },
  {
    line: 1,
    words: [
      { char: '高', w: 3, l: 1 },
      { char: '性', w: 4, l: 1 },
      { char: '能', w: 5, l: 1 },
      { char: '表', w: 6, l: 1 },
      { char: '格', w: 7, l: 1 },
    ],
  },
];

const tableRef = ref(null);

const tableHost = ref(null);

const activeId = ref(null);

const rangeText = ref('1–8');

const renderedCount = ref(0);

const installCopied = ref(false);

const demoPaused = ref(false);

/** 英雄区产品预览自动滚动演示的帧与方向 */
let demoRaf = 0;

let demoDir = 1;

const installCmd = 'pnpm add @clarity/xtable';

/** 核心表格能力导航，标识对应示例入口 */
const coreFeatures = [
  {
    id: 'data',
    index: '01',
    title: '数据与分页',
    text: '支持分页、行级增删改与数据源重置。',
  },
  {
    id: 'columns',
    index: '02',
    title: '列配置',
    text: '支持多级表头、固定列、列宽调整与单元格合并。',
  },
  {
    id: 'style',
    index: '03',
    title: '表格样式',
    text: '支持尺寸、边框、斑马纹，以及行与单元格样式。',
  },
  {
    id: 'virtual',
    index: '04',
    title: '虚拟滚动',
    text: '支持纵向、横向与无限滚动，可视区域外的行与列不进入 DOM。',
  },
  {
    id: 'group',
    index: '05',
    title: '行分组',
    text: '按指定字段生成可展开的分组头，支持多级分组与自定义标题。',
  },
  {
    id: 'tree',
    index: '06',
    title: '树形数据',
    text: '面向组织、物料与单据等多级结构，支持懒加载、展开收起与级联勾选。',
  },
  {
    id: 'selection',
    index: '07',
    title: '行选择',
    text: '支持单选、多选与行点击选中，并可展开行内明细。',
  },
  {
    id: 'sort',
    index: '08',
    title: '排序与筛选',
    text: '支持单列、多列及远程排序筛选，状态可由业务侧受控。',
  },
  {
    id: 'edit',
    index: '09',
    title: '编辑与拖拽',
    text: '支持单元格编辑与校验，行与列均可通过拖拽调整顺序。',
  },
  {
    id: 'display',
    index: '10',
    title: '合计与合并',
    text: '支持合计行，以及跨行、跨列合并。',
  },
  {
    id: 'slots',
    index: '11',
    title: '自定义插槽',
    text: '表头、空状态、分页、加载与页脚均可自定义。',
  },
];

/** 插件能力导航，标识对应插件示例入口 */
const pluginFeatures = [
  {
    id: 'pivot',
    index: 'P1',
    title: '透视分析',
    text: '按行列维度分析销售明细，支持多指标、聚合切换与合计。',
  },
  {
    id: 'master-detail',
    index: 'P2',
    title: '主从表格',
    text: '展开行显示子表格，支持懒加载、缓存与独立的分页排序。',
  },
  {
    id: 'export',
    index: 'P3',
    title: '数据导出',
    text: 'CSV 与 XLSX 导入导出、打印，以及 Pivot 图表导出。',
  },
  {
    id: 'find',
    index: 'P4',
    title: '查找替换',
    text: '表内查找、步进导航与文本替换，支持选区限制。',
  },
  {
    id: 'format',
    index: 'P5',
    title: '条件格式',
    text: '色阶、数据条、图标集，以及 Pivot 指标格式设置。',
  },
  {
    id: 'range',
    index: 'P6',
    title: '区域框选',
    text: '复制粘贴、填充、选区统计与选区图表。',
  },
  {
    id: 'sparkline',
    index: 'P7',
    title: '迷你图',
    text: '单元格内渲染柱状、折线等迷你图，数据为数组。',
  },
];

const features = [...coreFeatures, ...pluginFeatures];

/** 功能图标的 SVG 图形描述，附加标记供样式与动效识别图形部件 */
const featureIcons = {
  data: [
    { tag: 'rect', x: 3, y: 3, width: 18, height: 13, rx: 2 },
    { d: 'M3 7.6h18M3 11.6h18M8.2 7.6v8.4' },
    { tag: 'circle', cx: 7, cy: 20, r: 1.2, fill: true, part: 'page' },
    { tag: 'circle', cx: 12, cy: 20, r: 1.2, part: 'next' },
    { tag: 'circle', cx: 17, cy: 20, r: 1.2 },
  ],
  columns: [
    { tag: 'rect', x: 3, y: 3, width: 18, height: 18, rx: 2 },
    { d: 'M8 3.8v16.4' },
    { d: 'M8 6.6H20.2' },
    { d: 'M3.8 10H20.2M3.8 15.2H20.2' },
    { d: 'M14 6.6v13.6', part: 'divider' },
  ],
  style: [
    {
      tag: 'rect',
      x: 4.4,
      y: 4.3,
      width: 15.2,
      height: 3.5,
      rx: 1,
      part: 'head',
    },
    {
      tag: 'rect',
      x: 4.4,
      y: 8.6,
      width: 4.4,
      height: 3.2,
      rx: 0.6,
      part: 'stripe-a',
    },
    {
      tag: 'rect',
      x: 9.8,
      y: 8.6,
      width: 4.4,
      height: 3.2,
      rx: 0.6,
      part: 'stripe-a',
    },
    {
      tag: 'rect',
      x: 15.2,
      y: 8.6,
      width: 4.4,
      height: 3.2,
      rx: 0.6,
      part: 'stripe-a',
    },
    {
      tag: 'rect',
      x: 4.4,
      y: 12.6,
      width: 4.4,
      height: 3.2,
      rx: 0.6,
      part: 'cell',
    },
    {
      tag: 'rect',
      x: 9.8,
      y: 12.6,
      width: 4.4,
      height: 3.2,
      rx: 0.6,
      part: 'pick',
    },
    {
      tag: 'rect',
      x: 15.2,
      y: 12.6,
      width: 4.4,
      height: 3.2,
      rx: 0.6,
      part: 'cell',
    },
    {
      tag: 'rect',
      x: 4.4,
      y: 16.6,
      width: 4.4,
      height: 3.2,
      rx: 0.6,
      part: 'stripe-b',
    },
    {
      tag: 'rect',
      x: 9.8,
      y: 16.6,
      width: 4.4,
      height: 3.2,
      rx: 0.6,
      part: 'stripe-b',
    },
    {
      tag: 'rect',
      x: 15.2,
      y: 16.6,
      width: 4.4,
      height: 3.2,
      rx: 0.6,
      part: 'stripe-b',
    },
  ],
  virtual: [
    { d: 'M6.5 5h8M6.5 19h8', ghost: true },
    { d: 'M3.5 9.2h13.2', part: 'win-out' },
    { d: 'M3.5 14.2h13.2', part: 'win-in' },
    { d: 'M19.4 4.2v15.6' },
    {
      tag: 'rect',
      x: 18.2,
      y: 8.4,
      width: 2.4,
      height: 7.2,
      rx: 1.2,
      fill: true,
      part: 'thumb',
    },
  ],
  group: [
    { d: 'M3.2 3.4h5.4L5.9 7z', fill: true, part: 'chevron' },
    { d: 'M11 5.2h9.2' },
    { d: 'M9.2 10.2h8.6', part: 'child-a' },
    { d: 'M9.2 13.8h6', part: 'child-b' },
    { d: 'M4.1 16.3v5.4L7.7 19z', fill: true, part: 'row' },
    { d: 'M11 19h6.4', part: 'row' },
  ],
  tree: [
    { tag: 'circle', cx: 6.5, cy: 5.5, r: 1.7, fill: true },
    { d: 'M8.2 5.5H11.2V10.2H13.5', part: 'branch-a' },
    { d: 'M11.2 10.2V14.2H13.5', part: 'branch-b' },
    { tag: 'circle', cx: 15.5, cy: 10.2, r: 1.5, fill: true, part: 'leaf-a' },
    { tag: 'circle', cx: 15.5, cy: 14.2, r: 1.5, fill: true, part: 'leaf-b' },
    { tag: 'circle', cx: 6.5, cy: 20, r: 1.7, fill: true, part: 'row' },
    { d: 'M8.2 20H11.2', part: 'row' },
  ],
  selection: [
    { tag: 'rect', x: 3.2, y: 1.4, width: 5.4, height: 5.4, rx: 1.1 },
    { d: 'M4.6 4.2 5.7 5.4 7.5 3.3', part: 'check' },
    { d: 'M11 4.1h9.2' },
    { tag: 'rect', x: 3.2, y: 9.2, width: 5.4, height: 5.4, rx: 1.1 },
    { d: 'M11 11.9h7.4' },
    { tag: 'rect', x: 3.2, y: 17, width: 5.4, height: 5.4, rx: 1.1 },
    { d: 'M11 19.7h5.6' },
  ],
  sort: [
    { d: 'M7 4.6v6.4M4.8 7.2 7 4.6l2.2 2.6', part: 'up' },
    { d: 'M7 19.4v-6M4.8 16.8 7 19.4l2.2-2.6', part: 'down' },
    { d: 'M14 5.2h6.8L18.4 9.6v3.6l-1 2-1-2V9.6z', fill: true },
  ],
  edit: [
    { tag: 'rect', x: 3, y: 4, width: 11.5, height: 16, rx: 1.8 },
    { d: 'M8.7 7.6v6.2', part: 'caret' },
    { d: 'M5.4 16.4h6.6' },
    { tag: 'circle', cx: 17.4, cy: 8, r: 0.95, fill: true },
    { tag: 'circle', cx: 20.2, cy: 8, r: 0.95, fill: true },
    { tag: 'circle', cx: 17.4, cy: 12, r: 0.95, fill: true, part: 'grip-b' },
    { tag: 'circle', cx: 20.2, cy: 12, r: 0.95, fill: true, part: 'grip-b' },
    { tag: 'circle', cx: 17.4, cy: 16, r: 0.95, fill: true, part: 'grip-c' },
    { tag: 'circle', cx: 20.2, cy: 16, r: 0.95, fill: true, part: 'grip-c' },
  ],
  display: [
    {
      tag: 'rect',
      x: 3.6,
      y: 15.6,
      width: 16.8,
      height: 4.6,
      rx: 1.2,
      fill: true,
    },
    { tag: 'rect', x: 3, y: 3, width: 18, height: 18, rx: 2 },
    { d: 'M5 8.2h14M5 15.2h14' },
    { d: 'M12 8.2v7', part: 'merge' },
  ],
  slots: [
    { tag: 'rect', x: 3, y: 3, width: 18, height: 18, rx: 2 },
    { d: 'M5 8.2h14' },
    {
      tag: 'rect',
      x: 6.2,
      y: 11,
      width: 11.6,
      height: 6.8,
      rx: 1.2,
      fill: true,
      part: 'content',
    },
    {
      tag: 'rect',
      x: 6.2,
      y: 11,
      width: 11.6,
      height: 6.8,
      rx: 1.2,
      dash: true,
      part: 'slot',
    },
  ],
  pivot: [
    { tag: 'rect', x: 3, y: 3, width: 18, height: 18, rx: 2 },
    { d: 'M3 9h18M3 15h18M9 3v18M15 3v18' },
    { tag: 'circle', cx: 6, cy: 6, r: 1.5, fill: true, part: 'cell-a' },
    { tag: 'circle', cx: 12, cy: 12, r: 1.5, fill: true, part: 'cell-b' },
    { tag: 'circle', cx: 18, cy: 18, r: 1.5, fill: true, part: 'cell-c' },
  ],
  'master-detail': [
    { tag: 'rect', x: 3, y: 3, width: 18, height: 8, rx: 2, part: 'master' },
    { d: 'M5 7h14', part: 'master-line' },
    { tag: 'rect', x: 5, y: 13, width: 14, height: 8, rx: 1.5, part: 'detail' },
    { d: 'M7 17h10', part: 'detail-line' },
    { d: 'M12 11v2', part: 'connector' },
  ],
  export: [
    { tag: 'rect', x: 4, y: 3, width: 14, height: 18, rx: 2 },
    { d: 'M8 7h6M8 11h6M8 15h4', part: 'lines' },
    { d: 'M12 14l3 3-3 3', part: 'arrow' },
    { d: 'M15 17h4', part: 'arrow-line' },
  ],
  find: [
    { tag: 'circle', cx: 10, cy: 10, r: 6, part: 'lens' },
    { d: 'M14.5 14.5L19 19', part: 'handle' },
    { d: 'M8 10h4M10 8v4', part: 'plus' },
  ],
  format: [
    { tag: 'rect', x: 3, y: 3, width: 18, height: 18, rx: 2 },
    { d: 'M3 13.2h18' },
    // 色阶：三格由浅到深，对应条件格式着色
    {
      tag: 'rect',
      x: 5,
      y: 5.2,
      width: 4,
      height: 5.6,
      rx: 0.8,
      fill: true,
      soft: true,
      part: 'scale-a',
    },
    {
      tag: 'rect',
      x: 10,
      y: 5.2,
      width: 4,
      height: 5.6,
      rx: 0.8,
      fill: true,
      soft: true,
      part: 'scale-b',
    },
    {
      tag: 'rect',
      x: 15,
      y: 5.2,
      width: 4,
      height: 5.6,
      rx: 0.8,
      fill: true,
      part: 'scale-c',
    },
    // 图标集：升 / 平 / 降
    { d: 'M7 20V16.6M5.5 17.9 7 16.4l1.5 1.5', part: 'icon-up' },
    {
      tag: 'circle',
      cx: 12,
      cy: 18.2,
      r: 1.55,
      fill: true,
      soft: true,
      part: 'icon-mid',
    },
    { d: 'M17 16.4v3.4M15.5 18.3 17 19.8l1.5-1.5', part: 'icon-down' },
  ],
  range: [
    { tag: 'rect', x: 3, y: 3, width: 18, height: 18, rx: 2 },
    {
      tag: 'rect',
      x: 5.5,
      y: 5.5,
      width: 7.5,
      height: 7.5,
      rx: 1,
      fill: true,
      soft: true,
      part: 'tint',
    },
    {
      tag: 'rect',
      x: 5.5,
      y: 5.5,
      width: 7.5,
      height: 7.5,
      rx: 1,
      dash: true,
      part: 'selection',
    },
    {
      tag: 'rect',
      x: 11.4,
      y: 11.4,
      width: 2.4,
      height: 2.4,
      rx: 0.35,
      fill: true,
      part: 'handle',
    },
  ],
  sparkline: [
    { tag: 'rect', x: 3, y: 3, width: 18, height: 18, rx: 2 },
    { d: 'M5 16l3-4 3 2 3-6 3 3 3-2', part: 'line' },
    {
      tag: 'rect',
      x: 5,
      y: 14,
      width: 2,
      height: 4,
      rx: 0.5,
      fill: true,
      part: 'bar-a',
    },
    {
      tag: 'rect',
      x: 9,
      y: 12,
      width: 2,
      height: 6,
      rx: 0.5,
      fill: true,
      part: 'bar-b',
    },
    {
      tag: 'rect',
      x: 13,
      y: 10,
      width: 2,
      height: 8,
      rx: 0.5,
      fill: true,
      part: 'bar-c',
    },
    {
      tag: 'rect',
      x: 17,
      y: 13,
      width: 2,
      height: 5,
      rx: 0.5,
      fill: true,
      part: 'bar-d',
    },
  ],
};

/**
 * 将图形描述转换为 SVG 节点，并传递填充、虚线与部件样式标记
 * @param {object} shape 路径、矩形或圆形的几何描述
 * @returns {import('vue').VNode} SVG 图形节点
 */
function iconShape(shape) {
  const attrs = {};

  if (shape.fill) attrs['data-fill'] = '';

  if (shape.soft) attrs['data-soft'] = '';

  if (shape.ghost) attrs['data-ghost'] = '';

  if (shape.dash) attrs['data-dash'] = '';

  if (shape.part) attrs['data-part'] = shape.part;

  if (shape.d) attrs.d = shape.d;

  if (shape.tag === 'rect') {
    attrs.x = shape.x;
    attrs.y = shape.y;
    attrs.width = shape.width;
    attrs.height = shape.height;
    attrs.rx = shape.rx;
  }

  if (shape.tag === 'circle') {
    attrs.cx = shape.cx;
    attrs.cy = shape.cy;
    attrs.r = shape.r;
  }

  return h(shape.tag || 'path', attrs);
}

/** 按功能标识渲染装饰性 SVG 图标的本地组件 */
const FeatureIcon = {
  props: {
    /** 对应功能图形及样式类的功能标识 */
    name: { type: String, required: true },
  },
  setup(props) {
    return () =>
      h(
        'svg',
        {
          class: ['site-feature-icon', `is-${props.name}`],
          xmlns: 'http://www.w3.org/2000/svg',
          viewBox: '0 0 24 24',
          'aria-hidden': 'true',
        },
        (featureIcons[props.name] || []).map(iconShape),
      );
  },
};

const arrowDirs = ['up', 'rise', 'right', 'fall', 'down'];

const arrowDir = Object.fromEntries(
  features.map((item, index) => [item.id, arrowDirs[index % arrowDirs.length]]),
);

const featureGroups = [
  { id: 'data', title: '数据', items: coreFeatures.slice(0, 3) },
  { id: 'structure', title: '结构', items: coreFeatures.slice(3, 6) },
  { id: 'interaction', title: '交互', items: coreFeatures.slice(6, 9) },
  { id: 'present', title: '呈现', items: coreFeatures.slice(9) },
  { id: 'plugin', title: '插件', items: pluginFeatures },
];

/**
 * 能力项滚动入场的组内错峰延迟（不跨组累加，避免越往后越拖）
 * @param {number} index 组内序号
 * @returns {{ '--rise-delay': string }} CSS 自定义属性，供入场动画错峰使用
 */
function riseDelay(index) {
  return {
    '--rise-delay': `calc(${Math.min(index, 4)} * var(--t-stagger, 36ms))`,
  };
}

/**
 * 判断行元素是否与滚动视口垂直相交，忽略半像素边缘误差
 * @param {Element} row 待检查的表格行元素
 * @param {DOMRect} box 滚动视口的边界矩形
 * @returns {boolean} 行是否处于可见范围
 */
function rowIntersects(row, box) {
  const rect = row.getBoundingClientRect();

  return rect.bottom > box.top + 0.5 && rect.top < box.bottom - 0.5;
}

/**
 * 读取表格表头层数，尚未渲染表头时按一层处理
 * @param {Element} host 表格宿主元素
 * @returns {number} 用于换算数据行位置的表头行数
 */
function headerRowCount(host) {
  const count = host.querySelectorAll(
    '.clarity-xtable--header-table tr',
  ).length;

  return count || 1;
}

/**
 * 按行的可见性与无障碍索引计算当前首尾数据行位置
 * @param {Element[]} rowNodes 已渲染的表格行元素
 * @param {DOMRect} box 滚动视口的边界矩形
 * @param {number} headCount 无障碍索引中需扣除的表头行数
 * @returns {{
 *   first: number,
 *   last: number
 * }} 首尾数据行位置，无可见行时均为零
 */
function readVisibleRange(rowNodes, box, headCount) {
  let first = 0;

  let last = 0;

  for (let index = 0; index < rowNodes.length; index += 1) {
    const row = rowNodes[index];

    if (rowIntersects(row, box)) {
      const position = Number(row.getAttribute('aria-rowindex')) - headCount;

      if (!first || position < first) first = position;

      if (position > last) last = position;
    }
  }

  return { first, last };
}

/**
 * 按宿主实测高度写入虚拟表 height（配合 CSS aspect-ratio）
 */
function syncStageTableHeight() {
  const host = tableHost.value;

  if (!host) return;

  const next = Math.round(host.getBoundingClientRect().height);

  if (next > 0 && next !== stageTableHeight.value) {
    stageTableHeight.value = next;
  }
}

/**
 * 从首页表格 DOM 同步已渲染行数与当前可见行范围
 */
function syncStageWindow() {
  const host = tableHost.value;

  syncStageTableHeight();

  const scroller = host?.querySelector('.clarity-xtable--body-wrapper');

  if (!host || !scroller) return;

  const rowNodes = scroller.querySelectorAll('.clarity-xtable--row');

  const range = readVisibleRange(
    [...rowNodes],
    scroller.getBoundingClientRect(),
    headerRowCount(host),
  );

  renderedCount.value = rowNodes.length;

  if (!range.last) return;

  rangeText.value = `${range.first}–${range.last}`;
}

/**
 * 在表格更新后恢复当前行，并于当前更新周期和下一帧同步可见范围
 */
function settleWindow() {
  nextTick(() => {
    const selected = rows.find((row) => row.id === activeId.value);

    if (selected) tableRef.value?.setCurrentRow(selected);

    syncStageWindow();
    requestAnimationFrame(syncStageWindow);
  });
}

/**
 * 点击产品行时切换当前行，再次点击同一行时取消选中
 * @param {object} row 用户点击的产品数据行
 */
function onRowClick(row) {
  const same = activeId.value === row.id;

  activeId.value = same ? null : row.id;
  tableRef.value?.setCurrentRow(same ? undefined : row);
}

/**
 * 监听表格尺寸和子节点变化以同步可见范围，并在卸载时释放观察器
 * @param {Element} node 表格宿主元素
 */
function watchStageWindow(node) {
  const resizeObserver = new ResizeObserver(syncStageWindow);

  const mutationObserver = new MutationObserver(syncStageWindow);

  resizeObserver.observe(node);
  mutationObserver.observe(node, { childList: true, subtree: true });
  onBeforeUnmount(() => {
    resizeObserver.disconnect();
    mutationObserver.disconnect();
  });
}

/**
 * 读取表体滚动容器，供可见范围同步与预览演示使用
 * @returns {HTMLElement | null} 表体滚动元素，未挂载时为 null
 */
function getBodyScroller() {
  return (
    tableHost.value?.querySelector('.clarity-xtable--body-wrapper') ?? null
  );
}

/**
 * 是否允许自动演示（尊重系统减少动效偏好）
 * @returns {boolean} 未暂停且未开启减少动效时为 true
 */
function canRunDemo() {
  return (
    !demoPaused.value &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/**
 * 停止英雄区表格自动滚动演示
 */
function stopPreviewDemo() {
  if (demoRaf) {
    cancelAnimationFrame(demoRaf);
    demoRaf = 0;
  }
}

/**
 * 虚拟滚动预览：缓慢往返滚动，展示可视区外行不进入 DOM
 */
function tickVirtualDemo() {
  if (!canRunDemo()) {
    demoRaf = 0;

    return;
  }

  const scroller = getBodyScroller();

  if (!scroller) {
    demoRaf = requestAnimationFrame(tickVirtualDemo);

    return;
  }

  const max = Math.max(0, scroller.scrollHeight - scroller.clientHeight);

  let next = scroller.scrollTop + demoDir * 0.55;

  if (next >= max) {
    next = max;
    demoDir = -1;
  } else if (next <= 0) {
    next = 0;
    demoDir = 1;
  }

  if (typeof tableRef.value?.setScrollTop === 'function') {
    tableRef.value.setScrollTop(next);
  } else {
    scroller.scrollTop = next;
  }

  syncStageWindow();
  demoRaf = requestAnimationFrame(tickVirtualDemo);
}

/**
 * 用户手动操作表格时暂停自动演示，避免抢滚动
 */
function pauseDemoOnInteract() {
  if (demoPaused.value) return;

  demoPaused.value = true;
  stopPreviewDemo();
}

/**
 * 启动中间区虚拟滚动演示动画
 */
function startPreviewDemo() {
  stopPreviewDemo();

  if (!canRunDemo()) return;

  demoDir = 1;
  demoRaf = requestAnimationFrame(tickVirtualDemo);
}

/** 观察区块进入主滚动视口，补齐滚动入场类名（对齐 tasteskill data-enter） */
let scrollRiseObserver = null;

/** 能力区入场结束后再放行「接入」 */
let featuresEnterReady = Promise.resolve();

/** 能力区收束等待定时器 */
let featuresEnterTimer = 0;

/**
 * 解析 CSS 时间值为毫秒
 * @param {string} value CSS 时间
 * @returns {number} 毫秒数，无法解析时为 0
 */
function cssTimeToMs(value) {
  const raw = String(value || '').trim();

  if (!raw) return 0;

  if (raw.endsWith('ms')) return Number.parseFloat(raw) || 0;

  if (raw.endsWith('s')) return (Number.parseFloat(raw) || 0) * 1000;

  return Number.parseFloat(raw) || 0;
}

/**
 * 能力区最后一项入场动画剩余等待（错峰 + 半段入场）
 * @param {Element[]} featureNodes 能力区滚动入场节点
 * @returns {number} 等待毫秒数
 */
function featuresSettleMs(featureNodes) {
  const last = featureNodes[featureNodes.length - 1];

  if (!(last instanceof Element)) return 0;

  /* 从能力区节点读局部 --t-*，避免落到 :root 的慢速默认值 */
  const lastStyle = getComputedStyle(last);

  const stagger = cssTimeToMs(lastStyle.getPropertyValue('--t-stagger')) || 36;

  const enter = cssTimeToMs(lastStyle.getPropertyValue('--t-enter')) || 520;

  const delay =
    cssTimeToMs(lastStyle.getPropertyValue('--rise-delay')) ||
    Math.min(featureNodes.length, 4) * stagger;

  return delay + enter * 0.4;
}

/**
 * 无观察能力时直接落定全部滚动入场节点
 * @param {Element[]} nodes 入场节点
 */
function revealAllScrollRise(nodes) {
  nodes.forEach((node) => node.classList.add('is-in'));
  featuresEnterReady = Promise.resolve();
}

/**
 * 绑定首页区块滚动入场观察器（滚动根为 #main）
 */
function watchScrollRise() {
  scrollRiseObserver?.disconnect();
  scrollRiseObserver = null;
  window.clearTimeout(featuresEnterTimer);

  const nodes = [...document.querySelectorAll('.site-home .site-scroll-rise')];

  if (!nodes.length) return;

  const reduceMotion = window.matchMedia(
    '(prefers-reduced-motion: reduce)',
  ).matches;

  if (reduceMotion || typeof IntersectionObserver === 'undefined') {
    revealAllScrollRise(nodes);

    return;
  }

  const root = document.getElementById('main');

  const featureNodes = nodes.filter((node) => node.closest('.site-features'));

  const startNodes = new Set(nodes.filter((node) => node.closest('#start')));

  let pendingFeatures = featureNodes.length;

  let resolveFeatures = /** @type {(() => void) | null} */ (null);

  featuresEnterReady =
    pendingFeatures === 0
      ? Promise.resolve()
      : new Promise((resolve) => {
          resolveFeatures = resolve;
        });

  const settleFeatures = () => {
    if (!resolveFeatures) return;

    window.clearTimeout(featuresEnterTimer);
    featuresEnterTimer = window.setTimeout(() => {
      resolveFeatures?.();
      resolveFeatures = null;
    }, featuresSettleMs(featureNodes));
  };

  const onRiseEntry = (entry) => {
    if (!entry.isIntersecting) return;

    const el = entry.target;

    scrollRiseObserver?.unobserve(el);

    if (startNodes.has(el)) {
      const safety = window.setTimeout(() => {
        resolveFeatures?.();
        resolveFeatures = null;
      }, 2400);

      featuresEnterReady
        .then(() => {
          window.clearTimeout(safety);
          el.classList.add('is-in');

          return undefined;
        })
        .catch(() => undefined);

      return;
    }

    el.classList.add('is-in');

    if (!el.closest('.site-features')) return;

    pendingFeatures -= 1;
    if (pendingFeatures <= 0) settleFeatures();
  };

  // playground 面向现代浏览器；上方已对无 IntersectionObserver 环境直接落定入场
  // eslint-disable-next-line compat/compat -- gated by typeof check
  scrollRiseObserver = new IntersectionObserver(
    (entries) => entries.forEach(onRiseEntry),
    {
      root: root instanceof Element ? root : null,
      threshold: 0.08,
      rootMargin: '0px 0px -10% 0px',
    },
  );

  nodes.forEach((node) => {
    node.classList.remove('is-in');
    scrollRiseObserver.observe(node);
  });
}

onMounted(() => {
  tableRef.value?.sort('sales', 'descending');
  settleWindow();

  if (tableHost.value) watchStageWindow(tableHost.value);

  nextTick(() => {
    startPreviewDemo();
    watchScrollRise();
  });
});

onBeforeUnmount(() => {
  stopPreviewDemo();
  scrollRiseObserver?.disconnect();
  window.clearTimeout(featuresEnterTimer);
});

/**
 * 将页面平滑滚动到安装与入门示例区域
 */
function openStart() {
  document.getElementById('start')?.scrollIntoView({
    behavior: 'smooth',
    block: 'start',
  });
}

/**
 * 复制安装命令并短暂显示完成态
 */
function copyInstall() {
  const area = document.createElement('textarea');

  area.value = installCmd;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.left = '-9999px';
  document.body.append(area);
  area.select();
  document.execCommand('copy');
  area.remove();

  installCopied.value = true;
  window.setTimeout(() => {
    installCopied.value = false;
  }, 1600);
}
</script>

<template>
  <div class="site-home-scroll">
    <!-- hero-top 全宽渐变层；下方内容再进入 .site-home 栏宽 -->
    <section
      class="site-hero"
      aria-labelledby="site-hero-title"
      data-hero="true"
    >
      <div class="site-hero-copy site-hero-copy--center">
        <button
          type="button"
          class="site-hero-badge"
          @click="openStart"
        >
          <span
            class="site-hero-badge-icon"
            aria-hidden="true"
          >
            <SiteMarkIcon />
          </span>
          <span class="site-hero-badge-copy">
            <b>@clarity/xtable</b>
            <span> · 快速接入</span>
          </span>
          <svg
            class="site-hero-badge-arrow"
            viewBox="0 0 14 14"
            aria-hidden="true"
          >
            <path
              d="M3 7h8M8 3.5 11.5 7 8 10.5"
              fill="none"
              stroke="currentColor"
              stroke-width="1.4"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
        </button>
        <h1 id="site-hero-title">
          <span
            v-for="(line, lineIndex) in heroTitleWords"
            :key="lineIndex"
            class="site-hero-line"
          >
            <span
              v-for="word in line.words"
              :key="`${line.line}-${word.w}`"
              class="site-hero-word"
            >
              <span :style="{ '--w': word.w, '--l': word.l }">{{
                word.char
              }}</span>
            </span>
          </span>
        </h1>
        <p class="site-hero-lead">
          专为单据、主数据与复杂列表打造的 Vue 3
          表格。可视区按需渲染，树形、分组、编辑与筛选一气呵成。
        </p>
        <div class="site-actions site-actions--center">
          <button
            type="button"
            class="site-cmd"
            :class="{ 'is-copied': installCopied }"
            :aria-label="installCopied ? '已复制安装命令' : '复制安装命令'"
            @click="copyInstall"
          >
            <span class="site-cmd-text">$ {{ installCmd }}</span>
            <span
              class="site-cmd-icon"
              aria-hidden="true"
            >
              <template v-if="installCopied">
                <svg
                  class="site-cmd-check"
                  viewBox="0 0 16 16"
                >
                  <path d="M3.2 8.2 6.4 11.4 12.8 4.4" />
                </svg>
              </template>
              <template v-else>
                <svg viewBox="0 0 16 16">
                  <rect
                    x="6"
                    y="6"
                    width="7.5"
                    height="7.5"
                  />
                  <path d="M10 6V3.2H3.2V10H6" />
                </svg>
              </template>
            </span>
          </button>
          <button
            type="button"
            class="site-cta"
            @click="emit('open-example', 'data')"
          >
            查看示例
            <svg
              class="site-cta-arrow"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.75"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M5 12h14" />
              <path d="m13 6 6 6-6 6" />
            </svg>
          </button>
        </div>
      </div>

      <div class="site-preview">
        <div class="site-preview-scene">
          <div
            class="site-preview-frame"
            :class="{ 'is-paused': demoPaused }"
          >
            <div class="site-stage">
              <div
                ref="tableHost"
                class="site-stage-table"
                @pointerdown="pauseDemoOnInteract"
                @wheel="pauseDemoOnInteract"
              >
                <ClarityXTable
                  ref="tableRef"
                  :data="rows"
                  :columns="columns"
                  row-key="id"
                  fit
                  virtualized
                  :pager="false"
                  :buffer="0"
                  :height="stageTableHeight"
                  highlight-current-row
                  @scroll="syncStageWindow"
                  @row-click="onRowClick"
                  @sort-change="settleWindow"
                />
              </div>
              <aside class="site-stage-float">
                <div class="site-stage-float-copy">
                  <div class="site-stage-float-row">
                    <span class="site-live"
                      >可见 {{ rangeText }} / {{ rows.length }}</span
                    >
                  </div>
                  <p class="site-stage-note">
                    排序与选中作用于全部数据，可视区域外的行不进入 DOM。
                  </p>
                </div>
                <strong>当前渲染 {{ renderedCount }} 行</strong>
              </aside>
            </div>
          </div>
        </div>
      </div>
    </section>

    <div class="site-home">
      <section
        class="site-features"
        aria-labelledby="site-features-title"
      >
        <header
          class="site-section-head site-scroll-rise"
          :style="riseDelay(0)"
        >
          <h2 id="site-features-title">核心能力</h2>
          <p>择一能力，即刻体验。</p>
        </header>
        <div class="site-cap">
          <section
            v-for="group in featureGroups"
            :key="group.id"
            :class="{ 'is-wide': group.id === 'plugin' }"
          >
            <h3
              class="site-scroll-rise"
              :style="riseDelay(0)"
            >
              {{ group.title }}
            </h3>
            <hr
              class="site-cap-rule"
              :style="riseDelay(0)"
              aria-hidden="true"
            />
            <ul>
              <li
                v-for="(item, index) in group.items"
                :key="item.id"
                class="site-scroll-rise"
                :style="riseDelay(index + 1)"
              >
                <button
                  type="button"
                  :aria-label="item.title"
                  @click="emit('open-example', item.id)"
                >
                  <span class="site-feature-index">{{ item.index }}</span>
                  <span class="site-feature-mark">
                    <FeatureIcon :name="item.id" />
                  </span>
                  <span class="site-feature-copy">
                    <span class="site-feature-title">{{ item.title }}</span>
                    <span class="site-feature-text">{{ item.text }}</span>
                  </span>
                  <span
                    class="site-feature-go"
                    :class="`is-${arrowDir[item.id]}`"
                    aria-hidden="true"
                  >
                    →
                  </span>
                </button>
              </li>
            </ul>
          </section>
        </div>
      </section>

      <section
        id="start"
        class="site-guide"
        aria-labelledby="site-guide-title"
      >
        <SiteStart />
      </section>

      <footer
        v-motion
        class="site-foot site-scroll-rise"
        v-bind="enterMotion('fade', 0)"
      >
        <strong>CLARITY XTable</strong>
        <span>@clarity/xtable</span>
        <span>Vue 3</span>
      </footer>
    </div>
  </div>
</template>
