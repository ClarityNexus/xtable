<script setup>
import { ref } from 'vue';
import { Scrollbar } from '@claritynexus/shared';

defineProps({
  /** 侧边功能控制面板的标题 */
  title: { type: String, default: '功能控制' },
});

const panelScroll = ref(null);

/** 供 Scrollbar 读取的容器引用（避免模板自动解包 ref） */
const panelScrollRef = {
  get value() {
    return panelScroll.value;
  },
};

const scrollbarContentSelectors = ['.control-panel-group'];
</script>

<template>
  <div class="control-panel-wrapper">
    <h3 class="control-panel-title">{{ title }}</h3>
    <div class="control-panel-scroll">
      <div
        ref="panelScroll"
        class="control-panel-group-wrapper"
      >
        <slot />
      </div>
      <Scrollbar
        :container-ref="panelScrollRef"
        :content-selectors="scrollbarContentSelectors"
      />
    </div>
    <template v-if="$slots.footer">
      <div class="control-panel-footer">
        <slot name="footer" />
      </div>
    </template>
  </div>
</template>

<style scoped>
:deep(.ant-btn + .ant-btn),
:deep(.el-button + .el-button) {
  margin-left: 0;
}

.control-panel-wrapper {
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  align-self: stretch;
  width: 280px;
  min-height: 0;
  overflow: hidden;
  background: var(--site-paper);
  border: 0;
  border-radius: 12px;
  box-shadow: 0 0 0 1px color-mix(in srgb, var(--site-ink) 7%, transparent);
}

.control-panel-title {
  flex-shrink: 0;
  padding: 12px 14px 10px;
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.2;
  color: var(--site-ink);
  letter-spacing: -0.02em;
  background: transparent;
  border-bottom: 1px solid color-mix(in srgb, var(--site-ink) 7%, transparent);
}

.control-panel-scroll {
  --clarity-xtable-scrollbar-size: 6px;
  --clarity-xtable-scrollbar-thumb-offset: 2px;
  --clarity-xtable-scrollbar-thumb-inset: 0px;
  --clarity-xtable-scrollbar-border-radius: 999px;
  --clarity-xtable-scrollbar-track-color: transparent;
  --clarity-xtable-scrollbar-track-shadow: none;
  --clarity-xtable-scrollbar-thumb-color: color-mix(
    in srgb,
    var(--site-ink) 16%,
    transparent
  );
  --clarity-xtable-scrollbar-thumb-hover-color: color-mix(
    in srgb,
    var(--site-ink) 28%,
    transparent
  );
  --clarity-xtable-scrollbar-thumb-active-color: color-mix(
    in srgb,
    var(--site-ink) 40%,
    transparent
  );
  --clarity-xtable-scrollbar-thumb-opacity: 0;
  --clarity-xtable-scrollbar-thumb-drag-opacity: 1;

  position: relative;
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

.control-panel-group-wrapper {
  height: 100%;
  min-height: 0;
  padding: var(--site-space-1) var(--site-space-3) var(--site-space-3)
    var(--site-space-3);
  overflow: auto;
  scrollbar-width: none;
}

.control-panel-group-wrapper::-webkit-scrollbar {
  display: none;
  width: 0;
  height: 0;
  background: transparent;
}

.control-panel-scroll :deep(.clarity-xtable--scrollbar-v-thumb) {
  right: 2px;
  width: 6px;
  border-radius: 999px;
}

.control-panel-scroll:hover {
  --clarity-xtable-scrollbar-thumb-opacity: 1;
}

.control-panel-scroll:hover :deep(.clarity-xtable--scrollbar-v-thumb),
.control-panel-scroll:hover :deep(.clarity-xtable--scrollbar-h-thumb),
.control-panel-scroll :deep(.clarity-xtable--scrollbar-v-thumb-dragging),
.control-panel-scroll :deep(.clarity-xtable--scrollbar-h-thumb-dragging) {
  opacity: 1;
}

.control-panel-footer {
  flex-shrink: 0;
  padding: var(--site-space-2) var(--site-space-4);
  background: color-mix(in srgb, var(--site-bg) 55%, transparent);
  border-top: 1px solid color-mix(in srgb, var(--site-ink) 7%, transparent);
}
</style>
