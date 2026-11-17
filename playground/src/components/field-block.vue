<script setup>
defineProps({
  /** 表单控件旁显示的字段名称 */
  label: { type: String, required: true },
  /** 字段名称下方的补充说明，为空时不显示 */
  detail: { type: String, default: '' },
});
</script>

<template>
  <div class="control-field-block">
    <span class="control-field-label">
      {{ label }}
      <small v-if="detail">{{ detail }}</small>
    </span>
    <slot />
  </div>
</template>

<style scoped>
.control-field-block {
  display: grid;
  grid-template-columns: 104px minmax(0, 1fr);
  gap: 6px 12px;
  align-items: center;
  min-height: 32px;
  padding: 2px 0;
  margin-bottom: 4px;
}

.control-field-label {
  display: block;
  font-size: 12.5px;
  line-height: 1.35;
  color: var(--site-body);
  letter-spacing: -0.01em;
  overflow-wrap: anywhere;
}

.control-field-label small {
  display: block;
  margin-top: 2px;
  font-size: 11px;
  color: var(--site-muted);
}

.control-field-block > :deep(:not(.control-field-label)) {
  min-width: 0;
}

.control-field-block > :deep(.control-hint) {
  grid-column: 1 / -1;
  margin: 0;
  line-height: 1.6;
}
</style>
