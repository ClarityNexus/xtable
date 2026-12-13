<script setup>
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue';
import { siteHref } from '../hooks/site-route';
import SiteFeatureIcon from './site-feature-icon';
import {
  CHIP_BRACKET_D,
  CHIP_PIN_D,
  mountHeroCircuit,
} from './site-plugins-hero-circuit';

const stageDemo = ref(/** @type {string | null} */ (null));

const stageDemoTick = ref(0);

/**
 * @param {string | null} id 舞台演示 id；null 表示默认表格
 */
function enterStageDemo(id) {
  stageDemo.value = id;
  if (id) stageDemoTick.value += 1;
}

/**
 * 开源核心与商业包装对照（SKU 分档，非购买页）
 * @type {{
 *   id: string,
 *   title: string,
 *   license: string,
 *   price: string,
 *   text: string,
 *   items: string[],
 *   featured?: boolean,
 *   cta: { label: string, href: string }
 * }[]}
 */
const tiers = [
  {
    id: 'engine',
    title: '引擎',
    license: 'MIT',
    price: '开源',
    text: '社区核心：先把业务表嵌进产品。',
    items: [
      '虚拟滚动、编辑、树形、分组',
      '@clarity/xtable · @clarity/shared',
      '社区支持与文档示例',
    ],
    cta: { label: '快速接入', href: siteHref('/docs/overview') },
  },
  {
    id: 'pro',
    title: '专业',
    license: '商业',
    price: '按需装配',
    text: '分析、出入与表格协作，按插件装。',
    items: [
      '透视、框选、导出、条件格式',
      '主从、查找替换、迷你图',
      '独立包，按业务选型',
    ],
    featured: true,
    cta: { label: '浏览专业示例', href: siteHref('/demos/pivot') },
  },
  {
    id: 'flagship',
    title: '旗舰',
    license: '商业',
    price: '场景包',
    text: '专业全部 + 制造业场景与后续能力。',
    items: [
      '专业插件全集',
      'manufacturing-scenes 场景包',
      '受控 AI / 审计（规划中）',
    ],
    cta: { label: '查看制造场景', href: siteHref('/docs/manufacturing') },
  },
];

/**
 * 引擎 / 专业 / 旗舰能力对照
 * @type {{ label: string, engine: string, pro: string, flagship: string }[]}
 */
const compareRows = [
  {
    label: '虚拟滚动、编辑、树形、分组',
    engine: '含',
    pro: '含',
    flagship: '含',
  },
  {
    label: '透视分析、区域框选、导出',
    engine: '—',
    pro: '含',
    flagship: '含',
  },
  {
    label: '条件格式、主从、查找、迷你图',
    engine: '—',
    pro: '含',
    flagship: '含',
  },
  {
    label: '制造业场景包',
    engine: '—',
    pro: '—',
    flagship: '含',
  },
  {
    label: '受控 AI / 审计',
    engine: '—',
    pro: '—',
    flagship: '规划中',
  },
  {
    label: '许可',
    engine: 'MIT',
    pro: '商业',
    flagship: '商业',
  },
];

/**
 * 分组插件目录
 * @type {{
 *   id: string,
 *   title: string,
 *   text: string,
 *   plugins: {
 *     id: string,
 *     title: string,
 *     package: string,
 *     tier: string,
 *     text: string,
 *     demo: string,
 *     doc: string
 *   }[]
 * }[]}
 */
const groups = [
  {
    id: 'analytics',
    title: '分析',
    index: '01',
    text: '把明细拉成可下钻的汇总与可视化。',
    plugins: [
      {
        id: 'pivot',
        mark: 'pivot',
        title: '透视分析',
        package: '@clarity/plugin-pivot',
        tier: '专业',
        text: '行列维度、多指标聚合、图表、下钻与远程协议。',
        demo: 'pivot',
        doc: 'pivot',
      },
      {
        id: 'format',
        mark: 'format',
        title: '条件格式',
        package: '@clarity/plugin-format',
        tier: '专业',
        text: '色阶、数据条、图标集，以及 Pivot 指标格式。',
        demo: 'format',
        doc: 'format',
      },
      {
        id: 'sparkline',
        mark: 'spark',
        title: '迷你图',
        package: '@clarity/plugin-sparkline',
        tier: '专业',
        text: '单元格内柱状 / 折线迷你图，数据为数组。',
        demo: 'sparkline',
        doc: 'sparkline',
      },
    ],
  },
  {
    id: 'collaboration',
    title: '协作与出入',
    index: '02',
    text: '像电子表格一样选区操作，并把结果带出系统。',
    plugins: [
      {
        id: 'range',
        mark: 'range',
        title: '区域框选',
        package: '@clarity/plugin-range',
        tier: '专业',
        text: '多单元格复制粘贴、填充、选区统计与选区图表。',
        demo: 'range',
        doc: 'range',
      },
      {
        id: 'export',
        mark: 'export',
        title: '数据导出',
        package: '@clarity/plugin-export',
        tier: '专业',
        text: 'CSV / XLSX 导入导出、打印，以及 Pivot 图表导出。',
        demo: 'export',
        doc: 'export',
      },
      {
        id: 'find',
        mark: 'find',
        title: '查找替换',
        package: '@clarity/plugin-find',
        tier: '专业',
        text: '表内查找、步进导航与文本替换，可限制选区。',
        demo: 'find',
        doc: 'find',
      },
      {
        id: 'master-detail',
        mark: 'master',
        title: '主从表格',
        package: '@clarity/plugin-master-detail',
        tier: '专业',
        text: '展开行挂子表，支持懒加载、缓存与独立分页排序。',
        demo: 'master-detail',
        doc: 'master-detail',
      },
    ],
  },
];

const pluginCount = groups.reduce(
  (sum, group) => sum + group.plugins.length,
  0,
);

/** 当前高亮的包装分档（联动能力对照列） */
const activeTierId = ref('pro');

/** 插件目录分组筛选：all | group.id */
const catalogFilter = ref('all');

const catalogFilters = [
  { id: 'all', label: '全部' },
  ...groups.map((group) => ({ id: group.id, label: group.title })),
];

const visibleGroups = computed(() => {
  if (catalogFilter.value === 'all') return groups;

  return groups.filter((group) => group.id === catalogFilter.value);
});

const visiblePluginCount = computed(() =>
  visibleGroups.value.reduce((sum, group) => sum + group.plugins.length, 0),
);

/**
 * @param {string} id 插件 id
 * @returns {string} SiteFeatureIcon 名称
 */
function pluginIcon(id) {
  if (id === 'master-detail') return 'tree';

  return id;
}

/**
 * @param {string} id 包装分档 id
 */
function focusTier(id) {
  activeTierId.value = id;
}

/** 恢复默认高亮分档（专业） */
function resetTierFocus() {
  activeTierId.value = 'pro';
}

/**
 * @param {FocusEvent} event 分档板焦点离开事件
 */
function onTierBoardFocusOut(event) {
  const related = event.relatedTarget;

  if (
    related instanceof Element &&
    related.closest('.site-plugins-tier-board')
  ) {
    return;
  }

  resetTierFocus();
}

const stageRows = [
  {
    sku: 'A-102',
    name: '阀体组件',
    region: '华东',
    qty: '1,280',
    amount: '¥86.2k',
    spark: [28, 44, 38, 62, 54],
    tone: 0.86,
  },
  {
    sku: 'B-220',
    name: '传动总成',
    region: '华南',
    qty: '860',
    amount: '¥124k',
    spark: [40, 32, 58, 46, 70],
    tone: 1,
  },
  {
    sku: 'C-018',
    name: '密封套件',
    region: '华北',
    qty: '420',
    amount: '¥31.5k',
    spark: [22, 36, 48, 40, 56],
    tone: 0.42,
  },
  {
    sku: 'D-441',
    name: '标准紧固件',
    region: '西南',
    qty: '2,040',
    amount: '¥18.6k',
    spark: [34, 50, 42, 66, 58],
    tone: 0.28,
  },
  {
    sku: 'E-905',
    name: '传感模组',
    region: '华东',
    qty: '610',
    amount: '¥72.0k',
    spark: [48, 36, 52, 44, 60],
    tone: 0.72,
  },
  {
    sku: 'F-316',
    name: '液压接头',
    region: '华南',
    qty: '980',
    amount: '¥45.8k',
    spark: [30, 48, 36, 55, 49],
    tone: 0.55,
  },
  {
    sku: 'G-772',
    name: '控制主板',
    region: '华北',
    qty: '340',
    amount: '¥156k',
    spark: [52, 44, 68, 60, 74],
    tone: 0.94,
  },
  {
    sku: 'H-509',
    name: '线束总成',
    region: '西南',
    qty: '1,520',
    amount: '¥27.4k',
    spark: [26, 38, 34, 48, 42],
    tone: 0.36,
  },
];

const stageModules = [
  { id: 'pivot', label: '透视' },
  { id: 'range', label: '框选' },
  { id: 'export', label: '导出' },
  { id: 'format', label: '格式' },
  { id: 'master-detail', label: '主从' },
];

/** @type {import('./site-plugins-hero-circuit').CircuitProduct[]} */
const heroPlugins = [
  {
    id: 'pivot',
    label: '透视',
    color: '#35BD4B',
    phase: 0,
    slot: 'sheets',
  },
  {
    id: 'range',
    label: '框选',
    color: '#4B7DFF',
    phase: 0.34,
    slot: 'docs',
  },
  {
    id: 'export',
    label: '导出',
    color: '#FF6B4B',
    phase: 0.68,
    slot: 'slides',
  },
  {
    id: 'format',
    label: '格式',
    color: '#14B8A6',
    phase: 0.17,
    slot: 'pdf',
  },
  {
    id: 'master-detail',
    label: '主从',
    color: '#8B5CF6',
    phase: 0.51,
    slot: 'boards',
  },
];

const heroDecorateRef = ref(/** @type {HTMLElement | null} */ (null));

const heroStageRef = ref(/** @type {HTMLElement | null} */ (null));

const heroCircuitCanvasRef = ref(
  /** @type {HTMLCanvasElement | null} */ (null),
);

/** @type {import('vue').ShallowRef<import('./site-plugins-hero-circuit').CircuitLayout | null>} */
const heroCircuit = shallowRef(null);

/** @type {Map<string, HTMLElement | SVGGElement>} */
const heroChipEls = new Map();

/** @type {ReturnType<typeof mountHeroCircuit> | null} */
let heroCircuitApi = null;

/**
 * @param {string} id 芯片 id
 * @param {Element | null} el 芯片根节点
 */
function setHeroChipEl(id, el) {
  if (el instanceof HTMLElement || el instanceof SVGGElement) {
    heroChipEls.set(id, el);
  } else {
    heroChipEls.delete(id);
  }
}

/**
 * @param {string} id 芯片 id
 */
function onHeroChipEnter(id) {
  enterStageDemo(id);
  heroCircuitApi?.enterChip(id);
}

/**
 * @param {FocusEvent} event 舞台切换区焦点离开事件
 */
function onStageSwitchFocusOut(event) {
  const related = event.relatedTarget;

  if (
    related instanceof Element &&
    related.closest('.site-plugins-stage-switch')
  ) {
    return;
  }

  enterStageDemo(null);
}

/**
 * @param {string} id 芯片 id
 * @param {PointerEvent} event 指针离开事件
 */
function onHeroChipLeave(id, event) {
  const related = event.relatedTarget;

  if (
    related instanceof Element &&
    related.closest('.site-plugins-hero-plugin')
  ) {
    return;
  }

  heroCircuitApi?.leaveChip(id);
  enterStageDemo(null);
}

onMounted(() => {
  const root = heroDecorateRef.value;

  const canvas = heroCircuitCanvasRef.value;

  if (
    !(root instanceof HTMLElement) ||
    !(canvas instanceof HTMLCanvasElement)
  ) {
    return;
  }

  /**
   * @returns {import('./site-plugins-hero-circuit').CircuitHub | null} 装饰坐标系下的舞台包围盒
   */
  function readHeroHub() {
    const decorate = heroDecorateRef.value;

    const stage = heroStageRef.value;

    if (!(decorate instanceof HTMLElement) || !(stage instanceof HTMLElement)) {
      return null;
    }

    const rootRect = decorate.getBoundingClientRect();

    const stageRect = stage.getBoundingClientRect();

    return {
      left: stageRect.left - rootRect.left,
      top: stageRect.top - rootRect.top,
      right: stageRect.right - rootRect.left,
      bottom: stageRect.bottom - rootRect.top,
    };
  }

  heroCircuitApi = mountHeroCircuit({
    root,
    canvas,
    products: heroPlugins,
    hubEl: heroStageRef.value,
    getHub: readHeroHub,
    onLayout: (layout) => {
      heroCircuit.value = layout;
    },
    getChipEl: (id) => heroChipEls.get(id),
    getActiveId: () => stageDemo.value,
    onActive: (id) => {
      enterStageDemo(id);
    },
  });
});

onBeforeUnmount(() => {
  heroCircuitApi?.destroy();
  heroCircuitApi = null;
  heroChipEls.clear();
});

const stageDrillRows = [
  { sku: 'A-102', name: '阀体组件', region: '华东', amount: '¥42.0k' },
  { sku: 'A-102', name: '阀体组件', region: '华南', amount: '¥28.4k' },
  { sku: 'A-102', name: '阀体组件', region: '华北', amount: '¥18.6k' },
  { sku: 'A-102', name: '阀体组件', region: '西南', amount: '¥16.2k' },
  { sku: 'A-102', name: '阀体组件', region: '华东', amount: '¥15.8k' },
  { sku: 'A-102', name: '阀体组件', region: '华南', amount: '¥11.2k' },
];
</script>

<template>
  <div class="site-plugins">
    <header class="site-plugins-hero">
      <div
        ref="heroDecorateRef"
        class="site-plugins-hero-decorate"
        :data-demo="stageDemo || null"
        aria-hidden="true"
      >
        <svg
          v-if="heroCircuit"
          class="site-plugins-hero-circuit"
          :viewBox="`0 0 ${heroCircuit.width} ${heroCircuit.height}`"
          preserveAspectRatio="none"
          fill="none"
          aria-hidden="true"
        >
          <defs>
            <pattern
              id="site-plugins-hero-dots"
              width="24"
              height="24"
              patternUnits="userSpaceOnUse"
            >
              <circle
                cx="12"
                cy="12"
                r="0.85"
                class="site-plugins-hero-dot"
              />
            </pattern>
            <radialGradient
              id="site-plugins-hero-dot-mask-grad"
              cx="50%"
              cy="46%"
              fx="50%"
              fy="46%"
              r="52%"
            >
              <stop
                offset="0%"
                stop-color="white"
                stop-opacity="0.88"
              />
              <stop
                offset="38%"
                stop-color="white"
                stop-opacity="0.58"
              />
              <stop
                offset="68%"
                stop-color="white"
                stop-opacity="0.16"
              />
              <stop
                offset="100%"
                stop-color="white"
                stop-opacity="0"
              />
            </radialGradient>
            <mask id="site-plugins-hero-dot-mask">
              <rect
                :width="heroCircuit.width"
                :height="heroCircuit.height"
                fill="url(#site-plugins-hero-dot-mask-grad)"
              />
            </mask>
          </defs>

          <rect
            :width="heroCircuit.width"
            :height="heroCircuit.height"
            fill="url(#site-plugins-hero-dots)"
            mask="url(#site-plugins-hero-dot-mask)"
            class="site-plugins-hero-dots"
          />

          <g class="site-plugins-hero-circuit-stubs">
            <path
              v-for="(d, index) in heroCircuit.auxPaths"
              :key="`stub-${index}`"
              :d="d"
            />
          </g>

          <g class="site-plugins-hero-circuit-nodes">
            <g
              v-for="(via, index) in heroCircuit.vias"
              :key="`via-${index}`"
              :transform="`translate(${via.x} ${via.y})`"
            >
              <circle
                r="3.2"
                class="outer"
              />
              <circle
                r="1.2"
                class="inner"
              />
            </g>
          </g>

          <g class="site-plugins-hero-circuit-routes">
            <path
              v-for="channel in heroCircuit.channels"
              :key="`route-${channel.id}`"
              :d="channel.d"
              :data-mod="channel.id"
              :style="{ '--chip-color': channel.color }"
            />
          </g>
        </svg>

        <canvas
          ref="heroCircuitCanvasRef"
          class="site-plugins-hero-circuit-canvas"
        />

        <svg
          v-if="heroCircuit"
          class="site-plugins-hero-circuit-chips"
          :viewBox="`0 0 ${heroCircuit.width} ${heroCircuit.height}`"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient
              id="site-plugins-hero-chip-sheen"
              x1="0"
              y1="0"
              x2="0"
              y2="1"
            >
              <stop
                offset="0%"
                stop-color="var(--site-lift, #fff)"
              />
              <stop
                offset="100%"
                stop-color="color-mix(in srgb, var(--chip-line, #dfe0e5) 24%, var(--site-lift, #fff))"
              />
            </linearGradient>
          </defs>
          <g
            v-for="channel in heroCircuit.channels"
            :key="channel.id"
            :ref="(el) => setHeroChipEl(channel.id, el)"
            class="site-plugins-hero-plugin"
            :data-mod="channel.id"
            :data-on="stageDemo === channel.id ? '' : null"
            :transform="`translate(${channel.cx} ${channel.cy})`"
            :style="{ '--chip-color': channel.color }"
            @pointerenter="onHeroChipEnter(channel.id)"
            @pointerleave="onHeroChipLeave(channel.id, $event)"
          >
            <rect
              x="-32"
              y="-32"
              width="64"
              height="64"
              fill="transparent"
            />
            <path
              class="site-plugins-hero-plugin-brackets"
              :d="CHIP_BRACKET_D"
            />
            <path
              class="site-plugins-hero-plugin-pins"
              :d="CHIP_PIN_D"
            />
            <rect
              class="site-plugins-hero-plugin-chip"
              x="-22"
              y="-22"
              width="44"
              height="44"
              rx="10"
              fill="url(#site-plugins-hero-chip-sheen)"
            />
            <rect
              class="site-plugins-hero-plugin-well"
              x="-16.5"
              y="-16.5"
              width="33"
              height="33"
              rx="6.5"
            />
            <circle
              class="site-plugins-hero-plugin-led"
              cx="-11.5"
              cy="-11.5"
              r="1.5"
            />
            <foreignObject
              x="-10"
              y="-10"
              width="20"
              height="20"
            >
              <div class="site-plugins-hero-plugin-icon">
                <SiteFeatureIcon :name="channel.id" />
              </div>
            </foreignObject>
            <text
              class="site-plugins-hero-plugin-label"
              y="40"
              text-anchor="middle"
            >
              {{ channel.label }}
            </text>
          </g>
        </svg>
      </div>

      <div class="site-plugins-hero-inner">
        <div class="site-plugins-hero-copy">
          <p class="site-plugins-kicker">开源引擎 · 专业插件</p>
          <h1>按业务装配专业能力</h1>
          <p class="site-plugins-lead">
            核心表格 MIT
            开源。透视、框选、导出等以独立插件交付——先接引擎，再按场景选型。
          </p>
          <div class="site-plugins-hero-actions">
            <a
              class="site-cta"
              :href="siteHref('/docs/overview')"
            >
              接入核心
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
            </a>
            <a
              class="site-plugins-ghost"
              :href="siteHref('/demos/pivot')"
            >
              先看专业示例
            </a>
          </div>
        </div>

        <div
          ref="heroStageRef"
          class="site-plugins-stage"
          aria-hidden="true"
        >
          <div
            class="site-plugins-stage-frame"
            :data-demo="stageDemo || null"
          >
            <div class="site-plugins-stage-chrome">
              <div class="site-plugins-stage-brand">
                <span class="site-plugins-stage-mark" />
                <span>@clarity/xtable</span>
              </div>
              <div class="site-plugins-stage-tools">
                <span>筛选</span>
                <span>排序</span>
              </div>
              <span class="site-plugins-stage-license">MIT</span>
            </div>

            <div class="site-plugins-stage-board">
              <div class="site-plugins-stage-sheet">
                <div class="site-plugins-stage-cols">
                  <span data-col="expand" />
                  <span data-col="sku">编码</span>
                  <span data-col="name">名称</span>
                  <span data-col="qty">销量</span>
                  <span data-col="amount">金额</span>
                  <span data-col="spark">趋势</span>
                </div>
                <div
                  v-for="(row, index) in stageRows"
                  :key="row.sku"
                  class="site-plugins-stage-row"
                  :data-expand="index === 2 ? '' : null"
                  :data-export="index < 5 ? '' : null"
                  :style="{ '--row-i': index, '--tone': row.tone }"
                >
                  <div class="site-plugins-stage-row-main">
                    <span
                      class="site-plugins-stage-expand"
                      data-col="expand"
                      aria-hidden="true"
                    >
                      <i />
                    </span>
                    <span data-col="sku">{{ row.sku }}</span>
                    <span data-col="name">{{ row.name }}</span>
                    <span
                      class="site-plugins-stage-bar"
                      data-col="qty"
                    >
                      <i
                        class="site-plugins-stage-bar-fill"
                        :style="{ '--p': `${Math.round(row.tone * 100)}%` }"
                      />
                      <em class="site-plugins-stage-bar-text">{{ row.qty }}</em>
                    </span>
                    <span
                      class="site-plugins-stage-bar is-scale"
                      data-col="amount"
                    >
                      <i
                        class="site-plugins-stage-bar-fill"
                        :style="{ '--p': `${Math.round(row.tone * 100)}%` }"
                      />
                      <em class="site-plugins-stage-bar-text">{{
                        row.amount
                      }}</em>
                    </span>
                    <span
                      class="site-plugins-stage-spark"
                      data-col="spark"
                    >
                      <i
                        v-for="(bar, barIndex) in row.spark"
                        :key="barIndex"
                        :style="{ '--h': `${bar}%` }"
                      />
                    </span>
                  </div>
                  <div
                    v-if="index === 2"
                    class="site-plugins-stage-detail"
                  >
                    <div class="site-plugins-stage-detail-cols">
                      <span>订单号</span>
                      <span>客户</span>
                      <span>金额</span>
                      <span>日期</span>
                    </div>
                    <div class="site-plugins-stage-detail-row">
                      <span>ORD-018-1</span>
                      <span>客户 A</span>
                      <span>¥4,200</span>
                      <span>2024-01-01</span>
                    </div>
                    <div class="site-plugins-stage-detail-row">
                      <span>ORD-018-2</span>
                      <span>客户 B</span>
                      <span>¥9,800</span>
                      <span>2024-01-02</span>
                    </div>
                    <div class="site-plugins-stage-detail-row">
                      <span>ORD-018-3</span>
                      <span>客户 C</span>
                      <span>¥17,500</span>
                      <span>2024-01-03</span>
                    </div>
                  </div>
                </div>

                <span
                  class="site-plugins-stage-range-anchor"
                  aria-hidden="true"
                />
                <div
                  :key="`sel-${stageDemoTick}`"
                  class="site-plugins-stage-selection"
                  aria-hidden="true"
                >
                  <span class="site-plugins-stage-fill-handle" />
                </div>
              </div>

              <div
                :key="`range-status-${stageDemoTick}`"
                class="site-plugins-stage-range-status"
                data-status="range"
                aria-hidden="true"
              >
                <span class="site-plugins-stage-range-status-item">
                  <span class="site-plugins-stage-range-status-label"
                    >计数</span
                  >
                  <span class="site-plugins-stage-range-status-value">9</span>
                </span>
                <span class="site-plugins-stage-range-status-item">
                  <span class="site-plugins-stage-range-status-label"
                    >求和</span
                  >
                  <span class="site-plugins-stage-range-status-value"
                    >3,070</span
                  >
                </span>
                <span class="site-plugins-stage-range-status-item">
                  <span class="site-plugins-stage-range-status-label"
                    >平均</span
                  >
                  <span class="site-plugins-stage-range-status-value"
                    >1,023.3</span
                  >
                </span>
              </div>
              <div
                :key="`export-status-${stageDemoTick}`"
                class="site-plugins-stage-range-status"
                data-status="export"
                aria-hidden="true"
              >
                <span
                  class="site-plugins-stage-export-progress"
                  aria-hidden="true"
                >
                  <i />
                </span>
                <span class="site-plugins-stage-range-status-item">
                  <span class="site-plugins-stage-range-status-label"
                    >导出</span
                  >
                  <span class="site-plugins-stage-range-status-value"
                    >XLSX · 5 / 8 行</span
                  >
                </span>
              </div>

              <div
                class="site-plugins-stage-pivot-mask"
                aria-hidden="true"
              />
              <div
                class="site-plugins-stage-pivot-dialog"
                aria-hidden="true"
              >
                <header>
                  <div>
                    <strong>阀体组件 / 金额 · 构成明细</strong>
                    <p>6 条原始记录，不修改源数据。</p>
                  </div>
                  <span>关闭明细</span>
                </header>
                <div class="site-plugins-stage-pivot-sheet">
                  <div class="site-plugins-stage-pivot-cols">
                    <span>编码</span>
                    <span>名称</span>
                    <span>区域</span>
                    <span>金额</span>
                  </div>
                  <div
                    v-for="line in stageDrillRows"
                    :key="line.sku"
                    class="site-plugins-stage-pivot-row"
                  >
                    <span>{{ line.sku }}</span>
                    <span>{{ line.name }}</span>
                    <span>{{ line.region }}</span>
                    <span>{{ line.amount }}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div
            class="site-plugins-stage-switch"
            role="tablist"
            aria-label="专业插件示意"
            @mouseleave="enterStageDemo(null)"
            @focusout="onStageSwitchFocusOut"
          >
            <button
              v-for="(mod, index) in stageModules"
              :key="mod.id"
              type="button"
              class="site-plugins-stage-tab"
              role="tab"
              tabindex="0"
              :aria-selected="stageDemo === mod.id"
              :data-mod="mod.id"
              :data-on="stageDemo === mod.id ? '' : null"
              :style="{ '--slot-i': index }"
              @mouseenter="enterStageDemo(mod.id)"
              @focus="enterStageDemo(mod.id)"
            >
              <span class="site-plugins-stage-tab-mark">
                <SiteFeatureIcon :name="mod.id" />
              </span>
              <span class="site-plugins-stage-tab-label">{{ mod.label }}</span>
            </button>
          </div>
        </div>
      </div>
    </header>

    <div class="site-plugins-body">
      <section
        class="site-plugins-tiers"
        aria-labelledby="site-plugins-tiers-title"
      >
        <div class="site-plugins-section-head">
          <h2 id="site-plugins-tiers-title">包装分档</h2>
          <p>三档包装：开源起步，专业按插件装配，旗舰覆盖制造业场景。</p>
        </div>
        <div
          class="site-plugins-tier-board"
          role="list"
          @pointerleave="resetTierFocus"
          @focusout="onTierBoardFocusOut"
        >
          <article
            v-for="(tier, index) in tiers"
            :key="tier.id"
            class="site-plugins-tier"
            role="listitem"
            :data-tier="tier.id"
            :data-featured="tier.featured ? '' : null"
            :data-on="activeTierId === tier.id ? '' : null"
            @pointerenter="focusTier(tier.id)"
            @focusin="focusTier(tier.id)"
          >
            <div class="site-plugins-tier-topline">
              <span class="site-plugins-tier-step">{{
                String(index + 1).padStart(2, '0')
              }}</span>
              <span
                v-if="tier.featured"
                class="site-plugins-tier-rec"
                >推荐</span
              >
            </div>
            <div class="site-plugins-tier-head">
              <h3>{{ tier.title }}</h3>
              <p class="site-plugins-tier-meta">
                <span class="site-plugins-tier-license">{{
                  tier.license
                }}</span>
                <span>{{ tier.price }}</span>
              </p>
            </div>
            <p class="site-plugins-tier-text">{{ tier.text }}</p>
            <ul>
              <li
                v-for="item in tier.items"
                :key="item"
              >
                {{ item }}
              </li>
            </ul>
            <a
              class="site-plugins-tier-cta"
              :href="tier.cta.href"
            >
              {{ tier.cta.label }}
            </a>
          </article>
        </div>
      </section>

      <section
        class="site-plugins-compare"
        aria-labelledby="site-plugins-compare-title"
      >
        <div class="site-plugins-section-head">
          <h2 id="site-plugins-compare-title">能力对照</h2>
          <p>一眼看清引擎里有什么、专业与旗舰多了什么。</p>
        </div>
        <div
          class="site-plugins-compare-frame"
          :data-focus="activeTierId"
        >
          <table>
            <thead>
              <tr>
                <th scope="col">能力</th>
                <th
                  scope="col"
                  data-col="engine"
                >
                  引擎
                </th>
                <th
                  scope="col"
                  data-col="pro"
                >
                  专业
                </th>
                <th
                  scope="col"
                  data-col="flagship"
                >
                  旗舰
                </th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="row in compareRows"
                :key="row.label"
              >
                <th scope="row">{{ row.label }}</th>
                <td data-col="engine">{{ row.engine }}</td>
                <td data-col="pro">{{ row.pro }}</td>
                <td data-col="flagship">{{ row.flagship }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section
        class="site-plugins-catalog"
        aria-labelledby="site-plugins-catalog-title"
      >
        <div class="site-plugins-section-head site-plugins-catalog-head">
          <div>
            <h2 id="site-plugins-catalog-title">插件目录</h2>
            <p>
              {{ pluginCount }}
              个一等插件，按场景分组；每个可进示例与文档。
            </p>
          </div>
          <p class="site-plugins-catalog-count">
            <strong>{{ visiblePluginCount }}</strong>
            <span>SKU</span>
          </p>
        </div>

        <div
          class="site-plugins-catalog-filters"
          role="tablist"
          aria-label="插件分组"
        >
          <button
            v-for="filter in catalogFilters"
            :key="filter.id"
            type="button"
            class="site-plugins-catalog-filter"
            role="tab"
            :aria-selected="catalogFilter === filter.id"
            :data-on="catalogFilter === filter.id ? '' : null"
            @click="catalogFilter = filter.id"
          >
            {{ filter.label }}
          </button>
        </div>

        <div
          v-for="group in visibleGroups"
          :key="group.id"
          class="site-plugins-group"
        >
          <div class="site-plugins-group-head">
            <span class="site-plugins-group-index">{{ group.index }}</span>
            <div>
              <h3>{{ group.title }}</h3>
              <p>{{ group.text }}</p>
            </div>
          </div>
          <ul class="site-plugins-sku-list">
            <li
              v-for="plugin in group.plugins"
              :key="plugin.id"
            >
              <span
                class="site-plugins-sku-icon"
                aria-hidden="true"
              >
                <SiteFeatureIcon :name="pluginIcon(plugin.id)" />
              </span>
              <div class="site-plugins-copy">
                <div class="site-plugins-title-row">
                  <h4>{{ plugin.title }}</h4>
                  <span class="site-plugins-badge">{{ plugin.tier }}</span>
                </div>
                <p class="site-plugins-package">{{ plugin.package }}</p>
                <p class="site-plugins-text">{{ plugin.text }}</p>
              </div>
              <div class="site-plugins-actions">
                <a
                  class="site-plugins-action-primary"
                  :href="siteHref(`/demos/${plugin.demo}`)"
                >
                  示例
                </a>
                <a
                  class="site-plugins-action-secondary"
                  :href="siteHref(`/docs/${plugin.doc}`)"
                >
                  文档
                </a>
              </div>
            </li>
          </ul>
        </div>
      </section>
    </div>
  </div>
</template>
