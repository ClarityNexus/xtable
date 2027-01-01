<script setup>
import {
  defineAsyncComponent,
  h,
  ref,
  computed,
  watch,
  onMounted,
  onBeforeUnmount,
  nextTick,
} from 'vue';
import {
  Pivot,
  PivotRemote,
  MasterDetail,
  Export,
  Find,
  Format,
  Range,
  Sparkline,
} from '@clarity-site/optional-demos';
import { scenes } from '@clarity-site/optional-scenes';
import Data from './components/data.vue';
import Tree from './components/tree.vue';
import Group from './components/group.vue';
import Selection from './components/selection.vue';
import Virtual from './components/virtual.vue';
import Column from './components/column.vue';
import Style from './components/style.vue';
import Edit from './components/edit.vue';
import Sort from './components/sort.vue';
import Display from './components/display.vue';
import Slot from './components/slot.vue';
import SiteHome from './components/site-home.vue';
import SiteFoot from './components/site-foot.vue';
import SiteMarkIcon from './components/site-mark-icon.vue';
import SiteWordmark from './components/site-wordmark.vue';
import SiteSearch from './components/site-search.vue';
import { useSite } from './hooks/use-site';
import {
  navigateSite,
  onSiteLinkClick,
  readSiteRoute,
  siteHref,
} from './hooks/site-route';
import { integrations, useUiIntegration } from './hooks/use-ui-integration';

const SiteDocs = defineAsyncComponent(
  () => import('./components/site-docs.vue'),
);

/** 插件页分包加载时占满主滚动区，避免页脚先进入视口 */
const SitePluginsPending = {
  name: 'SitePluginsPending',
  render: () =>
    h('div', { class: 'site-plugins-pending', 'aria-hidden': 'true' }),
};

const SitePlugins = defineAsyncComponent({
  loader: () => import('./components/site-plugins.vue'),
  loadingComponent: SitePluginsPending,
  delay: 0,
});

const SiteSource = defineAsyncComponent(
  () => import('./components/site-source.vue'),
);

useSite();

const directories = [
  { label: '功能示例', value: 'features' },
  { label: '制造业场景', value: 'scenes' },
];

/**
 * 示例导航的标识、介绍、组件与分组配置
 * @type {object[]}
 */
const demos = [
  {
    id: 'data',
    label: '基础',
    text: '支持分页、行级增删改与数据源重置。',
    component: Data,
    group: 'core',
  },
  {
    id: 'columns',
    label: '列配置',
    text: '支持多级表头、固定列、列宽调整与单元格合并。',
    component: Column,
    group: 'core',
  },
  {
    id: 'style',
    label: '样式',
    text: '支持尺寸、边框、斑马纹，以及行与单元格样式。',
    component: Style,
    group: 'core',
  },
  {
    id: 'virtual',
    label: '虚拟滚动',
    text: '支持纵向、横向与无限滚动，可视区域外的行与列不进入 DOM。',
    component: Virtual,
    group: 'core',
  },
  {
    id: 'group',
    label: '分组',
    text: '按指定字段生成可展开的分组头，支持多级分组。',
    component: Group,
    group: 'core',
  },
  {
    id: 'tree',
    label: '树形',
    text: '面向多级结构，支持懒加载、展开收起与级联勾选。',
    component: Tree,
    group: 'core',
  },
  {
    id: 'selection',
    label: '选择与展开',
    text: '支持单选、多选与行点击选中，并可展开行内明细。',
    component: Selection,
    group: 'core',
  },
  {
    id: 'sort',
    label: '排序与筛选',
    text: '支持单列、多列及远程排序筛选，状态可由业务侧受控。',
    component: Sort,
    group: 'core',
  },
  {
    id: 'edit',
    label: '编辑与拖拽',
    text: '支持单元格编辑与校验，行与列均可通过拖拽调整顺序。',
    component: Edit,
    group: 'core',
  },
  {
    id: 'display',
    label: '合计与合并',
    text: '支持合计行，以及跨行、跨列合并。',
    component: Display,
    group: 'core',
  },
  {
    id: 'slots',
    label: '插槽',
    text: '表头、空状态、分页、加载与页脚均可自定义。',
    component: Slot,
    group: 'core',
  },
  {
    id: 'pivot',
    label: '透视分析',
    text: '按行列维度分析销售明细，支持多指标、聚合切换与合计。',
    component: Pivot,
    group: 'plugin',
  },
  {
    id: 'pivot-remote',
    label: '远程透视',
    text: '版本化远程查询、整组分页、完整结果导出与服务端下钻。',
    component: PivotRemote,
    group: 'plugin',
  },
  {
    id: 'master-detail',
    label: '主从表格',
    text: '展开行显示子表格，支持懒加载、缓存与独立的分页排序。',
    component: MasterDetail,
    group: 'plugin',
  },
  {
    id: 'export',
    label: '数据导出',
    text: 'CSV 与 XLSX 导入导出、打印，以及 Pivot 图表导出。',
    component: Export,
    group: 'plugin',
  },
  {
    id: 'find',
    label: '查找替换',
    text: '表内查找、步进导航与文本替换，支持选区限制。',
    component: Find,
    group: 'plugin',
  },
  {
    id: 'format',
    label: '条件格式',
    text: '色阶、数据条、图标集，以及 Pivot 指标格式设置。',
    component: Format,
    group: 'plugin',
  },
  {
    id: 'range',
    label: '区域框选',
    text: '复制粘贴、填充、选区统计与选区图表。',
    component: Range,
    group: 'plugin',
  },
  {
    id: 'sparkline',
    label: '迷你图',
    text: '单元格内渲染柱状、折线等迷你图，数据为数组。',
    component: Sparkline,
    group: 'plugin',
  },
  ...scenes,
].map((demo) => ({
  ...demo,
  source: `/src/${demo.group === 'scene' ? 'scenes' : 'components'}/${
    { columns: 'column', slots: 'slot' }[demo.id] || demo.id
  }.vue`,
}));

const { integration, setIntegration } = useUiIntegration();

/** GitHub 仓库地址与 star 数展示 */
const GH_REPO = 'ClarityNexus/xtable';

const GH_URL = `https://github.com/${GH_REPO}`;

const starLabel = ref('Star');

const searchShortcut =
  typeof navigator !== 'undefined' &&
  /Mac|iPhone|iPad|iPod/.test(navigator.userAgent)
    ? '⌘K'
    : 'Ctrl K';

const page = ref('home');

const docPage = ref('overview');

const docAnchor = ref('');

const currentDemo = ref(demos[0].id);

const lastDemo = ref({ features: demos[0].id, scenes: scenes[0].id });

const demoScroll = ref(null);

const demoFade = ref({ start: false, end: false });

const demoBar = ref({ x: 0, y: 0, w: 0 });

let barObserver;

const mainScroll = ref(null);

const shellScrolled = ref(false);

const searchOpen = ref(false);

/** 主滚动区滚动进度，驱动顶栏与英雄区过渡 */
let shellScrollRaf = 0;

/** 首页与专业插件页共用站级页脚；文档 / 示例工作台不挂 */
const showSiteFoot = computed(
  () => page.value === 'home' || page.value === 'plugins',
);

const current = computed(() =>
  demos.find((demo) => demo.id === currentDemo.value),
);

const directory = computed(() =>
  current.value.group === 'scene' ? 'scenes' : 'features',
);

const visibleDemos = computed(() =>
  demos.filter((demo) =>
    directory.value === 'scenes'
      ? demo.group === 'scene'
      : demo.group !== 'scene',
  ),
);

const demoView = computed(() => current.value.component);

/**
 * 使用千位分隔符展示完整 star 数量
 * @param {number} count star 数量
 * @returns {string} 展示文案
 */
function formatStars(count) {
  if (!Number.isFinite(count) || count < 0) return 'Star';

  return Math.round(count).toLocaleString('en-US');
}

/**
 * 拉取公开仓库 star 数；失败时保留 Star 文案
 */
async function loadStars() {
  try {
    const res = await fetch(`https://api.github.com/repos/${GH_REPO}`, {
      headers: { Accept: 'application/vnd.github+json' },
    });

    if (!res.ok) return;

    const data = await res.json();

    starLabel.value = formatStars(data.stargazers_count);
  } catch {
    /* 私有仓或网络失败时保持 Star */
  }
}

/**
 * 应用文档路由状态
 * @param {string} id 文档页标识
 * @param {string} anchor URL hash（未解码）
 */
function applyDocsRoute(id, anchor) {
  page.value = 'docs';
  docPage.value = id;

  try {
    docAnchor.value = decodeURIComponent(anchor);
  } catch {
    docAnchor.value = '';
  }
}

/**
 * 应用示例路由状态
 * @param {string} id 示例标识
 */
function applyDemoRoute(id) {
  page.value = 'examples';
  currentDemo.value = demos.some((item) => item.id === id) ? id : demos[0].id;
  lastDemo.value[directory.value] = currentDemo.value;
}

/** 同步可分享的文档、插件与示例地址，并支持浏览器前进、后退 */
function syncRoute() {
  const { path, anchor } = readSiteRoute();

  const segments = path.split('/').filter(Boolean);

  let [target, id] = segments;

  // 旧路径 /examples/*、/demo/* 归一到 /demos/*（同帧处理，不依赖尚未注册的 popstate）
  if (target === 'examples' || target === 'demo') {
    id = id || demos[0].id;
    navigateSite(`/demos/${id}`, { hash: anchor, replace: true });
    target = 'demos';
  }

  if (target === 'plugins') {
    page.value = 'plugins';

    return;
  }

  const docsId = target === 'docs' ? segments.slice(1).join('/') : id;

  if (
    !['docs', 'demos'].includes(target) ||
    !(target === 'docs' ? docsId : id)
  ) {
    page.value = 'home';

    return;
  }

  if (target === 'docs') applyDocsRoute(docsId, anchor);
  else applyDemoRoute(id);
}

/**
 * 更新当前展示的示例标识
 * @param {string} id 目标示例标识
 */
function selectDemo(id) {
  if (!demos.some((demo) => demo.id === id)) return;

  navigateSite(`/demos/${id}`);
}

/**
 * 测量示例 tab 下划线：相对滚动内容定位，随横向滚动一起移动，避免滚动时追 transform 抖动
 * @returns {{
 *   x: number,
 *   y: number,
 *   w: number
 * }} 下划线相对滚动内容的位置与宽度
 */
function measureDemoBar() {
  const scroll = demoScroll.value;

  const active = scroll?.querySelector('.is-active');

  if (!scroll || !active) return { x: 0, y: 0, w: 0 };

  const style = getComputedStyle(active);

  const padL = Number.parseFloat(style.paddingLeft) || 0;

  const padR = Number.parseFloat(style.paddingRight) || 0;

  return {
    x: active.offsetLeft + padL,
    y: active.offsetTop + active.offsetHeight - 2,
    w: Math.max(0, active.offsetWidth - padL - padR),
  };
}

/**
 * 根据示例导航滚动位置更新两端溢出渐隐标记
 */
function syncDemoFade() {
  const el = demoScroll.value;

  if (!el) {
    demoFade.value = { start: false, end: false };

    return;
  }

  demoFade.value = {
    start: el.scrollLeft > 4,
    end: el.scrollLeft + el.clientWidth < el.scrollWidth - 4,
  };
}

/**
 * 更新示例导航激活项的下划线位置
 */
function syncBars() {
  demoBar.value = measureDemoBar();
}

/**
 * 仅在 site-demo-nav 滚动层内将激活 tab 滚入可视区，避免 scrollIntoView 带动整页
 */
function scrollActiveDemo() {
  const scroller = demoScroll.value;

  const active = scroller?.querySelector('.is-active');

  if (!(scroller instanceof HTMLElement) || !(active instanceof HTMLElement)) {
    return;
  }

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const pad = 12;

  const left = active.offsetLeft;

  const right = left + active.offsetWidth;

  const viewLeft = scroller.scrollLeft;

  const viewRight = viewLeft + scroller.clientWidth;

  let next = viewLeft;

  if (left < viewLeft + pad) {
    next = Math.max(0, left - pad);
  } else if (right > viewRight - pad) {
    next = Math.min(
      scroller.scrollWidth - scroller.clientWidth,
      right - scroller.clientWidth + pad,
    );
  }

  if (Math.abs(next - viewLeft) < 1) return;

  scroller.scrollTo({
    left: next,
    behavior: reduce ? 'auto' : 'smooth',
  });
}

/**
 * 同步示例导航溢出渐隐与导航下划线
 */
function syncDemoChrome() {
  syncDemoFade();

  syncBars();
}

/**
 * 横向滚动时只更新渐隐，不重算下划线（下划线在滚动层内随内容移动）
 */
function onDemoScroll() {
  syncDemoFade();
}

/**
 * 仅在 site-demo-nav 上时，将垂直滚轮转为 tab 栏横向滚动
 * @param {WheelEvent} event 滚轮事件
 */
function onDemoNavWheel(event) {
  const el = demoScroll.value;

  if (!(el instanceof HTMLElement)) return;

  const max = el.scrollWidth - el.clientWidth;

  if (max <= 1) return;

  const delta =
    Math.abs(event.deltaY) >= Math.abs(event.deltaX)
      ? event.deltaY
      : event.deltaX;

  if (!delta) return;

  const next = Math.min(max, Math.max(0, el.scrollLeft + delta));

  event.preventDefault();

  if (Math.abs(next - el.scrollLeft) < 1) return;

  el.scrollLeft = next;
  onDemoScroll();
}

/**
 * 根据首尾键或左右方向键计算下一激活示例索引
 * @param {KeyboardEvent} event 已确认属于示例导航键的事件
 * @returns {number} 下一示例索引，方向键循环切换
 */
function nextDemoIndex(event) {
  const index = visibleDemos.value.findIndex(
    (demo) => demo.id === currentDemo.value,
  );

  if (event.key === 'Home') return 0;

  if (event.key === 'End') return visibleDemos.value.length - 1;

  if (event.key === 'ArrowRight')
    return (index + 1) % visibleDemos.value.length;

  return (index - 1 + visibleDemos.value.length) % visibleDemos.value.length;
}

/**
 * 处理示例导航键盘切换，更新后聚焦并滚动到激活项
 * @param {KeyboardEvent} event 示例导航键盘事件
 */
function onDemoKey(event) {
  const keys = ['ArrowRight', 'ArrowLeft', 'Home', 'End'];

  if (!keys.includes(event.key)) return;

  event.preventDefault();

  selectDemo(visibleDemos.value[nextDemoIndex(event)].id);
  nextTick(() => {
    demoScroll.value?.querySelector('.is-active')?.focus();
    scrollActiveDemo();
  });
}

/**
 * 打开示例页面，可同时指定要展示的示例
 * @param {string} [id] 目标示例标识
 */
function openExample(id) {
  selectDemo(id || currentDemo.value);
}

/** 返回首页并同步浏览器地址 */
function openHome() {
  navigateSite('/');
}

/** 聚焦主要内容，不修改页面路由 */
function focusMain() {
  mainScroll.value?.focus();
}

/**
 * 切换目录并恢复该目录上次访问的工作台
 * @param {string} id - 目录标识
 */
function selectDirectory(id) {
  selectDemo(lastDemo.value[id]);
}

/**
 * 同步全页滚动进度到 CSS 变量，并标记顶栏滚动态
 */
function syncShellScroll() {
  shellScrollRaf = 0;

  const el = mainScroll.value;

  if (!el) return;

  const top = el.scrollTop;

  const span = Math.max(220, Math.min(520, el.clientHeight * 0.55));

  const progress = Math.min(1, Math.max(0, top / span));

  shellScrolled.value = top > 12;
  el.style.setProperty('--site-scroll', String(progress));
  document.documentElement.style.setProperty('--site-scroll', String(progress));
}

/**
 * 合并主滚动区 scroll 事件到下一帧
 */
function onShellScroll() {
  if (shellScrollRaf) return;

  shellScrollRaf = requestAnimationFrame(syncShellScroll);
}

/**
 * 页切换 leave 完成后再归零滚动，避免离场动画中途跳顶造成抖动
 */
function onPageFadeAfterLeave() {
  if (mainScroll.value) mainScroll.value.scrollTop = 0;

  nextTick(syncShellScroll);
}

syncRoute();

watch(integration, setIntegration);

watch(demoScroll, (el) => {
  if (el) barObserver?.observe(el);

  nextTick(syncDemoChrome);
});

watch([page, currentDemo], () => {
  nextTick(() => {
    scrollActiveDemo();
    syncDemoChrome();
    syncShellScroll();
  });
});

watch(docPage, () => {
  if (page.value === 'docs' && mainScroll.value) mainScroll.value.scrollTop = 0;
});

/**
 * 打开全局文档搜索
 * @param {KeyboardEvent} event 键盘事件
 */
function onSearchHotkey(event) {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    searchOpen.value = true;

    return;
  }

  if (event.key === 'Escape' && searchOpen.value) searchOpen.value = false;
}

onMounted(() => {
  window.addEventListener('popstate', syncRoute);
  window.addEventListener('keydown', onSearchHotkey);
  barObserver = new ResizeObserver(() => syncDemoChrome());

  window.addEventListener('resize', syncDemoChrome);
  document.fonts?.ready.then(syncDemoChrome);
  syncBars();
  nextTick(syncShellScroll);
  loadStars();
});

onBeforeUnmount(() => {
  window.removeEventListener('popstate', syncRoute);
  window.removeEventListener('keydown', onSearchHotkey);
  barObserver?.disconnect();
  window.removeEventListener('resize', syncDemoChrome);

  if (shellScrollRaf) cancelAnimationFrame(shellScrollRaf);
});
</script>

<template>
  <div
    class="site-shell"
    :class="{
      'is-scrolled': shellScrolled || page !== 'home',
      'is-examples': page !== 'home',
      'is-docs': page === 'docs',
      'is-plugins': page === 'plugins',
    }"
    @click="onSiteLinkClick"
  >
    <a
      class="site-skip"
      href="#main"
      @click.prevent="focusMain"
    >
      跳到主要内容
    </a>
    <header class="site-header">
      <div class="site-header-inner">
        <button
          type="button"
          class="site-brand"
          aria-label="XTable"
          @click="openHome"
        >
          <span
            class="site-brand-mark"
            aria-hidden="true"
          >
            <SiteMarkIcon />
          </span>
          <SiteWordmark animated />
        </button>
        <div class="site-header-end">
          <nav
            class="site-top-nav"
            aria-label="网站导航"
          >
            <a
              :href="siteHref('/docs/overview')"
              :aria-current="page === 'docs' ? 'page' : undefined"
            >
              文档
            </a>
            <a
              :href="siteHref('/plugins')"
              :aria-current="page === 'plugins' ? 'page' : undefined"
            >
              插件
            </a>
            <a
              :href="siteHref(`/demos/${currentDemo}`)"
              :aria-current="page === 'examples' ? 'page' : undefined"
            >
              示例
            </a>
          </nav>
          <a
            class="site-gh"
            :href="GH_URL"
            target="_blank"
            rel="noopener noreferrer"
            :aria-label="`GitHub，${starLabel}`"
          >
            <span
              class="site-gh-icon"
              aria-hidden="true"
            >
              <svg
                class="site-gh-mark"
                viewBox="0 0 16 16"
                aria-hidden="true"
              >
                <path
                  fill="currentColor"
                  d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8"
                />
              </svg>
              <svg
                class="site-gh-star"
                viewBox="0 0 800 800"
                fill="currentColor"
                aria-hidden="true"
              >
                <path
                  d="M305.105 180.279C347.327 104.538 368.437 66.6667 400 66.6667C431.563 66.6667 452.673 104.537 494.893 180.279L505.817 199.874C517.817 221.398 523.813 232.16 533.17 239.26C542.523 246.361 554.17 248.997 577.47 254.268L598.683 259.068C680.67 277.619 721.667 286.894 731.42 318.258C741.173 349.62 713.227 382.303 657.33 447.663L642.87 464.573C626.987 483.147 619.043 492.433 615.47 503.923C611.9 515.413 613.1 527.803 615.5 552.587L617.687 575.147C626.137 662.353 630.363 705.957 604.83 725.34C579.293 744.723 540.91 727.05 464.143 691.707L444.283 682.56C422.47 672.517 411.563 667.493 400 667.493C388.437 667.493 377.53 672.517 355.717 682.56L335.857 691.707C259.089 727.05 220.706 744.723 195.172 725.34C169.637 705.957 173.863 662.353 182.313 575.147L184.499 552.587C186.901 527.803 188.102 515.413 184.529 503.923C180.956 492.433 173.014 483.147 157.131 464.573L142.67 447.663C86.7749 382.303 58.8272 349.62 68.5806 318.258C78.3339 286.894 119.329 277.619 201.318 259.068L222.53 254.268C245.828 248.997 257.478 246.361 266.831 239.26C276.185 232.16 282.184 221.398 294.182 199.874L305.105 180.279Z"
                />
              </svg>
              <i
                class="site-gh-spark is-s1"
                aria-hidden="true"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="currentColor"
                >
                  <path
                    d="M12 0l2.5 9.5L24 12l-9.5 2.5L12 24l-2.5-9.5L0 12l9.5-2.5L12 0z"
                  />
                </svg>
              </i>
              <i
                class="site-gh-spark is-s2"
                aria-hidden="true"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="currentColor"
                >
                  <path
                    d="M12 0l2.5 9.5L24 12l-9.5 2.5L12 24l-2.5-9.5L0 12l9.5-2.5L12 0z"
                  />
                </svg>
              </i>
            </span>
            <span class="site-gh-label">GitHub</span>
            <span
              class="site-gh-rule"
              aria-hidden="true"
            ></span>
            <span class="site-gh-count">{{ starLabel }}</span>
          </a>
          <div class="site-header-tools">
            <button
              type="button"
              class="site-search-open"
              aria-label="搜索文档与 API"
              @click="searchOpen = true"
            >
              <svg
                class="site-search-open-icon"
                viewBox="0 0 16 16"
                aria-hidden="true"
              >
                <circle
                  cx="7"
                  cy="7"
                  r="4.2"
                />
                <path d="M10.2 10.2 13.4 13.4" />
              </svg>
              <span class="site-search-open-label">搜索文档</span>
              <kbd class="site-search-open-key">{{ searchShortcut }}</kbd>
            </button>
          </div>
        </div>
      </div>
    </header>

    <main
      id="main"
      ref="mainScroll"
      tabindex="-1"
      class="site-main"
      @scroll.passive="onShellScroll"
    >
      <Transition
        name="site-fade"
        mode="out-in"
        @after-leave="onPageFadeAfterLeave"
      >
        <template v-if="page === 'home'">
          <SiteHome
            key="home"
            @open-example="openExample"
          />
        </template>
        <template v-else-if="page === 'docs'">
          <SiteDocs
            key="docs"
            :page-id="docPage"
            :anchor="docAnchor"
            @open-example="openExample"
          />
        </template>
        <template v-else-if="page === 'plugins'">
          <SitePlugins key="plugins" />
        </template>
        <template v-else>
          <div
            key="examples"
            class="site-demo"
          >
            <div class="site-demo-bar">
              <div class="site-demo-toolbar">
                <div
                  class="site-directory"
                  role="radiogroup"
                  aria-label="示例目录"
                  :style="{
                    '--site-directory-cols': directories.length,
                    '--site-directory-i': directory === 'scenes' ? 1 : 0,
                  }"
                >
                  <span
                    class="site-directory-slider"
                    aria-hidden="true"
                  />
                  <label
                    v-for="item in directories"
                    :key="item.value"
                    class="site-directory-item"
                  >
                    <input
                      type="radio"
                      name="site-directory"
                      :value="item.value"
                      :checked="directory === item.value"
                      @change="selectDirectory(item.value)"
                    />
                    <span>{{ item.label }}</span>
                  </label>
                </div>
                <label
                  for="site-integration-control"
                  class="site-integration-label"
                >
                  组件库
                </label>
                <ui-select-v2
                  id="site-integration-control"
                  v-model="integration"
                  class="site-integration"
                  :options="integrations"
                />
              </div>
              <nav
                class="site-demo-nav"
                :aria-label="directory === 'scenes' ? '制造业场景' : '功能示例'"
                @wheel="onDemoNavWheel"
              >
                <div
                  ref="demoScroll"
                  class="site-demo-scroll"
                  role="tablist"
                  @scroll="onDemoScroll"
                  @keydown="onDemoKey"
                >
                  <button
                    v-for="demo in visibleDemos"
                    :id="`site-demo-tab-${demo.id}`"
                    :key="demo.id"
                    type="button"
                    role="tab"
                    :aria-selected="currentDemo === demo.id"
                    aria-controls="site-demo-panel"
                    :tabindex="currentDemo === demo.id ? 0 : -1"
                    :class="{ 'is-active': currentDemo === demo.id }"
                    @click="selectDemo(demo.id)"
                  >
                    {{ demo.label }}
                  </button>
                  <span
                    v-show="demoBar.w"
                    class="site-bar site-bar--demo"
                    :style="{
                      width: `${demoBar.w}px`,
                      transform: `translate(${demoBar.x}px, ${demoBar.y}px)`,
                    }"
                  />
                </div>
                <template v-if="demoFade.start">
                  <span
                    class="site-demo-fade is-start"
                    aria-hidden="true"
                  />
                </template>
                <template v-if="demoFade.end">
                  <span
                    class="site-demo-fade is-end"
                    aria-hidden="true"
                  />
                </template>
              </nav>
              <div class="site-demo-meta">
                <p class="site-demo-desc">
                  {{ current.text }}
                </p>
                <SiteSource
                  :key="currentDemo"
                  :source-path="current.source"
                />
              </div>
            </div>
            <div
              id="site-demo-panel"
              class="site-demo-stage"
              role="tabpanel"
              :aria-labelledby="`site-demo-tab-${currentDemo}`"
            >
              <div class="site-demo-frame">
                <KeepAlive>
                  <component
                    :is="demoView"
                    :key="currentDemo"
                    class="site-demo-view"
                  />
                </KeepAlive>
              </div>
            </div>
          </div>
        </template>
      </Transition>
      <SiteFoot v-if="showSiteFoot" />
    </main>
    <SiteSearch
      :open="searchOpen"
      @close="searchOpen = false"
    />
  </div>
</template>

<style scoped>
.site-shell {
  /* layout only; full-page wash lives in site.css */
  position: relative;
  height: 100%;
  overflow: hidden;
}
</style>
