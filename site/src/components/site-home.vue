<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import { ClarityXTable } from '@claritynexus/xtable';
import { CORE_INSTALL_CMD } from '../docs/snippets';
import { siteHref } from '../hooks/site-route';
import SiteStart from './site-start.vue';
import SiteFeatureIcon from './site-feature-icon';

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

const stageTableHeight = ref(Math.round((1000 * 694) / 1200));

const columns = [
  { type: 'index', label: '#', width: 48, align: 'center', resizable: false },
  {
    prop: 'name',
    label: '产品',
    sortable: true,
    minWidth: 112,
    resizable: false,
  },
  { prop: 'category', label: '品类', minWidth: 80, resizable: false },
  { prop: 'region', label: '区域', minWidth: 80, resizable: false },
  { prop: 'status', label: '状态', minWidth: 72, resizable: false },
  {
    prop: 'stock',
    label: '库存',
    minWidth: 72,
    sortable: true,
    align: 'right',
    resizable: false,
  },
  {
    prop: 'sales',
    label: '销量',
    minWidth: 76,
    sortable: true,
    align: 'right',
    resizable: false,
  },
];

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

const installCmd = CORE_INSTALL_CMD;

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

const arrowDirs = ['up', 'rise', 'right', 'fall', 'down'];

const arrowDir = Object.fromEntries(
  features.map((item, index) => [item.id, arrowDirs[index % arrowDirs.length]]),
);

const featureGroups = [
  { id: 'data', title: '数据', items: coreFeatures.slice(0, 3) },
  { id: 'structure', title: '结构', items: coreFeatures.slice(3, 6) },
  { id: 'interaction', title: '交互', items: coreFeatures.slice(6, 9) },
  { id: 'present', title: '呈现', items: coreFeatures.slice(9) },
  {
    id: 'plugin',
    title: '插件',
    href: '/plugins',
    items: pluginFeatures,
  },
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

let scrollRiseObserver = null;

let featuresEnterReady = Promise.resolve();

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

  const nodes = [
    ...document.querySelectorAll('.site-home-scroll .site-scroll-rise'),
  ];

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

/**
 * 滚动主滚动容器到「开始使用」区顶部
 * @param {MouseEvent} event 快速接入链接点击事件
 */
function scrollToStart(event) {
  const main = document.getElementById('main');

  const start = document.getElementById('start');

  if (!(main instanceof HTMLElement) || !(start instanceof HTMLElement)) return;

  event.preventDefault();

  const mainTop = main.getBoundingClientRect().top;

  const startTop = start.getBoundingClientRect().top;

  const margin =
    Number.parseFloat(getComputedStyle(start).scrollMarginTop) || 0;

  const reduceMotion = window.matchMedia(
    '(prefers-reduced-motion: reduce)',
  ).matches;

  main.scrollTo({
    top: main.scrollTop + (startTop - mainTop) - margin,
    behavior: reduceMotion ? 'auto' : 'smooth',
  });
}

onMounted(() => {
  tableRef.value?.sort('sales', 'descending');
  settleWindow();

  if (tableHost.value) watchStageWindow(tableHost.value);

  nextTick(() => {
    watchScrollRise();
  });
});

onBeforeUnmount(() => {
  scrollRiseObserver?.disconnect();
  window.clearTimeout(featuresEnterTimer);
});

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
    <section
      class="site-hero"
      aria-labelledby="site-hero-title"
      data-hero="true"
    >
      <div
        class="site-hero-cells"
        aria-hidden="true"
      >
        <span
          class="site-hero-cell"
          data-cell="a"
        />
        <span
          class="site-hero-cell"
          data-cell="b"
        />
        <span
          class="site-hero-cell"
          data-cell="c"
        />
      </div>
      <div class="site-hero-inner">
        <div class="site-hero-copy site-hero-copy--center">
          <div class="site-hero-badge">
            <span class="site-hero-badge-copy">
              <b>@claritynexus/xtable</b>
              <span> · </span>
              <a
                href="#start"
                @click="scrollToStart"
              >
                快速接入
              </a>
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
          </div>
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
                <span :style="{ '--w': word.w, '--l': word.l }">
                  {{ word.char }}
                </span>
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
            <div class="site-preview-frame">
              <div class="site-stage">
                <div
                  ref="tableHost"
                  class="site-stage-table"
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
              <a
                v-if="group.href"
                class="site-cap-title-link"
                :href="siteHref(group.href)"
              >
                {{ group.title }}
              </a>
              <template v-else>{{ group.title }}</template>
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
                  class="site-feature-host"
                  :aria-label="item.title"
                  @click="emit('open-example', item.id)"
                >
                  <span class="site-feature-index">{{ item.index }}</span>
                  <span class="site-feature-mark">
                    <SiteFeatureIcon :name="item.id" />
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
    </div>
  </div>
</template>
