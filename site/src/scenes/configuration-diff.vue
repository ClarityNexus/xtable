<script setup>
import { computed } from 'vue';
import { describeConfigurationDiff } from './configuration-diff';

const props = defineProps({
  diff: { type: Array, required: true },
  columns: { type: Array, required: true },
  label: { type: String, default: '配置差异' },
});

const sections = computed(() =>
  describeConfigurationDiff(props.diff, props.columns),
);
</script>

<template>
  <section
    class="configuration-diff"
    :aria-label="label"
  >
    <p>仅预览配置，不修改源数据；未计算影响行数或查询结果。</p>
    <p v-if="!sections.length">配置无变化。</p>
    <div
      v-for="section in sections"
      :key="section.title"
      class="diff-section"
    >
      <strong>{{ section.title }}</strong>
      <div
        v-for="(item, index) in section.items"
        :key="index"
        class="diff-item"
      >
        <p class="diff-name">
          {{ item.name }} · {{ item.changed ? '变更' : '未变更' }}
        </p>
        <dl>
          <dt>当前</dt>
          <dd>{{ item.before }}</dd>
          <dt>应用后</dt>
          <dd>{{ item.after }}</dd>
        </dl>
      </div>
    </div>
    <details v-if="sections.length">
      <summary>查看完整原始配置差异</summary>
      <p>业务摘要不覆盖所有 DSL 选项，完整差异以此处为准。</p>
      <pre>{{ JSON.stringify(diff, null, 2) }}</pre>
    </details>
  </section>
</template>

<style scoped>
.configuration-diff {
  min-width: 0;
  padding: 10px;
  margin: 12px 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--site-ink);
  overflow-wrap: anywhere;
  background: var(--site-paper);
  border: 1px solid var(--site-line);
}

.configuration-diff p {
  margin: 0 0 8px;
}

.diff-section + .diff-section,
details {
  margin-top: 12px;
}

.diff-item {
  padding: 8px 0;
  border-bottom: 1px solid var(--site-line);
}

.diff-name {
  font-weight: 600;
}

dl {
  display: grid;
  grid-template-columns: 3.5em minmax(0, 1fr);
  gap: 4px 8px;
  margin: 0;
}

dt {
  opacity: 0.7;
}

dd {
  margin: 0;
  white-space: pre-wrap;
}

summary {
  cursor: pointer;
}

summary:focus-visible {
  outline: 2px solid var(--site-ink);
  outline-offset: 2px;
}

pre {
  max-height: 200px;
  overflow: auto;
  font-size: 11px;
}
</style>
