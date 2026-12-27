<script setup>
import {
  ref,
  shallowRef,
  computed,
  watch,
  onMounted,
  onBeforeUnmount,
  nextTick,
} from 'vue';
import { Drawer, Skeleton, SkeletonInput } from 'antdv-next';
import SiteCopyButton from './site-copy-button.vue';
import SiteSourceTree from './site-source-tree.vue';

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

const filesToggle = ref(null);

const filesNav = ref(null);

const filesSearch = ref(null);

const query = ref('');

const files = ref([]);

const selected = ref('');

const loading = ref(false);

const error = ref('');

const editor = ref(null);

const filesOpen = ref(false);

const filesNarrow = ref(
  typeof window !== 'undefined' &&
    window.matchMedia('(width <= 700px)').matches,
);

const SiteCodeEditor = shallowRef(null);

let disposed = false;

const current = computed(() =>
  files.value.find((file) => file.path === selected.value),
);

const currentName = computed(() =>
  (current.value?.path ?? props.sourcePath).split('/').pop(),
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
    const [{ default: CodeEditor }] = await Promise.all([
      import('./site-code-editor.vue'),
      (async () => {
        await visit(props.sourcePath);
        if (props.sourcePath.startsWith('/src/components/')) {
          await visit('/src/hooks/use-site.js');
        }
      })(),
    ]);

    if (!disposed) {
      SiteCodeEditor.value = CodeEditor;
      files.value = result;
      selected.value = props.sourcePath;
    }
  } catch {
    if (!disposed) error.value = '源码加载失败，请重试';
  } finally {
    if (!disposed) loading.value = false;
  }
}

/** 把当前文件滚进目录可视区域 */
function revealSelectedSourceFile() {
  const nav = filesNav.value;

  const button = nav?.querySelector('button[aria-current="page"]');

  if (!nav || !button) return;

  const navRect = nav.getBoundingClientRect();

  const buttonRect = button.getBoundingClientRect();

  if (buttonRect.top < navRect.top) {
    nav.scrollTop -= navRect.top - buttonRect.top + 4;
  } else if (buttonRect.bottom > navRect.bottom) {
    nav.scrollTop += buttonRect.bottom - navRect.bottom + 4;
  }
}

/**
 * 关闭窄屏源码目录
 * @param {boolean} [restoreFocus] 是否把焦点交回目录按钮
 */
function closeFiles(restoreFocus = true) {
  if (!filesOpen.value) return;

  filesOpen.value = false;

  if (restoreFocus) filesToggle.value?.focus();
}

/** 打开窄屏源码目录并露出当前文件 */
function openFiles() {
  filesOpen.value = true;

  nextTick(() => {
    revealSelectedSourceFile();
  });
}

/** 打开源码抽屉并按需加载文件 */
async function openSource() {
  expanded.value = true;
  filesOpen.value = false;
  await loadSource();
  await nextTick();
  revealSelectedSourceFile();
}

/** 同步窄屏目录状态，回到宽屏时收起抽屉 */
function syncFilesNarrow() {
  filesNarrow.value = window.matchMedia('(width <= 700px)').matches;

  if (!filesNarrow.value && filesOpen.value) closeFiles(false);
}

/** 窄屏源码目录按钮在打开和关闭之间切换 */
function toggleFiles() {
  if (filesOpen.value) closeFiles();
  else openFiles();
}

/**
 * 源码目录抽屉打开时，Esc 先清搜索再关目录
 * @param {KeyboardEvent} event 键盘事件
 */
function onFilesEscape(event) {
  if (event.key !== 'Escape' || !filesOpen.value) return;

  const search = filesSearch.value;

  // 捕获阶段先于输入框清空，第一次 Esc 只去掉过滤词
  if (event.target === search && (query.value || search.value)) {
    query.value = '';

    event.preventDefault();

    event.stopPropagation();

    return;
  }

  event.preventDefault();

  event.stopPropagation();

  closeFiles();
}

/**
 * 切换文件时重置代码滚动位置和复制反馈
 * @param {string} path 选中的源文件路径
 */
function selectFile(path) {
  selected.value = path;

  if (filesNarrow.value) closeFiles(false);
}

watch(expanded, (open) => {
  if (!open) filesOpen.value = false;
});

onMounted(() => {
  syncFilesNarrow();
  window.addEventListener('resize', syncFilesNarrow);
  window.addEventListener('keydown', onFilesEscape, true);
});

onBeforeUnmount(() => {
  disposed = true;
  window.removeEventListener('resize', syncFilesNarrow);
  window.removeEventListener('keydown', onFilesEscape, true);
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
              实际演示文件及共享依赖，需配合 Site 环境运行
            </p>
          </div>
        </div>
      </template>
      <template v-if="expanded">
        <template v-if="error">
          <div class="site-source-error">
            <p role="alert">{{ error }}</p>
            <button
              class="site-source-toggle"
              type="button"
              @click="loadSource"
            >
              重试
            </button>
          </div>
        </template>
        <template v-else-if="loading || current">
          <div class="site-source-workspace">
            <button
              ref="filesToggle"
              type="button"
              class="site-source-files-toggle"
              aria-label="源码文件"
              aria-controls="site-source-files"
              :aria-expanded="filesOpen"
              @click="toggleFiles"
            >
              <svg
                class="site-source-files-toggle-icon"
                viewBox="0 0 16 16"
                aria-hidden="true"
              >
                <path d="M2.5 4.5h11M2.5 8h11M2.5 11.5h11" />
              </svg>
              <span>源码文件</span>
              <span class="site-source-files-current">{{ currentName }}</span>
            </button>
            <div class="site-source-main">
              <div
                v-if="filesOpen"
                class="site-source-files-mask"
                @click="closeFiles()"
              />
              <aside
                id="site-source-files"
                class="site-source-files"
                :class="{ 'is-open': filesOpen }"
                :aria-hidden="filesNarrow && !filesOpen ? 'true' : undefined"
                :inert="filesNarrow && !filesOpen"
              >
                <template v-if="loading">
                  <div
                    class="site-source-files-placeholder"
                    aria-hidden="true"
                  >
                    <SkeletonInput
                      block
                      :classes="{ content: 'site-source-search-skeleton' }"
                    />
                    <Skeleton
                      class="site-source-skeleton"
                      :title="false"
                      :paragraph="{ rows: 2, width: ['64%', '46%'] }"
                      :classes="{ paragraph: 'site-source-skeleton-lines' }"
                    />
                  </div>
                </template>
                <template v-else>
                  <input
                    ref="filesSearch"
                    v-model="query"
                    type="search"
                    aria-label="搜索源码文件"
                    placeholder="搜索文件…"
                  />
                  <nav
                    ref="filesNav"
                    aria-label="源码文件"
                  >
                    <SiteSourceTree
                      :files="visibleFiles"
                      :selected="selected"
                      @select="selectFile"
                    />
                    <template v-if="!visibleFiles.length">
                      <p>没有匹配文件</p>
                    </template>
                  </nav>
                </template>
              </aside>
              <div class="site-code-block">
                <div class="site-source-code-head">
                  <span
                    class="site-source-filename"
                    :title="current?.path ?? sourcePath"
                  >
                    {{ currentName }}
                  </span>
                  <template v-if="loading">
                    <span
                      class="site-source-loading-label"
                      role="status"
                    >
                      正在加载源码…
                    </span>
                  </template>
                  <template v-if="current">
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
                  </template>
                </div>
                <template v-if="loading">
                  <Skeleton
                    class="site-source-code-placeholder site-source-skeleton"
                    aria-hidden="true"
                    :title="false"
                    :paragraph="{
                      rows: 7,
                      width: ['38%', '54%', '28%', '46%', '34%', '58%', '24%'],
                    }"
                    :classes="{ paragraph: 'site-source-skeleton-lines' }"
                  />
                </template>
                <template v-else>
                  <component
                    :is="SiteCodeEditor"
                    :key="current.path"
                    ref="editor"
                    :source="current.content"
                    :path="current.path"
                  />
                </template>
              </div>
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
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}

.site-source-files-toggle,
.site-source-files-mask {
  display: none;
}

.site-source-main {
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

.site-source-loading-label {
  flex-shrink: 0;
  padding-right: 8px;
  font-size: 12px;
  color: var(--site-on-deep-muted);
}

.site-source-files-placeholder {
  display: flex;
  flex-direction: column;
  gap: 12px;

  --site-source-skeleton-fill: var(--site-line);
  --site-source-skeleton-height: 10px;
}

.site-source-code-placeholder {
  flex: 1;
  padding: 18px 24px;
  overflow: hidden;
  background: var(--site-ink-deep);

  --site-source-skeleton-fill: color-mix(
    in srgb,
    var(--site-on-deep) 15%,
    transparent
  );
  --site-source-skeleton-height: 11px;
}

.site-source-drawer
  .site-source-files-placeholder
  .site-source-search-skeleton {
  height: 40px;
  background: transparent;
  border: 1px solid var(--site-line);
  border-radius: var(--site-radius-sm);
}

.site-source-drawer .site-source-skeleton .site-source-skeleton-lines {
  margin: 0;
}

.site-source-drawer
  .site-source-files-placeholder
  .site-source-skeleton
  .site-source-skeleton-lines {
  padding-inline-start: 8px;
}

.site-source-drawer
  .site-source-workspace
  .site-source-skeleton
  .site-source-skeleton-lines
  > li {
  height: var(--site-source-skeleton-height);
  background: var(--site-source-skeleton-fill);
  border-radius: var(--site-radius-sm);
}

.site-source-drawer
  .site-source-workspace
  .site-source-skeleton
  .site-source-skeleton-lines
  > li
  + li {
  margin-block-start: 12px;
}

.site-source-error {
  display: grid;
  flex: 1;
  gap: 8px;
  place-content: center;
  justify-items: center;
  padding: 20px;
  text-align: center;
}

.site-source-error p {
  margin: 0;
  color: var(--site-muted);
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
.site-source-files-toggle:focus-visible,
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

  .site-source-files-toggle {
    display: flex;
    flex-shrink: 0;
    gap: 8px;
    align-items: center;
    width: 100%;
    min-height: 48px;
    padding: 0 16px;
    font: inherit;
    font-size: 14px;
    font-weight: 600;
    color: var(--site-ink);
    text-align: left;
    cursor: pointer;
    background: var(--site-paper);
    border: 0;
    border-bottom: 1px solid var(--site-line);
  }

  .site-source-files-toggle-icon {
    display: block;
    flex: none;
    width: 16px;
    height: 16px;
    fill: none;
    stroke: currentcolor;
    stroke-linecap: round;
    stroke-width: 1.5;
  }

  .site-source-files-toggle > span:not(.site-source-files-current) {
    line-height: 16px;
  }

  .site-source-files-current {
    min-width: 0;
    margin-left: auto;
    overflow: hidden;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 13px;
    font-weight: 500;
    color: var(--site-muted);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .site-source-main {
    position: relative;
    display: block;
  }

  .site-source-files-mask {
    position: absolute;
    inset: 0;
    z-index: 1;
    display: block;
    background: color-mix(in srgb, var(--site-ink) 28%, transparent);
  }

  .site-source-files {
    position: absolute;
    top: 0;
    bottom: 0;
    left: 0;
    z-index: 2;
    width: 320px;
    max-width: calc(100vw - 48px);
    visibility: hidden;
    background: var(--site-paper);
    border-right: 1px solid var(--site-line);
    transition:
      transform 200ms var(--m-ease),
      visibility 200ms var(--m-ease);
    transform: translateX(-104%);
  }

  .site-source-files.is-open {
    visibility: visible;
    transform: none;
  }

  .site-source-main .site-code-block {
    height: 100%;
  }
}
</style>
