<script setup>
import { computed } from 'vue';

const props = defineProps({
  error: { type: Object, required: true },
});

const restorationFailed = computed(
  () =>
    props.error instanceof globalThis.AggregateError &&
    props.error.message === 'Table action failed and state restoration failed',
);

const causes = computed(() =>
  props.error instanceof globalThis.AggregateError ? props.error.errors : [],
);
</script>

<template>
  <section
    role="alert"
    aria-label="配置动作失败"
    class="action-error"
  >
    <p v-if="restorationFailed">
      配置动作失败，且配置恢复失败；当前配置可能已改变，请核对当前视图，不要视为已还原。
    </p>
    <p v-else>配置动作未完成，请查看错误原因；未记录为成功操作。</p>
    <details>
      <summary>查看配置动作错误详情</summary>
      <p>{{ error.message }}</p>
      <template v-if="causes.length">
        <p v-if="restorationFailed">以下为动作失败与配置恢复失败的原因：</p>
        <ol>
          <li
            v-for="(cause, index) in causes"
            :key="index"
          >
            {{ cause?.message || String(cause) }}
          </li>
        </ol>
      </template>
    </details>
    <p>错误仅保留在本次页面会话，不是持久化失败审计或服务端状态证明。</p>
  </section>
</template>

<style scoped>
.action-error {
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

p {
  margin: 0 0 8px;
}

summary {
  cursor: pointer;
}

summary:focus-visible {
  outline: 2px solid var(--site-ink);
  outline-offset: 2px;
}

ol {
  padding-left: 20px;
}
</style>
