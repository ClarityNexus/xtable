<script setup>
import { defineAsyncComponent, ref, computed, onBeforeUnmount } from 'vue';
import { Drawer } from 'antdv-next';
import SiteCopyButton from './site-copy-button.vue';
import SiteSourceTree from './site-source-tree.vue';

const SiteCodeEditor = defineAsyncComponent(
  () => import('./site-code-editor.vue'),
);

const sources = import.meta.glob(
  [
    '/src/components/**',
    '/src/hooks/**',
    '/src/scenes/**',
    '/src/constants/**',
    '/src/utils/**',
    '/src/workers/**',
    '!/src/components/site-*.vue',
  ],
  { query: '?raw', import: 'default' },
);

const props = defineProps({
  sourcePath: { type: String, required: true },
});

const expanded = ref(false);

const toggle = ref(null);

const query = ref('');

const files = ref([]);

const selected = ref('');

const loading = ref(false);

const error = ref('');

const editor = ref(null);

let disposed = false;

const current = computed(() =>
  files.value.find((file) => file.path === selected.value),
);

const visibleFiles = computed(() =>
  files.value.filter((file) =>
    file.path
      .toLocaleLowerCase()
      .includes(query.value.trim().toLocaleLowerCase()),
  ),
);

/** 按需读取示例和可解析的本地依赖，保留原始源码 */
async function loadSource() {
  if (files.value.length || loading.value) return;

  loading.value = true;
  error.value = '';
  const visited = new Set();

  const result = [];

  /**
   * 读取文件及其本地依赖，避免重复加载循环引用
   * @param {string} path 源文件路径
   */
  async function visit(path) {
    if (visited.has(path)) return;

    visited.add(path);
    const content = await sources[path]();

    result.push({ path, content });
    // 同时覆盖静态导入、动态导入和 new URL 的本地资源
    const references = [
      ...content.matchAll(/['"]((?:\.{1,2}\/|@\/)[^'"\n]+)['"]/g),
    ];

    for (const [, reference] of references) {
      const resolved = new URL(
        reference.split('?')[0].replace(/^@\//, '/src/'),
        `https://source.invalid${path}`,
      ).pathname;

      const dependency = [
        resolved,
        `${resolved}.js`,
        `${resolved}.vue`,
        `${resolved}/index.js`,
      ].find((candidate) => sources[candidate]);

      if (dependency) await visit(dependency);
    }
  }

  try {
    await visit(props.sourcePath);
    if (props.sourcePath.startsWith('/src/components/')) {
      await visit('/src/hooks/use-playground.js');
    }

    if (!disposed) {
      files.value = result;
      selected.value = props.sourcePath;
    }
  } catch {
    if (!disposed) error.value = '源码加载失败，请重试';
  } finally {
    if (!disposed) loading.value = false;
  }
}

/** 打开源码抽屉并按需加载文件 */
async function openSource() {
  expanded.value = true;
  await loadSource();
}

/**
 * 切换文件时重置代码滚动位置和复制反馈
 * @param {string} path 选中的源文件路径
 */
function selectFile(path) {
  selected.value = path;
}

onBeforeUnmount(() => {
  disposed = true;
});
</script>

<template>
  <div class="site-source">
    <button
      ref="toggle"
      class="site-source-toggle"
      type="button"
      :aria-expanded="expanded"
      aria-haspopup="dialog"
      @click="openSource"
    >
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <path d="m8 6-6 6 6 6m8-12 6 6-6 6m-3-15-2 18" />
      </svg>
      查看源码
    </button>
    <Drawer
      v-model:open="expanded"
      root-class="site-source-drawer"
      placement="right"
      :closable="{ placement: 'end' }"
      :styles="{ wrapper: { width: 'var(--site-source-drawer-width)' } }"
      destroy-on-hidden
      :focusable="{ focusTriggerAfterClose: false }"
      :after-open-change="(open) => !open && toggle?.focus()"
    >
      <template #title>
        <div class="site-source-head">
          <div>
            <h2 id="site-source-title">示例源码</h2>
            <p id="site-source-note">
              实际演示文件及共享依赖，需配合 Playground 环境运行
            </p>
          </div>
        </div>
      </template>
      <template v-if="expanded">
        <template v-if="loading">
          <p role="status">正在加载源码…</p>
        </template>
        <template v-else-if="error">
          <p role="alert">{{ error }}</p>
          <button
            type="button"
            @click="loadSource"
          >
            重试
          </button>
        </template>
        <template v-else-if="current">
          <div class="site-source-workspace">
            <aside class="site-source-files">
              <input
                v-model="query"
                type="search"
                aria-label="搜索源码文件"
                placeholder="搜索文件…"
              />
              <nav aria-label="源码文件">
                <SiteSourceTree
                  :files="visibleFiles"
                  :selected="selected"
                  @select="selectFile"
                />
                <template v-if="!visibleFiles.length">
                  <p>没有匹配文件</p>
                </template>
              </nav>
            </aside>
            <div class="site-code-block">
              <div class="site-source-code-head">
                <span
                  class="site-source-filename"
                  :title="current.path"
                >
                  {{ current.path.split('/').pop() }}
                </span>
                <button
                  class="site-source-find"
                  type="button"
                  title="Ctrl/Cmd+F"
                  :disabled="!editor"
                  @click="editor.find()"
                >
                  查找
                </button>
                <SiteCopyButton
                  :text="current.content"
                  label="复制源码"
                />
              </div>
              <SiteCodeEditor
                :key="current.path"
                ref="editor"
                :source="current.content"
                :path="current.path"
              />
            </div>
          </div>
        </template>
      </template>
    </Drawer>
  </div>
</template>

<style>
.site-source {
  display: flex;
  flex-shrink: 0;
  margin-left: auto;
}

.site-source-toggle {
  display: inline-flex;
  gap: 8px;
  align-items: center;
  min-height: 28px;
  padding: 0 8px;
  font: inherit;
  font-size: 13px;
  line-height: 20px;
  color: var(--site-accent);
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: var(--site-radius-sm);
}

.site-source-toggle:hover {
  background: var(--site-surface-hover);
}

.site-source-drawer {
  --site-source-drawer-width: min(1180px, calc(100vw - 64px));
}

.site-source-drawer .ant-drawer-section {
  color: var(--site-ink);
  background: var(--site-paper);
  box-shadow: 0 24px 80px rgb(5 9 16 / 24%);
}

.site-source-drawer .ant-drawer-header {
  gap: 16px;
  padding: 16px 20px;
  margin: 0;
  border-bottom: 1px solid var(--site-line);
  box-shadow: none;
}

.site-source-drawer .ant-drawer-body {
  display: flex;
  flex-direction: column;
  min-height: 0;
  padding: 0;
  overflow: hidden;
}

.site-source-head {
  display: flex;
  gap: 16px;
  align-items: center;
  justify-content: space-between;
}

.site-source-head h2 {
  margin: 0 0 4px;
  font-size: 16px;
  font-weight: 600;
}

.site-source-head p {
  margin: 0;
  font-size: 13px;
  font-weight: 400;
  color: var(--site-muted);
}

.site-source-toggle svg {
  width: 16px;
  height: 16px;
  fill: none;
  stroke: currentcolor;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-width: 1.5;
}

.site-source-workspace {
  display: grid;
  flex: 1;
  grid-template-columns: clamp(240px, 26%, 320px) minmax(0, 1fr);
  min-height: 0;
}

.site-source-files {
  display: flex;
  flex-direction: column;
  min-height: 0;
  padding: 12px;
  font-size: 13px;
  border-right: 1px solid var(--site-line);
}

.site-source-files input {
  width: 100%;
  min-width: 0;
  min-height: 40px;
  padding: 0 8px;
  font: inherit;
  color: var(--site-ink);
  background: var(--site-paper);
  border: 1px solid var(--site-line);
  border-radius: var(--site-radius-sm);
}

.site-source-files nav {
  --site-source-scroll-thumb: color-mix(
    in srgb,
    var(--site-ink) 28%,
    transparent
  );

  margin-top: 8px;
  overflow: auto;
}

.site-source-files nav,
.site-source-workspace .cm-scroller {
  scrollbar-width: thin;
  scrollbar-color: var(--site-source-scroll-thumb) transparent;
}

.site-source-workspace .cm-scroller {
  --site-source-scroll-thumb: rgb(219 226 238 / 36%);
}

@media (forced-colors: active) {
  .site-source-files nav,
  .site-source-workspace .cm-scroller {
    scrollbar-width: auto;
    scrollbar-color: auto;
  }
}

.site-source-workspace .site-code-block {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  border: 0;
  border-radius: 0;
  box-shadow: none;
}

.site-source-code-head {
  display: flex;
  flex-shrink: 0;
  gap: 8px;
  align-items: center;
  min-height: 44px;
  padding: 4px 8px 4px 20px;
  background: rgb(33 37 43);
  border-bottom: 1px solid rgb(255 255 255 / 10%);
}

.site-source-filename {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12px;
  color: var(--site-on-deep-muted);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.site-source-find {
  min-height: 32px;
  padding: 0 8px;
  font: inherit;
  font-size: 12px;
  color: var(--site-on-deep-muted);
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: var(--site-radius-sm);
}

.site-source-find:hover {
  color: var(--site-on-deep);
}

.site-source-toggle:focus-visible,
.site-source-drawer .ant-drawer-close:focus-visible,
.site-source-find:focus-visible,
.site-source-files input:focus-visible {
  outline: 2px solid var(--site-accent);
  outline-offset: -2px;
}

@media (width <= 700px) {
  .site-source-toggle {
    min-height: 36px;
  }

  .site-source-drawer {
    --site-source-drawer-width: 100vw;
  }

  .site-source-workspace {
    grid-template-rows: 152px minmax(0, 1fr);
    grid-template-columns: minmax(0, 1fr);
  }

  .site-source-files {
    border-right: 0;
    border-bottom: 1px solid var(--site-line);
  }
}
</style>
