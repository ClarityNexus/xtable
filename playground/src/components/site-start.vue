<script setup>
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  watch,
} from 'vue';

/** 入门步骤：滚动进度切换，右侧展示对应代码 */
const blocks = [
  {
    id: 'install',
    title: '安装',
    label: 'pnpm',
    desc: '用包管理器安装组件与样式依赖，一条命令即可接入。',
    code: 'pnpm add @clarity/xtable',
  },
  {
    id: 'register',
    title: '注册',
    label: 'main.js',
    desc: '在应用入口引入样式，并注册 ClarityXTable 插件。',
    code: `import { createApp } from 'vue';
import ClarityXTable from '@clarity/xtable';
import '@clarity/xtable/es/index.css';

const app = createApp(App);

app.use(ClarityXTable);`,
  },
  {
    id: 'minimal',
    title: '基础用法',
    label: 'App.vue',
    desc: '传入列配置与数据源，设置高度即可渲染表格。',
    code: `<clarity-xtable
  row-key="id"
  :columns="columns"
  :data="data"
  height="480"
/>`,
  },
];

/** 滚动贴靠行程系数（相对 vh）；压低末段留白，约原先一半 */
const startHold = 0.65;

const rootEl = ref(null);

const activeId = ref(blocks[0].id);

const active = computed(
  () => blocks.find((item) => item.id === activeId.value) || blocks[0],
);

const activeIndex = computed(() =>
  Math.max(
    0,
    blocks.findIndex((item) => item.id === activeId.value),
  ),
);

const copied = ref(false);

const isLive = ref(false);

let copiedTimer = 0;

let syncingFromClick = false;

let clickUnlockTimer = 0;

let scrollRaf = 0;

/** 缓存贴靠行程，避免滚动中反复 getBoundingClientRect */
let cachedStart = 0;

let cachedRange = 1;

let trackValid = false;

/** 当前激活说明高度，供后续步骤 translate 让位 */
let descShift = 72;

/**
 * 主滚动容器（站点壳层 #main）
 * @returns {HTMLElement | null} 主滚动元素，缺失时为 null
 */
function getScrollRoot() {
  const main = document.getElementById('main');

  return main instanceof HTMLElement ? main : null;
}

/**
 * 是否启用滚动贴靠切换（桌面 + 非减弱动效）
 * @returns {boolean} 宽屏且未开启减少动效时为 true
 */
function canLive() {
  if (typeof window === 'undefined') return false;

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return false;
  }

  return window.matchMedia('(min-width: 901px)').matches;
}

/**
 * 重测并缓存贴靠起点与行程
 */
function remeasureTrack() {
  const main = getScrollRoot();

  const root = rootEl.value;

  if (!main || !root) {
    trackValid = false;

    return;
  }

  const mainBox = main.getBoundingClientRect();

  const rootBox = root.getBoundingClientRect();

  cachedStart = main.scrollTop + (rootBox.top - mainBox.top);

  cachedRange = Math.max(1, root.offsetHeight - main.clientHeight);

  trackValid = true;
}

/**
 * 按滚动进度得到步骤序号
 * @param {number} progress 0–1
 * @returns {number} 步骤索引
 */
function indexFromProgress(progress) {
  const total = blocks.length;

  const last = total - 1;

  /* 贴齐末段或像素舍入导致的 0.999… 都落到最后一步 */
  if (progress >= 1 - 1e-6) return last;

  /* 微量 epsilon，避免 index/n 边界因浮点略低被 floor 回退到上一步 */
  return Math.min(last, Math.floor(progress * total + 1e-9));
}

/**
 * 按激活序号给后续步骤写入 --start-y，不触发文档流重排
 * @param {number} index 激活步骤
 */
function applyStepShift(index) {
  const root = rootEl.value;

  if (!root || !isLive.value) return;

  const items = root.querySelectorAll('.site-start-step');

  items.forEach((node, i) => {
    if (!(node instanceof HTMLElement)) return;

    node.style.setProperty('--start-y', i > index ? `${descShift}px` : '0px');
  });
}

/**
 * 测量当前激活说明高度，更新让位与底部预留
 */
function measureDescShift() {
  const root = rootEl.value;

  if (!root || !isLive.value) return;

  const on = root.querySelector('.site-start-step[data-on] .site-start-desc');

  const steps = root.querySelector('.site-start-steps');

  if (on instanceof HTMLElement) {
    const h = Math.ceil(on.getBoundingClientRect().height);

    if (h > 0) descShift = h;
  }

  if (steps instanceof HTMLElement) {
    steps.style.setProperty('--start-reserve', `${descShift + 16}px`);
  }

  applyStepShift(activeIndex.value);
}

/**
 * 按主滚动进度同步当前步骤（仅改 activeId，不做布局读写）
 */
function syncFromScroll() {
  if (!isLive.value || syncingFromClick || !trackValid) return;

  const main = getScrollRoot();

  if (!main) return;

  const progress = Math.min(
    1,
    Math.max(0, (main.scrollTop - cachedStart) / cachedRange),
  );

  const nextId = blocks[indexFromProgress(progress)].id;

  if (nextId !== activeId.value) {
    activeId.value = nextId;
  }
}

/**
 * 合并滚动到下一帧，避免一帧内多次测进度
 */
function onMainScroll() {
  if (scrollRaf) return;

  scrollRaf = requestAnimationFrame(() => {
    scrollRaf = 0;
    syncFromScroll();
  });
}

/**
 * 滚动到指定步骤对应的贴靠进度
 * @param {number} index 步骤序号
 * @param {'auto'|'smooth'} [behavior] 滚动行为，默认 smooth
 */
function scrollToStep(index, behavior = 'smooth') {
  const main = getScrollRoot();

  if (!main) return;

  if (!trackValid) remeasureTrack();

  const total = blocks.length;

  const last = total - 1;

  /* 滚到分段中点，避免停在边界被 syncFromScroll 判回上一步 */
  const top =
    index >= last
      ? cachedStart + cachedRange
      : cachedStart + ((index + 0.5) / total) * cachedRange;

  syncingFromClick = true;

  window.clearTimeout(clickUnlockTimer);

  activeId.value = blocks[index].id;

  main.scrollTo({ top, behavior });

  /* 解锁后不立刻 syncFromScroll：smooth 未到位时进度仍偏前，会把步骤打回上一项 */
  clickUnlockTimer = window.setTimeout(
    () => {
      syncingFromClick = false;
      remeasureTrack();
    },
    behavior === 'smooth' ? 560 : 0,
  );
}

/**
 * 切换当前接入步骤；贴靠模式下滚动到对应进度
 * @param {string} id 步骤标识
 */
function selectStep(id) {
  const index = blocks.findIndex((item) => item.id === id);

  if (index < 0) return;

  activeId.value = id;

  if (isLive.value) {
    scrollToStep(index);
  }
}

/**
 * 复制当前步骤示例代码
 */
function copyCode() {
  const { code } = active.value;

  const area = document.createElement('textarea');

  area.value = code;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.left = '-9999px';
  document.body.append(area);
  area.select();
  document.execCommand('copy');
  area.remove();

  copied.value = true;

  window.clearTimeout(copiedTimer);

  copiedTimer = window.setTimeout(() => {
    copied.value = false;
  }, 1600);
}

/**
 * 刷新是否进入滚动贴靠模式，并重测行程
 */
function refreshLive() {
  const next = canLive();

  isLive.value = next;

  nextTick(() => {
    remeasureTrack();

    if (next) {
      syncFromScroll();
      measureDescShift();
    }
  });
}

watch(activeId, () => {
  nextTick(() => {
    measureDescShift();
  });
});

onMounted(() => {
  refreshLive();

  const main = getScrollRoot();

  main?.addEventListener('scroll', onMainScroll, { passive: true });

  window.addEventListener('resize', refreshLive);

  requestAnimationFrame(() => {
    remeasureTrack();
    syncFromScroll();
    measureDescShift();
  });
});

onBeforeUnmount(() => {
  const main = getScrollRoot();

  main?.removeEventListener('scroll', onMainScroll);

  window.removeEventListener('resize', refreshLive);

  window.clearTimeout(copiedTimer);

  window.clearTimeout(clickUnlockTimer);

  if (scrollRaf) cancelAnimationFrame(scrollRaf);
});
</script>

<template>
  <div
    ref="rootEl"
    class="site-start"
    :class="{ 'is-live': isLive }"
    :style="{ '--start-hold': startHold }"
  >
    <div class="site-start-pin">
      <div class="site-start-grid site-scroll-rise">
        <div class="site-start-side">
          <header class="site-start-head">
            <h2 id="site-guide-title">开始使用</h2>
          </header>

          <ol
            class="site-start-steps"
            role="list"
          >
            <li
              v-for="block in blocks"
              :id="block.id"
              :key="block.id"
              class="site-start-step"
              :data-on="activeId === block.id ? '' : undefined"
            >
              <span
                class="site-start-rail"
                aria-hidden="true"
              >
                <i />
              </span>
              <button
                type="button"
                :aria-current="activeId === block.id ? 'step' : undefined"
                @click="selectStep(block.id)"
              >
                <span class="site-start-title">{{ block.title }}</span>
              </button>
              <span class="site-start-desc">{{ block.desc }}</span>
            </li>
          </ol>
        </div>

        <div class="site-start-frame">
          <div class="site-start-screen site-code-block">
            <header class="site-start-screen-head">
              <span class="site-code-label">{{ active.label }}</span>
              <button
                class="site-code-copy"
                type="button"
                :class="{ 'is-copied': copied }"
                :aria-label="copied ? '已复制' : '复制'"
                :title="copied ? '已复制' : '复制代码'"
                @click="copyCode"
              >
                <template v-if="copied">
                  <svg
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path d="m5 12 4 4L19 6" />
                  </svg>
                </template>
                <template v-else>
                  <svg
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <rect
                      x="8"
                      y="8"
                      width="12"
                      height="12"
                      rx="2"
                    />
                    <path d="M16 8V4H4v12h4" />
                  </svg>
                </template>
              </button>
            </header>
            <span
              class="site-code-feedback"
              role="status"
            >
              {{ copied ? '已复制' : '' }}
            </span>
            <div class="site-start-panels">
              <pre
                v-for="block in blocks"
                :key="block.id"
                class="site-start-panel site-code-pre"
                :class="{ 'is-on': activeId === block.id }"
                :aria-hidden="activeId !== block.id"
                :tabindex="activeId === block.id ? 0 : -1"
                aria-label="代码示例"
                v-text="block.code"
              />
            </div>
          </div>
          <div
            class="site-start-chip"
            aria-hidden="true"
          >
            <span
              class="site-start-chip-roll"
              :style="{
                transform: `translate3d(0, ${-activeIndex * 24}px, 0)`,
              }"
            >
              <b
                v-for="(block, index) in blocks"
                :key="block.id"
              >
                0{{ index + 1 }} · {{ block.title }}
              </b>
            </span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
