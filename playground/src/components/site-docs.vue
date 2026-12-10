<script setup>
import { ref, computed, watch, nextTick } from 'vue';
import MarkdownIt from 'markdown-it';
import { docPages, resolveDocLink } from '../docs';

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

  return [...new Set(pages.map((item) => item.group))].map((title) => ({
    title,
    pages: pages.filter((item) => item.group === title),
  }));
});

/**
 * 将 Markdown 链接转换为文档路由或安全的外部地址
 * @param {object} token Markdown 行内节点
 */
function resolveLinks(token) {
  (token.children || [])
    .filter((child) => child.type === 'link_open')
    .forEach((child) => {
      const href = child.attrGet('href');

      if (href.startsWith('#/')) return;

      if (href.startsWith('#')) {
        child.attrSet('href', `#/docs/${current.value.id}${href}`);

        return;
      }

      const resolved = resolveDocLink(href, current.value.source);

      child.attrSet('href', resolved || '#');

      if (resolved && !resolved.startsWith('#/')) {
        child.attrSet('target', '_blank');
        child.attrSet('rel', 'noopener noreferrer');
      }
    });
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

  const { fence } = markdown.renderer.rules;

  markdown.renderer.rules.fence = (...args) =>
    `<div class="docs-code"><button type="button" data-copy-code aria-label="复制代码">复制代码</button>${fence(...args)}</div>`;

  return {
    html: markdown.renderer.render(tokens, markdown.options, {}),
    headings,
  };
});

/**
 * 处理代码复制，不执行文档中的代码
 * @param {MouseEvent} event 文档区域点击事件
 */
async function handleArticleClick(event) {
  const button = event.target.closest('[data-copy-code]');

  if (!button) return;

  try {
    if (!navigator.clipboard?.writeText)
      throw new Error('Clipboard unavailable');

    // 已检测 API；不支持剪贴板的浏览器显示手动复制提示
    await navigator.clipboard.writeText(
      button.parentElement.querySelector('code').textContent,
    );
    copyStatus.value = '代码已复制';
  } catch {
    copyStatus.value = '无法访问剪贴板，请选择代码后手动复制';
  }
}

watch(
  () => [props.pageId, props.anchor],
  async () => {
    copyStatus.value = '';
    await nextTick();
    if (!props.anchor || !article.value) return;

    const heading = [...article.value.querySelectorAll('[id]')].find(
      (item) => item.id === props.anchor,
    );

    heading?.scrollIntoView({ block: 'start' });
  },
  { immediate: true },
);
</script>

<template>
  <div class="docs-layout">
    <aside class="docs-sidebar">
      <label class="docs-search">
        <input
          v-model="query"
          type="search"
          aria-label="搜索文档"
          placeholder="搜索文档…"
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
            :href="`#/docs/${item.id}`"
            :aria-current="current.id === item.id ? 'page' : undefined"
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
        <button
          type="button"
          @click="emit('open-example', current.demo)"
        >
          运行示例
        </button>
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
          <h2>本页内容</h2>
          <a
            v-for="heading in document.headings"
            :key="heading.id"
            :href="`#/docs/${current.id}#${heading.id}`"
            :class="{ 'is-subheading': heading.level === 'h3' }"
          >
            {{ heading.text }}
          </a>
        </nav>
      </aside>
    </template>
  </div>
</template>
