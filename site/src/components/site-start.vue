<script setup>
import { computed, onBeforeUnmount, ref } from 'vue';
import { siteHref } from '../hooks/site-route';

const stackblitzHref = siteHref('/stackblitz/');

/** 入门步骤：点击切换，右侧展示对应代码 */
const blocks = [
  {
    id: 'install',
    title: '安装',
    label: 'pnpm',
    desc: '用包管理器安装组件与样式依赖，一条命令即可接入。',
    code: 'pnpm add @claritynexus/xtable',
  },
  {
    id: 'register',
    title: '注册',
    label: 'main.js',
    desc: '在应用入口引入样式，并注册 ClarityXTable 插件。',
    code: `import { createApp } from 'vue';
import ClarityXTable from '@claritynexus/xtable';
import '@claritynexus/xtable/es/index.css';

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

const activeId = ref(blocks[0].id);

const active = computed(
  () => blocks.find((item) => item.id === activeId.value) || blocks[0],
);

const copied = ref(false);

let copiedTimer = 0;

/**
 * @param {string} id 步骤 id
 */
function selectStep(id) {
  activeId.value = id;
}

/**
 * 将当前步骤示例代码写入剪贴板并短暂显示已复制状态
 */
async function copyCode() {
  const { code } = active.value;

  try {
    await navigator.clipboard.writeText(code);
  } catch {
    return;
  }

  copied.value = true;
  window.clearTimeout(copiedTimer);
  copiedTimer = window.setTimeout(() => {
    copied.value = false;
  }, 1600);
}

onBeforeUnmount(() => {
  window.clearTimeout(copiedTimer);
});
</script>

<template>
  <div class="site-start">
    <div class="site-start-grid site-scroll-rise">
      <div class="site-start-side">
        <header class="site-start-head">
          <h2 id="site-guide-title">开始使用</h2>
          <p>
            核心表格 + 可选插件。几分钟即可上手。也可在
            <a
              :href="stackblitzHref"
              target="_blank"
              rel="noreferrer"
            >
              StackBlitz
            </a>
            直接试 MIT 包。
          </p>
        </header>

        <ol
          class="site-start-steps"
          role="list"
        >
          <li
            v-for="(block, index) in blocks"
            :id="block.id"
            :key="block.id"
            class="site-start-step"
            :data-on="activeId === block.id ? '' : undefined"
          >
            <button
              type="button"
              :aria-label="block.title"
              :aria-current="activeId === block.id ? 'step' : undefined"
              @click="selectStep(block.id)"
            >
              <span
                class="site-start-index"
                aria-hidden="true"
              >
                {{ String(index + 1).padStart(2, '0') }}
              </span>
              <span class="site-start-copy">
                <span class="site-start-title">{{ block.title }}</span>
                <span class="site-start-desc">{{ block.desc }}</span>
              </span>
            </button>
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
      </div>
    </div>
  </div>
</template>
