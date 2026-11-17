<script setup>
import { ref, computed, watch } from 'vue';

const props = defineProps({
  events: { type: Array, required: true },
  label: { type: String, default: '本地配置审计详情' },
});

const pageSize = 20;

const page = ref(0);

const records = computed(() =>
  props.events
    .filter(
      (event) => event && typeof event === 'object' && !Array.isArray(event),
    )
    .reverse(),
);

const pageCount = computed(() => Math.ceil(records.value.length / pageSize));

const visibleRecords = computed(() =>
  records.value.slice(page.value * pageSize, (page.value + 1) * pageSize),
);

/**
 * 展示本地元数据，不将异常对象隐式转换为可信文本
 * @param {*} value - 存储的字段值
 * @returns {string} 可显示的文本或异常提示
 */
function metadata(value) {
  return typeof value === 'string' && value ? value : '未记录或格式异常';
}

/**
 * 安全展示本地配置，无法序列化时保留记录并提示
 * @param {*} value - 存储的配置快照
 * @returns {string} JSON 文本或异常提示
 */
function snapshot(value) {
  try {
    return JSON.stringify(value, null, 2) ?? '配置未记录';
  } catch {
    return '配置无法展示：记录不是可序列化的 JSON，请核对本地存储。';
  }
}

watch(records, () => {
  page.value = 0;
});
</script>

<template>
  <section
    class="audit-history"
    :aria-label="label"
  >
    <p>浏览器本地配置记录，可修改或清除，不是生产可信审计。</p>
    <p>
      仅供核对，不恢复旧配置；再次执行必须重新预览并通过当前权限与版本检查。
    </p>
    <p v-if="!records.length">暂无本地配置记录。</p>
    <p
      v-if="records.length !== events.length"
      role="status"
    >
      有
      {{ events.length - records.length }}
      条格式异常的记录无法展示；未修改本地存储。
    </p>
    <nav
      v-if="pageCount > 1"
      aria-label="本地审计分页"
      class="audit-pagination"
    >
      <button
        type="button"
        :disabled="page === 0"
        @click="page -= 1"
      >
        上一页审计
      </button>
      <span aria-label="审计展示范围">
        第 {{ page + 1 }} / {{ pageCount }} 页，每页最多 {{ pageSize }} 条，共
        {{ records.length }} 条可展示记录。
      </span>
      <button
        type="button"
        :disabled="page + 1 >= pageCount"
        @click="page += 1"
      >
        下一页审计
      </button>
    </nav>
    <details
      v-for="(event, index) in visibleRecords"
      :key="page * pageSize + index"
    >
      <summary>
        {{
          event.operation === 'apply'
            ? '应用'
            : event.operation === 'rollback'
              ? '回滚'
              : '未知操作'
        }}
        · {{ metadata(event.intent || event.planId) }} ·
        {{ metadata(event.timestamp) }}
      </summary>
      <dl>
        <dt>计划标识</dt>
        <dd>{{ metadata(event.planId) }}</dd>
        <dt>来源</dt>
        <dd>{{ metadata(event.source) }}</dd>
        <dt>操作者</dt>
        <dd>{{ metadata(event.context?.actorId) }}</dd>
        <dt>资源</dt>
        <dd>{{ metadata(event.context?.resourceId) }}</dd>
        <dt>源版本</dt>
        <dd>{{ metadata(event.context?.dataVersion) }}</dd>
      </dl>
      <p>以下为配置快照，不包含源单据、查询结果或下钻明细。</p>
      <strong>操作前配置</strong>
      <pre>{{ snapshot(event.before) }}</pre>
      <strong>操作后配置</strong>
      <pre>{{ snapshot(event.after) }}</pre>
    </details>
  </section>
</template>

<style scoped>
.audit-history {
  min-width: 0;
  font-size: 12px;
  line-height: 1.6;
  overflow-wrap: anywhere;
}

details {
  padding: 8px;
  margin-top: 10px;
  background: var(--site-paper);
  border: 1px solid var(--site-line);
}

summary {
  cursor: pointer;
}

summary:focus-visible {
  outline: 2px solid var(--site-ink);
  outline-offset: 2px;
}

.audit-pagination {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  margin: 10px 0;
}

.audit-pagination button {
  padding: 4px 8px;
  color: var(--site-ink);
  cursor: pointer;
  background: var(--site-paper);
  border: 1px solid var(--site-line);
}

.audit-pagination button:disabled {
  cursor: default;
  opacity: 0.5;
}

.audit-pagination button:focus-visible {
  outline: 2px solid var(--site-ink);
  outline-offset: 2px;
}

dl {
  display: grid;
  grid-template-columns: 5em minmax(0, 1fr);
  gap: 4px 8px;
}

dt {
  opacity: 0.7;
}

dd {
  margin: 0;
}

pre {
  max-height: 180px;
  overflow: auto;
  font-size: 11px;
}
</style>
