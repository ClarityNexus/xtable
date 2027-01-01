<script setup>
import {
  ref,
  computed,
  createApp,
  h,
  watch,
  onMounted,
  onBeforeUnmount,
  nextTick,
  inject,
} from 'vue';
import MarkdownIt from 'markdown-it';
import { UI_ADAPTER_KEY } from '@claritynexus/shared';
import { createI18n } from 'vue-i18n';
import { registerTablePlugins } from '@claritynexus/xtable';
import sharedZhCN from '@claritynexus/shared/locales/zh-cn';
import sharedEnUS from '@claritynexus/shared/locales/en-us';
import tableZhCN from '@claritynexus/xtable/locales/zh-cn';
import tableEnUS from '@claritynexus/xtable/locales/en-us';
import {
  pluginLocaleMessages,
  tablePlugins,
} from '@clarity-site/optional-plugins';
import { docPages, resolveDocLink } from '../docs';
import { assignDocIds } from '../docs/anchors';
import { collectDemoBlocks, createDemoFenceRule } from '../docs/demo-blocks';
import { splitDocHref } from '../docs/search';
import { navigateSite, parseSiteHref, siteHref } from '../hooks/site-route';
import DocsDemoRunner from './docs-demo-runner.vue';

const props = defineProps({
  pageId: { type: String, default: 'overview' },
  anchor: { type: String, default: '' },
});

const emit = defineEmits(['open-example']);

const article = ref(null);

const catalogFilter = ref(null);

const catalogSidebar = ref(null);

const catalogToggle = ref(null);

const catalogQuery = ref('');

const catalogOpen = ref(false);

const catalogNarrow = ref(
  typeof window !== 'undefined' &&
    window.matchMedia('(width <= 700px)').matches,
);

const copyStatus = ref('');

const mountedDemos = new Map();

const inheritedUiAdapter = inject(UI_ADAPTER_KEY, null);

const docsI18n = createI18n({
  legacy: false,
  locale: 'zh-cn',
  fallbackLocale: 'zh-cn',
  messages: {},
});

for (const message of [
  sharedZhCN,
  tableZhCN,
  ...pluginLocaleMessages['zh-cn'],
]) {
  docsI18n.global.mergeLocaleMessage('zh-cn', message);
}

for (const message of [
  sharedEnUS,
  tableEnUS,
  ...pluginLocaleMessages['en-us'],
]) {
  docsI18n.global.mergeLocaleMessage('en-us', message);
}

const collapsedGroups = ref(new Set());

const current = computed(
  () => docPages.find((item) => item.id === props.pageId) || docPages[0],
);

const catalogMode = computed(() =>
  current.value.section === 'api' ? 'api' : 'guide',
);

const catalogPages = computed(() =>
  docPages.filter((item) => item.section === catalogMode.value),
);

const pager = computed(() => {
  const pages = catalogPages.value;

  const index = pages.findIndex((item) => item.id === current.value.id);

  return {
    prev: index > 0 ? pages[index - 1] : null,
    next: index >= 0 && index < pages.length - 1 ? pages[index + 1] : null,
  };
});

const catalogGroups = computed(() => {
  return [...new Set(catalogPages.value.map((item) => item.group))].map(
    (title) => {
      const groupPages = catalogPages.value.filter(
        (item) => item.group === title,
      );

      // 专业插件组首项接到包装页：选型在 /plugins，API 文档仍在本组
      if (title === '专业插件') {
        return {
          title,
          pages: [
            {
              id: 'plugins-catalog',
              title: '包装分档与目录',
              href: '/plugins',
            },
            ...groupPages,
          ],
        };
      }

      return { title, pages: groupPages };
    },
  );
});

const groups = computed(() => {
  const search = catalogQuery.value.trim().toLocaleLowerCase();

  if (!search) return catalogGroups.value;

  return catalogGroups.value
    .map((group) => ({
      title: group.title,
      pages: group.pages.filter(
        (item) =>
          item.title.toLocaleLowerCase().includes(search) ||
          group.title.toLocaleLowerCase().includes(search),
      ),
    }))
    .filter((group) => group.pages.length);
});

/**
 * 判断侧栏分组是否展开。搜索时强制展开匹配组。
 * @param {string} title 分组标题
 * @returns {boolean} 是否展开
 */
function isGroupOpen(title) {
  if (catalogQuery.value.trim()) return true;

  return !collapsedGroups.value.has(title);
}

/**
 * 切换侧栏分组展开状态
 * @param {string} title 分组标题
 */
function toggleGroup(title) {
  const next = new Set(collapsedGroups.value);

  if (next.has(title)) next.delete(title);
  else next.add(title);

  collapsedGroups.value = next;
}

/**
 * 判断按键是否发生在可输入区域
 * @param {EventTarget | null} target 事件目标
 * @returns {boolean} 是否应把按键留给当前输入
 */
function isTypingTarget(target) {
  if (!(target instanceof HTMLElement)) return false;

  return Boolean(
    target.closest('input, textarea, select, [contenteditable="true"]'),
  );
}

/** 打开当前目录过滤结果中的第一项 */
function openCatalogResult() {
  const result = groups.value[0]?.pages[0];

  if (!result) return;

  const href = result.href || `/docs/${result.id}`;

  const { path, hash } = splitDocHref(href);

  navigateSite(path, { hash });
}

/**
 * 把当前目录项滚进侧栏可视区，避免窄屏列表被裁切后看不到当前章节
 */
function revealCurrentCatalogItem() {
  const side = catalogSidebar.value;

  const link = side?.querySelector('a[aria-current="page"]');

  if (!side || !link) return;

  const topbar = side.querySelector('.docs-side-top');

  const sideRect = side.getBoundingClientRect();

  const linkRect = link.getBoundingClientRect();

  const visibleTop = topbar
    ? topbar.getBoundingClientRect().bottom
    : sideRect.top;

  if (linkRect.top < visibleTop) {
    side.scrollTop -= visibleTop - linkRect.top + 4;
  } else if (linkRect.bottom > sideRect.bottom) {
    side.scrollTop += linkRect.bottom - sideRect.bottom + 4;
  }
}

/**
 * 关闭窄屏文档目录
 * @param {boolean} [restoreFocus] 是否把焦点交回目录按钮
 */
function closeCatalog(restoreFocus = true) {
  if (!catalogOpen.value) return;

  catalogOpen.value = false;

  if (restoreFocus) catalogToggle.value?.focus();
}

/**
 * 打开窄屏文档目录
 * @param {{ focusSearch?: boolean }} [options] 是否把焦点放到目录搜索
 */
function openCatalog(options = {}) {
  catalogOpen.value = true;

  nextTick(() => {
    revealCurrentCatalogItem();

    if (options.focusSearch) catalogFilter.value?.focus();
  });
}

/**
 * 文档页按 / 聚焦侧栏目录搜索
 * @param {KeyboardEvent} event 键盘事件
 */
function onCatalogHotkey(event) {
  if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey)
    return;

  if (event.isComposing || isTypingTarget(event.target)) return;

  if (window.document.querySelector('.site-search-layer')) return;

  event.preventDefault();

  if (catalogNarrow.value && !catalogOpen.value) {
    openCatalog({ focusSearch: true });

    return;
  }

  catalogFilter.value?.focus();
}

/**
 * 窄屏目录抽屉打开时锁住正文滚动
 * @param {boolean} locked 是否锁定
 */
function setCatalogScrollLock(locked) {
  const main = window.document.querySelector('.site-main');

  if (main) main.style.overflow = locked ? 'hidden' : '';
}

/** 同步窄屏目录状态，回到宽屏时收起抽屉 */
function syncCatalogNarrow() {
  catalogNarrow.value = window.matchMedia('(width <= 700px)').matches;

  if (!catalogNarrow.value && catalogOpen.value) closeCatalog(false);
}

/** 窄屏目录按钮在打开和关闭之间切换 */
function toggleCatalog() {
  if (catalogOpen.value) closeCatalog();
  else openCatalog();
}

/**
 * 点选目录链接后收起窄屏抽屉
 * @param {MouseEvent} event 目录点击事件
 */
function onCatalogNavigate(event) {
  if (event.target.closest('a')) closeCatalog(false);
}

/**
 * 目录抽屉打开时，Esc 关闭抽屉
 * @param {KeyboardEvent} event 键盘事件
 */
function onCatalogEscape(event) {
  if (event.key !== 'Escape' || !catalogOpen.value) return;

  const filter = catalogFilter.value;

  // 捕获阶段先于输入框清空，第一次 Esc 只去掉过滤词
  if (event.target === filter && (catalogQuery.value || filter.value)) {
    catalogQuery.value = '';

    return;
  }

  closeCatalog();
}

/**
 * 侧栏条目目标地址
 * @param {{ id: string, href?: string }} item 侧栏条目
 * @returns {string} 站内可导航 href
 */
function docsNavHref(item) {
  const href = item.href || `/docs/${item.id}`;

  const { path, hash } = splitDocHref(href);

  return siteHref(path, hash);
}

/**
 * 将站内解析结果写回 Markdown 链接节点
 * @param {object} child Markdown link_open 节点
 * @param {string} href 原始或解析后的链接
 */
function applyParsedSiteHref(child, href) {
  const parsed = parseSiteHref(href);

  if (parsed) child.attrSet('href', siteHref(parsed.path, parsed.hash));
}

/**
 * 处理页内锚点、邮件地址和站内绝对路径
 * @param {object} child Markdown link_open 节点
 * @param {string} href 原始链接
 * @returns {boolean} 已处理时为 true
 */
function applyLocalDocHref(child, href) {
  if (href.startsWith('#/')) {
    applyParsedSiteHref(child, href);

    return true;
  }

  if (href.startsWith('#')) {
    child.attrSet('href', siteHref(`/docs/${current.value.id}`, href.slice(1)));

    return true;
  }

  if (href.startsWith('mailto:')) {
    child.attrSet('href', href);

    return true;
  }

  if (href.startsWith('/') && !href.startsWith('//')) {
    applyParsedSiteHref(child, href);

    return true;
  }

  return false;
}

/**
 * 将单个 Markdown 链接转换为文档路由或安全的外部地址
 * @param {object} child Markdown link_open 节点
 */
function resolveLinkChild(child) {
  const href = child.attrGet('href');

  if (applyLocalDocHref(child, href)) return;

  const resolved = resolveDocLink(href, current.value.source);

  if (!resolved) {
    child.attrSet('href', '#');

    return;
  }

  if (resolved.startsWith('/')) {
    applyParsedSiteHref(child, resolved);

    return;
  }

  child.attrSet('href', resolved);
  child.attrSet('target', '_blank');
  child.attrSet('rel', 'noopener noreferrer');
}

/**
 * 将 Markdown 链接转换为文档路由或安全的外部地址
 * @param {object} token Markdown 行内节点
 */
function resolveLinks(token) {
  (token.children || [])
    .filter((child) => child.type === 'link_open')
    .forEach(resolveLinkChild);
}

/**
 * 注册文档表格和代码块的渲染规则
 * @param {MarkdownIt} markdown Markdown 渲染实例
 */
function configureDocRenderer(markdown) {
  const { fence } = markdown.renderer.rules;

  markdown.renderer.rules.table_open = (items, index, options) => {
    const end = items.findIndex(
      (item, position) => position > index && item.type === 'thead_close',
    );

    const headers = items
      .slice(index, end)
      .filter((item) => item.type === 'inline')
      .map((item) => item.content.trim());

    const isConfig =
      headers.length === 3 &&
      ['配置', '默认值', '说明'].every(
        (title, position) => headers[position] === title,
      );

    return `<div class="docs-table" tabindex="0" aria-label="文档表格">${markdown.renderer.renderToken(items, index, options)}${isConfig ? '<colgroup><col style="width:28%"><col style="width:16%"><col style="width:56%"></colgroup>' : ''}`;
  };

  markdown.renderer.rules.table_close = () => '</table></div>';

  markdown.renderer.rules.fence = createDemoFenceRule((...args) => {
    const language = markdown.utils.escapeHtml(
      args[0][args[1]].info.trim().split(/\s+/)[0],
    );

    return `<div class="docs-code site-code-block"><span class="site-code-label">${language}</span><button class="site-code-copy" type="button" data-copy-code aria-label="复制代码" title="复制代码"><svg viewBox="0 0 24 24" aria-hidden="true"><g class="docs-copy-icon"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V4H4v12h4"/></g><path class="docs-copy-check" d="m5 12 4 4L19 6"/></svg></button><span class="docs-code-feedback site-code-feedback" aria-hidden="true"></span>${fence(...args).replace('<pre>', '<pre class="site-code-pre" tabindex="0" aria-label="代码示例">')}</div>`;
  });
}

const document = computed(() => {
  const markdown = new MarkdownIt({ html: false, linkify: true });

  const tokens = markdown.parse(current.value.content, {});

  const { headings } = assignDocIds(tokens);

  tokens.forEach(resolveLinks);

  configureDocRenderer(markdown);

  return {
    html: markdown.renderer.render(tokens, markdown.options, {}),
    headings,
    demos: collectDemoBlocks(tokens),
  };
});

/**
 * 将内嵌示例渲染到 Markdown 占位容器中，隔离应用级注入
 * @param {{ demos: Record<number, { id: string, language: string, code: string }> }} currentDocument 当前文档解析结果
 */
function mountDemoBlocks(currentDocument) {
  mountedDemos.forEach((app) => app.unmount());
  mountedDemos.clear();

  const root = article.value;

  if (!root) return;

  root.querySelectorAll('[data-demo-slot]').forEach((slot) => {
    const index = Number(slot.dataset.demoSlot);

    const demo = currentDocument.demos[index];

    if (!demo) return;

    const mountPoint = window.document.createElement('div');

    slot.replaceWith(mountPoint);

    const app = createApp({
      render: () =>
        h(DocsDemoRunner, { code: demo.code, language: demo.language }),
    });

    if (inheritedUiAdapter) app.provide(UI_ADAPTER_KEY, inheritedUiAdapter);

    app.use(docsI18n);
    registerTablePlugins(app, tablePlugins);

    app.mount(mountPoint);

    mountedDemos.set(index, app);
  });
}

/**
 * 创建仅用于视觉展示的表头副本，不重复暴露表格语义
 * @param {HTMLElement} wrapper 表格滚动容器
 * @param {HTMLTableElement} table 原始表格
 * @returns {HTMLElement} 浮动表头容器
 */
function createTableHeader(wrapper, table) {
  const overlay = window.document.createElement('div');

  overlay.className = 'docs-table-head';
  overlay.setAttribute('aria-hidden', 'true');
  overlay.inert = true;

  const clone = table.cloneNode(false);

  clone.append(table.tHead.cloneNode(true));
  overlay.append(clone);
  wrapper.append(overlay);

  return overlay;
}

/** 将表头投影到页面头部下方，并同步横向滚动与实际列宽 */
function updateTableHeaders() {
  article.value?.querySelectorAll('.docs-table').forEach((wrapper) => {
    const table = wrapper.querySelector(':scope > table');

    const head = table?.tHead;

    if (!head) return;

    const rect = wrapper.getBoundingClientRect();

    const top = 64;

    const { height } = head.getBoundingClientRect();

    let overlay = wrapper.querySelector('.docs-table-head');

    if (rect.top >= top || rect.bottom <= top + height || rect.width === 0) {
      if (overlay) overlay.hidden = true;

      return;
    }

    if (!overlay) overlay = createTableHeader(wrapper, table);

    overlay.hidden = false;

    Object.assign(overlay.style, {
      top: `${top}px`,
      left: `${rect.left + wrapper.clientLeft}px`,
      width: `${wrapper.clientWidth}px`,
    });

    const clone = overlay.firstElementChild;

    clone.style.width = `${table.getBoundingClientRect().width}px`;
    clone.style.transform = `translateX(${-wrapper.scrollLeft}px)`;

    [...clone.querySelectorAll('th')].forEach((cell, index) => {
      cell.style.width = `${head.querySelectorAll('th')[index].getBoundingClientRect().width}px`;
    });
  });
}

/**
 * 处理代码复制，不执行文档中的代码
 * @param {MouseEvent} event 文档区域点击事件
 */
async function handleArticleClick(event) {
  const button = event.target.closest('[data-copy-code]');

  if (!button) return;

  copyStatus.value = '';

  const feedback = button.parentElement.querySelector('.docs-code-feedback');

  feedback.textContent = '';

  delete button.dataset.copied;

  await nextTick();

  try {
    if (!navigator.clipboard?.writeText)
      throw new Error('Clipboard unavailable');

    // 已检测 API；不支持剪贴板的浏览器显示手动复制提示
    await navigator.clipboard.writeText(
      button.parentElement.querySelector('code').textContent,
    );

    copyStatus.value = '代码已复制';
    button.dataset.copied = 'true';
    button.title = '已复制';
    feedback.textContent = '已复制';
  } catch {
    copyStatus.value = '无法访问剪贴板，请选择代码后手动复制';
    button.title = '复制失败，请手动复制';
    feedback.textContent = '请手动复制';
  }
}

watch(catalogOpen, (open) => {
  setCatalogScrollLock(open && catalogNarrow.value);
});

watch(
  () => props.pageId,
  () => {
    closeCatalog(false);
  },
);

watch(
  () => [props.pageId, props.anchor, catalogQuery.value],
  async () => {
    copyStatus.value = '';

    await nextTick();

    revealCurrentCatalogItem();

    updateTableHeaders();

    mountDemoBlocks(document.value);

    if (!props.anchor || !article.value) return;

    const heading = [...article.value.querySelectorAll('[id]')].find(
      (item) => item.id === props.anchor,
    );

    heading?.scrollIntoView({ block: 'start' });
  },
  { immediate: true },
);

onMounted(() => {
  syncCatalogNarrow();
  window.document.addEventListener('scroll', updateTableHeaders, true);
  window.addEventListener('resize', updateTableHeaders);
  window.addEventListener('resize', syncCatalogNarrow);
  window.addEventListener('keydown', onCatalogHotkey);
  window.addEventListener('keydown', onCatalogEscape, true);
});

onBeforeUnmount(() => {
  mountedDemos.forEach((app) => app.unmount());
  mountedDemos.clear();
  setCatalogScrollLock(false);
  window.document.removeEventListener('scroll', updateTableHeaders, true);
  window.removeEventListener('resize', updateTableHeaders);
  window.removeEventListener('resize', syncCatalogNarrow);
  window.removeEventListener('keydown', onCatalogHotkey);
  window.removeEventListener('keydown', onCatalogEscape, true);
});
</script>

<template>
  <div
    class="docs-layout"
    :class="{ 'docs-layout--without-toc': !document.headings.length }"
  >
    <button
      ref="catalogToggle"
      type="button"
      class="docs-catalog-toggle"
      aria-label="文档目录"
      aria-controls="docs-catalog"
      :aria-expanded="catalogOpen"
      @click="toggleCatalog"
    >
      <svg
        class="docs-catalog-toggle-icon"
        viewBox="0 0 16 16"
        aria-hidden="true"
      >
        <path d="M2.5 4.5h11M2.5 8h11M2.5 11.5h11" />
      </svg>
      <span>文档目录</span>
      <span class="docs-catalog-current">{{ current.title }}</span>
    </button>
    <div
      v-if="catalogOpen"
      class="docs-catalog-mask"
      @click="closeCatalog()"
    />
    <aside
      id="docs-catalog"
      ref="catalogSidebar"
      class="docs-sidebar"
      :class="{ 'is-open': catalogOpen }"
      :aria-hidden="catalogNarrow && !catalogOpen ? 'true' : undefined"
      :inert="catalogNarrow && !catalogOpen"
      @click="onCatalogNavigate"
    >
      <div class="docs-side-top">
        <div class="docs-side-head">
          <strong>XTable 使用手册</strong>
          <span>从接入、教程到 API 的完整说明</span>
        </div>
        <div
          class="docs-mode-switch"
          role="tablist"
          aria-label="文档分区"
        >
          <a
            :href="siteHref('/docs/overview')"
            role="tab"
            :aria-selected="catalogMode === 'guide'"
            :aria-current="catalogMode === 'guide' ? 'page' : undefined"
          >
            <svg
              viewBox="0 0 16 16"
              aria-hidden="true"
            >
              <path
                d="M3 3.4h4.1c.85 0 1.55.48 1.9 1.2.35-.72 1.05-1.2 1.9-1.2H15v9.1h-4.1c-.85 0-1.55.4-1.9 1.12-.35-.72-1.05-1.12-1.9-1.12H3V3.4Z"
              />
              <path d="M8 4.6v8.9" />
            </svg>
            指南
          </a>
          <a
            :href="siteHref('/docs/api')"
            role="tab"
            :aria-selected="catalogMode === 'api'"
            :aria-current="catalogMode === 'api' ? 'page' : undefined"
          >
            <svg
              viewBox="0 0 16 16"
              aria-hidden="true"
            >
              <path d="M5.6 4.2 2.4 8l3.2 3.8" />
              <path d="M10.4 4.2 13.6 8l-3.2 3.8" />
              <path d="M9.1 3.4 6.9 12.6" />
            </svg>
            API
          </a>
        </div>
        <label
          class="docs-search"
          :class="{ 'is-filled': catalogQuery }"
        >
          <svg
            class="docs-search-icon"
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
          <input
            ref="catalogFilter"
            v-model="catalogQuery"
            type="search"
            aria-label="搜索文档章节"
            aria-keyshortcuts="/"
            placeholder="搜索文档章节或关键词"
            autocomplete="off"
            @keydown.esc="catalogQuery = ''"
            @keydown.enter.prevent="openCatalogResult"
          />
          <kbd aria-hidden="true">/</kbd>
        </label>
      </div>
      <nav aria-label="文档目录">
        <section
          v-for="group in groups"
          :key="group.title"
          class="docs-group"
        >
          <button
            class="docs-group-toggle"
            type="button"
            :aria-expanded="isGroupOpen(group.title)"
            @click="toggleGroup(group.title)"
          >
            <svg
              class="docs-group-caret"
              viewBox="0 0 16 16"
              aria-hidden="true"
            >
              <path d="M6 4.2 10.2 8 6 11.8" />
            </svg>
            <span>{{ group.title }}</span>
          </button>
          <div
            v-show="isGroupOpen(group.title)"
            class="docs-group-items"
          >
            <a
              v-for="item in group.pages"
              :key="item.id"
              :href="docsNavHref(item)"
              :aria-current="
                !item.href && current.id === item.id ? 'page' : undefined
              "
            >
              {{ item.title }}
            </a>
          </div>
        </section>
        <p
          v-if="!groups.length"
          class="docs-empty"
        >
          没有匹配的章节。
        </p>
      </nav>
    </aside>
    <div class="docs-content">
      <div class="docs-context">
        <span>{{ current.group }} / {{ current.title }}</span>
        <div class="docs-context-actions">
          <a
            v-if="current.group === '专业插件'"
            class="docs-context-link"
            :href="siteHref('/plugins')"
          >
            包装分档
          </a>
          <button
            v-if="current.demo"
            type="button"
            @click="emit('open-example', current.demo)"
          >
            查看示例
          </button>
        </div>
      </div>
      <p
        class="docs-copy-status"
        role="status"
        aria-live="polite"
      >
        {{ copyStatus }}
      </p>
      <article
        ref="article"
        class="docs-article"
        @click="handleArticleClick"
        v-html="document.html"
      />
      <nav
        v-if="pager.prev || pager.next"
        class="docs-pager"
        aria-label="相邻文档"
      >
        <a
          v-if="pager.prev"
          :href="siteHref(`/docs/${pager.prev.id}`)"
        >
          上一篇：{{ pager.prev.title }}
        </a>
        <span v-else />
        <a
          v-if="pager.next"
          :href="siteHref(`/docs/${pager.next.id}`)"
        >
          下一篇：{{ pager.next.title }}
        </a>
      </nav>
    </div>
    <template v-if="document.headings.length">
      <aside class="docs-toc">
        <nav aria-label="本页章节">
          <a
            v-for="heading in document.headings"
            :key="heading.id"
            :href="siteHref(`/docs/${current.id}`, heading.id)"
            :class="{ 'is-subheading': heading.level === 'h3' }"
            :aria-current="props.anchor === heading.id ? 'location' : undefined"
          >
            {{ heading.text }}
          </a>
        </nav>
      </aside>
    </template>
  </div>
</template>
