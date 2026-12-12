<script setup>
defineProps({
  /** 控制面板内功能分组的标题 */
  title: { type: String, required: true },
});
</script>

<template>
  <div class="control-panel-group">
    <h4 class="control-panel-group-title">{{ title }}</h4>
    <div class="control-panel-group-body">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.control-panel-group {
  padding: var(--site-space-3) var(--site-space-1) var(--site-space-3);
  border-bottom: 1px solid color-mix(in srgb, var(--site-ink) 6%, transparent);
}

.control-panel-group:last-child {
  padding-bottom: var(--site-space-1);
  border-bottom: 0;
}

.control-panel-group-title {
  padding: 0;
  margin: 0 0 var(--site-space-2);
  font-size: var(--site-fs-micro);
  font-weight: 600;
  line-height: 1.3;
  color: color-mix(in srgb, var(--site-faint) 72%, transparent);
  letter-spacing: -0.01em;
  border: 0;
}

.control-panel-group-body {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
</style>
