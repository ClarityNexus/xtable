<script setup>
import {
  ref,
  computed,
  watch,
  onMounted,
  onBeforeUnmount,
  nextTick,
} from 'vue';
import MarkdownIt from 'markdown-it';
import { docPages, resolveDocLink } from '../docs';
import { navigateSite, parseSiteHref, siteHref } from '../hooks/site-route';

const props = defineProps({
  pageId: { type: String, default: 'overview' },
  anchor: { type: String, default: '' },
});

const emit = defineEmits(['open-example']);

const query = ref('');

const article = ref(null);

const copyStatus = ref('');

const current = computed(
  () => docPages.find((item) => item.id === props.pageId) || docPages[0],
);

const groups = computed(() => {
  const search = query.value.trim().toLocaleLowerCase();

  const pages = docPages.flatMap((item) => {
    if (!search) return [item];

    const index = item.content.toLocaleLowerCase().indexOf(search);

    if (index < 0 && !item.title.toLocaleLowerCase().includes(search))
      return [];

    const before = item.content.slice(0, Math.max(0, index));

    const chapter = [...before.matchAll(/^#{1,6} (.+)$/gm)].at(-1)?.[1];

    const excerpt =
      index < 0
        ? ''
        : item.content
            .slice(Math.max(0, index - 28), index + search.length + 64)
            .replace(/\s+/g, ' ')
            .trim();

    return [{ ...item, chapter, excerpt }];
  });

  if (search)
    pages.sort(
      (left, right) =>
        Number(right.title.toLocaleLowerCase().includes(search)) -
        Number(left.title.toLocaleLowerCase().includes(search)),
    );

  return [...new Set(pages.map((item) => item.group))].map((title) => {
    const groupPages = pages.filter((item) => item.group === title);

    // 专业插件组首项接到包装页：选型在 /plugins，API 文档仍在本组
    if (title === '专业插件' && !search) {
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
  });
});

/** 打开首个搜索结果，无匹配时保留当前页面 */
function openSearchResult() {
  const result = groups.value[0]?.pages[0];

  if (!result) return;

  navigateSite(result.href || `/docs/${result.id}`);
}

/**
 * 侧栏条目目标地址
 * @param {{ id: string, href?: string }} item 侧栏条目
 * @returns {string} 站内可导航 href
 */
function docsNavHref(item) {
  return item.href ? siteHref(item.href) : siteHref(`/docs/${item.id}`);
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
 * 将单个 Markdown 链接转换为文档路由或安全的外部地址
 * @param {object} child Markdown link_open 节点
 */
function resolveLinkChild(child) {
  const href = child.attrGet('href');

  if (href.startsWith('#/')) {
    applyParsedSiteHref(child, href);

    return;
  }

  if (href.startsWith('#')) {
    child.attrSet('href', siteHref(`/docs/${current.value.id}`, href.slice(1)));

    return;
  }

  if (
    href.startsWith('/docs/') ||
    href.startsWith('/demos/') ||
    href.startsWith('/demo/') ||
    href === '/plugins' ||
    href.startsWith('/plugins/')
  ) {
    applyParsedSiteHref(child, href);

    return;
  }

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

  markdown.renderer.rules.fence = (...args) => {
    const language = markdown.utils.escapeHtml(
      args[0][args[1]].info.trim().split(/\s+/)[0],
    );

    return `<div class="docs-code site-code-block"><span class="site-code-label">${language}</span><button class="site-code-copy" type="button" data-copy-code aria-label="复制代码" title="复制代码"><svg viewBox="0 0 24 24" aria-hidden="true"><g class="docs-copy-icon"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V4H4v12h4"/></g><path class="docs-copy-check" d="m5 12 4 4L19 6"/></svg></button><span class="docs-code-feedback site-code-feedback" aria-hidden="true"></span>${fence(...args).replace('<pre>', '<pre class="site-code-pre" tabindex="0" aria-label="代码示例">')}</div>`;
  };
}

/**
 * 渲染文档正文，仅折叠共享 README 的组件库接入小节
 * @param {MarkdownIt} markdown Markdown 渲染实例
 * @param {object[]} tokens Markdown 解析节点
 * @param {string} pageId 当前文档标识
 * @returns {string} 文档正文 HTML
 */
function renderDocBody(markdown, tokens, pageId) {
  const render = (items) =>
    markdown.renderer.render(items, markdown.options, {});

  let html;

  // 仅将共享 README 的接入小节折叠，标题与内容仍由 Markdown 渲染
  const guide =
    pageId === 'shared'
      ? tokens.findIndex((token) => token.attrGet('id') === '组件库接入')
      : -1;

  if (guide < 0) {
    html = render(tokens);
  } else {
    const boundary = tokens.findIndex(
      (token, index) =>
        index > guide &&
        token.type === 'heading_open' &&
        ['h1', 'h2', 'h3'].includes(token.tag),
    );

    const end = boundary < 0 ? tokens.length : boundary;

    const sections = [];

    for (let index = guide + 3; index < end; index += 1) {
      if (tokens[index].type === 'heading_open' && tokens[index].tag === 'h4')
        sections.push(index);
    }

    html = render(tokens.slice(0, sections[0] ?? end));

    sections.forEach((index, position) => {
      const title = markdown.utils.escapeHtml(tokens[index + 1].content);

      const open = tokens[index].attrGet('id') === 'antdv-next' ? ' open' : '';

      const id = markdown.utils.escapeHtml(tokens[index].attrGet('id'));

      const body = render(
        tokens.slice(index + 3, sections[position + 1] ?? end),
      );

      html += `<details class="docs-integration"${open}><summary id="${id}">${title}</summary>${body}</details>`;
    });
    html += render(tokens.slice(end));
  }

  return html;
}

const document = computed(() => {
  const markdown = new MarkdownIt({ html: false, linkify: true });

  const tokens = markdown.parse(current.value.content, {});

  const headings = [];

  const counts = new Map();

  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];

    if (token.type === 'heading_open') {
      const text = tokens[index + 1].content;

      const slug = text
        .toLocaleLowerCase()
        .replace(/[^\p{L}\p{N}\s_-]/gu, '')
        .trim()
        .replace(/\s+/g, '-');

      const count = counts.get(slug) || 0;

      counts.set(slug, count + 1);

      const id = count ? `${slug}-${count}` : slug;

      token.attrSet('id', id);

      if (['h2', 'h3'].includes(token.tag))
        headings.push({ id, text, level: token.tag });
    }

    resolveLinks(token);
  }

  configureDocRenderer(markdown);

  return {
    html: renderDocBody(markdown, tokens, current.value.id),
    headings,
  };
});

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

watch(
  () => [props.pageId, props.anchor],
  async () => {
    copyStatus.value = '';

    await nextTick();

    updateTableHeaders();

    if (!props.anchor || !article.value) return;

    const heading = [...article.value.querySelectorAll('[id]')].find(
      (item) => item.id === props.anchor,
    );

    heading?.scrollIntoView({ block: 'start' });
  },
  { immediate: true },
);

onMounted(() => {
  window.document.addEventListener('scroll', updateTableHeaders, true);
  window.addEventListener('resize', updateTableHeaders);
});

onBeforeUnmount(() => {
  window.document.removeEventListener('scroll', updateTableHeaders, true);
  window.removeEventListener('resize', updateTableHeaders);
});
</script>

<template>
  <div
    class="docs-layout"
    :class="{ 'docs-layout--without-toc': !document.headings.length }"
  >
    <aside class="docs-sidebar">
      <label class="docs-search">
        <input
          v-model="query"
          type="search"
          aria-label="搜索文档"
          placeholder="搜索文档…"
          @keydown.esc="query = ''"
          @keydown.enter.prevent="openSearchResult"
        />
      </label>
      <nav aria-label="文档目录">
        <section
          v-for="group in groups"
          :key="group.title"
          class="docs-group"
        >
          <h2>{{ group.title }}</h2>
          <a
            v-for="item in group.pages"
            :key="item.id"
            :href="docsNavHref(item)"
            :aria-current="
              !item.href && current.id === item.id ? 'page' : undefined
            "
          >
            {{ item.title }}
            <template v-if="item.excerpt">
              <small class="docs-search-match">{{ item.chapter }}</small>
              <small class="docs-search-excerpt">{{ item.excerpt }}</small>
            </template>
          </a>
        </section>
        <template v-if="!groups.length">
          <p class="docs-empty">没有匹配的文档，请尝试其他关键词。</p>
        </template>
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
      <footer class="docs-footer">
        文档来源：<code>{{ current.source }}</code>
      </footer>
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
