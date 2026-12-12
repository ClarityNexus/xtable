<script setup>
import { ref, watch, onBeforeUnmount, nextTick } from 'vue';

const props = defineProps({
  text: { type: String, required: true },
  label: { type: String, default: '复制代码' },
});

const feedback = ref('');

let timer;

let request = 0;

/** 清除上个文件的反馈并作废未完成的复制请求 */
function reset() {
  request += 1;
  window.clearTimeout(timer);
  feedback.value = '';
}

/** 复制完整原始文本，不依赖编辑器的虚拟化 DOM */
async function copy() {
  reset();
  const id = request;

  const { text } = props;

  await nextTick();
  try {
    // eslint-disable-next-line compat/compat
    await navigator.clipboard.writeText(text);
    if (id === request) feedback.value = '已复制';
  } catch {
    if (id === request) feedback.value = '复制失败，请选中代码复制';
  }
  if (id === request)
    timer = window.setTimeout(() => {
      feedback.value = '';
    }, 2500);
}

watch(() => props.text, reset);

onBeforeUnmount(reset);
</script>

<template>
  <span class="site-copy-control">
    <span
      class="site-copy-status"
      :class="{ 'site-copy-status-hidden': feedback === '已复制' }"
      role="status"
    >
      {{ feedback }}
    </span>
    <button
      class="site-code-copy"
      type="button"
      :aria-label="label"
      :title="feedback || label"
      @click="copy"
    >
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <template v-if="feedback === '已复制'">
          <path d="m5 12 4 4L19 6" />
        </template>
        <template v-else>
          <rect
            x="8"
            y="8"
            width="12"
            height="12"
            rx="2"
          />
          <path d="M16 8V4H4v12h4" />
        </template>
      </svg>
    </button>
  </span>
</template>

<style scoped>
.site-copy-control {
  display: flex;
  gap: 8px;
  align-items: center;
}

.site-copy-status {
  font-size: 12px;
  color: var(--site-on-deep);
}

.site-copy-status-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

.site-code-copy {
  position: static;
  flex-shrink: 0;
}
</style>
