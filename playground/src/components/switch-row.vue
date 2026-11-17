<script setup>
defineProps({
  /** 开关旁的说明文本，同时作为开关的无障碍名称 */
  label: { type: String, required: true },
  /** 是否禁止用户切换开关 */
  disabled: { type: Boolean, default: false },
});
/**
 * 开关的双向绑定布尔值，对应 modelValue 属性与 update:modelValue 事件
 * @param {boolean} modelValue update:modelValue 隐式事件提交的新开关状态
 */
const model = defineModel({ type: Boolean, required: true });
</script>

<template>
  <div class="control-switch-row">
    <span>{{ label }}</span>
    <ui-switch
      v-model="model"
      size="small"
      :disabled="disabled"
      :aria-label="label"
    />
  </div>
</template>

<style scoped>
.control-switch-row {
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  min-height: 32px;
  padding: 3px 2px;
  font-size: 12.5px;
  line-height: 1.35;
  color: var(--site-body);
  letter-spacing: -0.01em;
}

.control-switch-row > span {
  min-width: 0;
  overflow-wrap: anywhere;
}
</style>
