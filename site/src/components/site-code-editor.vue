<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue';
import { EditorState } from '@codemirror/state';
import {
  EditorView,
  keymap,
  lineNumbers,
  highlightActiveLine,
  highlightActiveLineGutter,
  drawSelection,
} from '@codemirror/view';
import { defaultKeymap } from '@codemirror/commands';
import { foldGutter, foldKeymap, bracketMatching } from '@codemirror/language';
import {
  search,
  searchKeymap,
  highlightSelectionMatches,
  openSearchPanel,
} from '@codemirror/search';
import { javascript } from '@codemirror/lang-javascript';
import { css } from '@codemirror/lang-css';
import { vue } from '@codemirror/lang-vue';
import { oneDark } from '@codemirror/theme-one-dark';

const props = defineProps({
  source: { type: String, required: true },
  path: { type: String, required: true },
});

const root = ref(null);

let view;

/** 打开编辑器原生搜索，保留查找结果导航能力 */
function find() {
  openSearchPanel(view);
}

onMounted(() => {
  let language = javascript();

  if (props.path.endsWith('.vue')) language = vue();
  else if (/\.(?:css|scss)$/.test(props.path)) language = css();

  view = new EditorView({
    parent: root.value,
    state: EditorState.create({
      doc: props.source,
      extensions: [
        EditorState.readOnly.of(true),
        EditorView.editable.of(false),
        EditorView.contentAttributes.of({
          tabindex: '0',
          role: 'textbox',
          'aria-label': '示例源码',
          'aria-readonly': 'true',
        }),
        EditorState.tabSize.of(2),
        lineNumbers(),
        foldGutter(),
        drawSelection(),
        highlightActiveLine(),
        highlightActiveLineGutter(),
        bracketMatching(),
        search({ top: true }),
        highlightSelectionMatches(),
        keymap.of([...searchKeymap, ...foldKeymap, ...defaultKeymap]),
        language,
        oneDark,
        EditorState.phrases.of({
          Find: '查找',
          Replace: '替换',
          next: '下一个',
          previous: '上一个',
          all: '全部',
          'match case': '区分大小写',
          regexp: '正则表达式',
          'by word': '全词匹配',
          close: '关闭',
          'Fold line': '折叠行',
          'Unfold line': '展开行',
        }),
        EditorView.theme({
          '&': {
            height: '100%',
            color: 'var(--site-on-deep)',
            backgroundColor: 'var(--site-ink-deep)',
            fontSize: '13px',
          },
          '.cm-scroller': {
            overflow: 'auto',
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
            lineHeight: '1.75',
          },
          '.cm-content': { padding: '12px 0' },
          '.cm-line': { padding: '0 20px 0 8px' },
          '.cm-gutters': {
            backgroundColor: 'var(--site-ink-deep)',
            borderRight: '1px solid #ffffff12',
          },
          '.cm-panels': {
            backgroundColor: 'var(--site-ink-deep)',
            color: 'var(--site-on-deep)',
          },
          '&.cm-focused': {
            outline: 'none',
          },
        }),
      ],
    }),
  });
});

onBeforeUnmount(() => view?.destroy());

defineExpose({ find });
</script>

<template>
  <div
    ref="root"
    class="site-code-editor"
  />
</template>

<style scoped>
.site-code-editor {
  flex: 1;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
}

.site-code-editor :deep(.cm-panels-top) {
  border-bottom: 1px solid rgb(255 255 255 / 10%);
}

.site-code-editor :deep(.cm-panel.cm-search) {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
  padding: 8px 48px 8px 16px;
  font-family: inherit;
  font-size: 12px;
  color: var(--site-on-deep-muted);
  background: rgb(33 37 43);
}

.site-code-editor :deep(.cm-search input),
.site-code-editor :deep(.cm-search button),
.site-code-editor :deep(.cm-search label) {
  margin: 0;
}

.site-code-editor :deep(.cm-search .cm-textfield) {
  flex: 1 1 160px;
  width: 160px;
  min-width: 0;
  max-width: 240px;
  height: 32px;
  padding: 0 10px;
  font: inherit;
  color: var(--site-on-deep);
  background: rgb(255 255 255 / 5%);
  border: 1px solid rgb(255 255 255 / 16%);
  border-radius: var(--site-radius-sm);
  outline: none;
  box-shadow: none;
}

.site-code-editor :deep(.cm-search .cm-textfield:focus) {
  border-color: var(--site-accent-hot);
}

.site-code-editor :deep(.cm-search .cm-textfield::placeholder) {
  color: var(--site-on-deep-muted);
  opacity: 0.6;
}

.site-code-editor :deep(.cm-search .cm-button),
.site-code-editor :deep(.cm-search button[name='close']) {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  min-height: 32px;
  padding: 0 8px;
  font: inherit;
  color: var(--site-on-deep-muted);
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: var(--site-radius-sm);
  box-shadow: none;
}

.site-code-editor :deep(.cm-search button:hover) {
  color: var(--site-on-deep);
  background: rgb(255 255 255 / 8%);
}

.site-code-editor :deep(.cm-search button:focus-visible) {
  outline: 1px solid var(--site-accent-hot);
  outline-offset: -1px;
}

.site-code-editor :deep(.cm-search label) {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  min-height: 28px;
  padding: 0 4px;
  font-size: 12px;
  color: rgb(244 247 252 / 60%);
  white-space: nowrap;
  cursor: pointer;
  border-radius: var(--site-radius-sm);
}

.site-code-editor :deep(.cm-search label:hover) {
  color: var(--site-on-deep);
}

.site-code-editor :deep(.cm-search label:has(input:checked)) {
  color: var(--site-on-deep-muted);
}

.site-code-editor :deep(.cm-search label:has(input:focus-visible)) {
  outline: 1px solid var(--site-accent-hot);
  outline-offset: -1px;
}

.site-code-editor :deep(.cm-search input[type='checkbox']) {
  flex-shrink: 0;
  width: 14px;
  height: 14px;
  margin: 0;
  appearance: none;
  cursor: pointer;
  background: rgb(255 255 255 / 4%);
  border: 1px solid rgb(255 255 255 / 30%);
  border-radius: 3px;
}

.site-code-editor :deep(.cm-search input[type='checkbox']:checked) {
  background-color: rgb(75 133 230 / 25%);
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 14 14'%3E%3Cpath d='m3 7 2.5 2.5L11 4' fill='none' stroke='%23a9c8f5' stroke-width='1.6' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
  background-position: center;
  background-size: 12px;
  border-color: rgb(75 133 230 / 65%);
}

@media (forced-colors: active) {
  .site-code-editor :deep(.cm-search input[type='checkbox']) {
    appearance: auto;
  }
}

.site-code-editor :deep(.cm-search button[name='close']) {
  position: absolute;
  top: 8px;
  right: 8px;
  width: 32px;
  padding: 0;
  font-size: 20px;
}

@media (width <= 700px) {
  .site-code-editor :deep(.cm-panel.cm-search) {
    gap: 4px 8px;
    padding: 8px 44px 8px 12px;
  }

  .site-code-editor :deep(.cm-search .cm-textfield) {
    flex-basis: 100%;
    max-width: none;
    height: 36px;
  }

  .site-code-editor :deep(.cm-search .cm-button),
  .site-code-editor :deep(.cm-search label) {
    min-height: 36px;
  }

  .site-code-editor :deep(.cm-search button[name='close']) {
    top: 10px;
  }
}
</style>
