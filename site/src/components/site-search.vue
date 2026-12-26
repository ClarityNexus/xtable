<script setup>
import { computed, nextTick, ref, watch } from 'vue';
import { docPages } from '../docs';
import { searchDocPages, splitDocHref } from '../docs/search';
import { navigateSite, siteHref } from '../hooks/site-route';

const props = defineProps({
  open: { type: Boolean, default: false },
});

const emit = defineEmits(['close']);

const query = ref('');

const input = ref(null);

const list = ref(null);

const activeIndex = ref(0);

const kindLabel = {
  api: 'API',
  heading: '章节',
  page: '文档',
  content: '正文',
};

const suggestions = [
  {
    id: 'suggest-overview',
    title: '快速上手',
    href: '/docs/overview',
    chapter: '开始使用',
    excerpt: '安装、注册适配器并渲染第一张表',
    kind: 'page',
  },
  {
    id: 'suggest-start',
    title: '第一张表',
    href: '/docs/guide-start',
    chapter: '入门教程',
    excerpt: '复制完整示例并调用实例方法',
    kind: 'page',
  },
  {
    id: 'suggest-api',
    title: '核心表格与 API',
    href: '/docs/table',
    chapter: '核心指南',
    excerpt: '配置项、实例方法和事件',
    kind: 'page',
  },
  {
    id: 'suggest-setdatasource',
    title: 'setDataSource',
    href: '/docs/table#api-setdatasource',
    chapter: '核心表格与 API',
    excerpt: '更新或清空数据源',
    kind: 'api',
  },
];

const results = computed(() => searchDocPages(query.value, docPages));

const groups = computed(() => {
  if (!query.value.trim())
    return [{ id: 'suggest', title: '快速入口', items: suggestions }];

  return [
    { id: 'api', title: 'API', kind: 'api' },
    { id: 'heading', title: '章节', kind: 'heading' },
    { id: 'page', title: '文档', kind: 'page' },
    { id: 'content', title: '正文', kind: 'content' },
  ]
    .map((group) => ({
      ...group,
      items: results.value.filter((item) => item.kind === group.kind),
    }))
    .filter((group) => group.items.length)
    .sort(
      (left, right) =>
        (right.items[0]?.score || 0) - (left.items[0]?.score || 0),
    );
});

const items = computed(() => groups.value.flatMap((group) => group.items));

watch(
  () => props.open,
  async (open) => {
    if (!open) {
      query.value = '';
      activeIndex.value = 0;

      return;
    }

    activeIndex.value = 0;
    await nextTick();
    input.value?.focus();
  },
);

watch(query, () => {
  activeIndex.value = 0;
});

/**
 * 关闭搜索层
 */
function close() {
  emit('close');
}

/**
 * 打开一条搜索结果并关闭搜索层
 * @param {{ href: string }} item 搜索结果
 */
function openResult(item) {
  const { path, hash } = splitDocHref(item.href);

  navigateSite(path, { hash });
  close();
}

/** 打开当前高亮结果 */
function openActive() {
  const item = items.value[activeIndex.value];

  if (!item) return;

  openResult(item);
}

/**
 * 移动结果高亮
 * @param {number} step 位移，向下为正
 */
function moveActive(step) {
  const total = items.value.length;

  if (!total) return;

  activeIndex.value = (activeIndex.value + step + total) % total;

  nextTick(() => {
    list.value
      ?.querySelector(`[data-index="${activeIndex.value}"]`)
      ?.scrollIntoView({ block: 'nearest' });
  });
}

/**
 * 处理搜索框键盘操作
 * @param {KeyboardEvent} event 键盘事件
 */
function onInputKeydown(event) {
  if (event.key === 'Escape') {
    event.preventDefault();
    close();

    return;
  }

  if (event.key === 'ArrowDown') {
    event.preventDefault();
    moveActive(1);

    return;
  }

  if (event.key === 'ArrowUp') {
    event.preventDefault();
    moveActive(-1);

    return;
  }

  if (event.key === 'Enter') {
    event.preventDefault();
    openActive();
  }
}

/**
 * 把命中词拆成普通文本和高亮片段
 * @param {string} text 原文
 * @returns {{ text: string, hit: boolean }[]} 展示片段
 */
function splitMatch(text) {
  const source = String(text || '');

  const needle = query.value.trim();

  if (!needle) return [{ text: source, hit: false }];

  const index = source.toLocaleLowerCase().indexOf(needle.toLocaleLowerCase());

  if (index < 0) return [{ text: source, hit: false }];

  return [
    { text: source.slice(0, index), hit: false },
    { text: source.slice(index, index + needle.length), hit: true },
    { text: source.slice(index + needle.length), hit: false },
  ].filter((part) => part.text);
}

/**
 * 结果在扁平列表中的序号
 * @param {{ id: string }} item 搜索结果
 * @returns {number} 高亮序号
 */
function itemIndex(item) {
  return items.value.findIndex((entry) => entry.id === item.id);
}

/**
 * 结果链接地址
 * @param {{ href: string }} item 搜索结果
 * @returns {string} 站内 href
 */
function resultHref(item) {
  const { path, hash } = splitDocHref(item.href);

  return siteHref(path, hash);
}
</script>

<template>
  <div
    v-if="open"
    class="site-search-layer"
    @click.self="close"
  >
    <div
      class="site-search-panel"
      role="dialog"
      aria-modal="true"
      aria-label="搜索文档与 API"
    >
      <div class="site-search-field">
        <svg
          class="site-search-field-icon"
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
          ref="input"
          v-model="query"
          type="search"
          role="combobox"
          aria-label="搜索文档与 API"
          aria-autocomplete="list"
          aria-controls="site-search-list"
          :aria-expanded="items.length ? 'true' : 'false'"
          :aria-activedescendant="
            items[activeIndex] ? `site-search-option-${activeIndex}` : undefined
          "
          placeholder="搜索文档、章节或 API…"
          @keydown="onInputKeydown"
        />
        <kbd class="site-search-esc">Esc</kbd>
      </div>
      <div
        id="site-search-list"
        ref="list"
        class="site-search-results"
        role="listbox"
        aria-label="搜索结果"
      >
        <section
          v-for="group in groups"
          :key="group.id"
          class="site-search-group"
        >
          <h2>{{ group.title }}</h2>
          <a
            v-for="item in group.items"
            :id="`site-search-option-${itemIndex(item)}`"
            :key="item.id"
            :href="resultHref(item)"
            :data-index="itemIndex(item)"
            :aria-selected="itemIndex(item) === activeIndex ? 'true' : 'false'"
            role="option"
            :class="{ 'is-active': itemIndex(item) === activeIndex }"
            @mouseenter="activeIndex = itemIndex(item)"
            @click.prevent="openResult(item)"
          >
            <span class="site-search-kind">{{ kindLabel[item.kind] }}</span>
            <span class="site-search-copy">
              <strong>
                <template
                  v-for="(part, partIndex) in splitMatch(item.title)"
                  :key="`${item.id}-title-${partIndex}`"
                >
                  <mark v-if="part.hit">{{ part.text }}</mark>
                  <template v-else>{{ part.text }}</template>
                </template>
              </strong>
              <small>{{ item.chapter }}</small>
              <small
                v-if="item.excerpt && item.excerpt !== item.title"
                class="site-search-excerpt"
              >
                <template
                  v-for="(part, partIndex) in splitMatch(item.excerpt)"
                  :key="`${item.id}-excerpt-${partIndex}`"
                >
                  <mark v-if="part.hit">{{ part.text }}</mark>
                  <template v-else>{{ part.text }}</template>
                </template>
              </small>
            </span>
          </a>
        </section>
        <p
          v-if="query.trim() && !results.length"
          class="docs-empty"
        >
          没有匹配的文档，请尝试其他关键词。
        </p>
      </div>
      <footer class="site-search-foot">
        <span><kbd>↑</kbd><kbd>↓</kbd> 选择</span>
        <span><kbd>↵</kbd> 打开</span>
        <span><kbd>Esc</kbd> 关闭</span>
      </footer>
    </div>
  </div>
</template>
