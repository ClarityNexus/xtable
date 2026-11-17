<script setup>
import Table from './table.vue';
import PanelWrapper from './panel-wrapper.vue';

defineProps({
  /** 示例页面侧边功能控制面板的标题 */
  title: { type: String, required: true },
});
</script>

<template>
  <div class="playground-page">
    <div class="playground-table-wrapper">
      <slot name="table">
        <Table />
      </slot>
    </div>
    <PanelWrapper :title="title">
      <slot />
      <template
        v-if="$slots['panel-footer']"
        #footer
      >
        <slot name="panel-footer" />
      </template>
    </PanelWrapper>
  </div>
</template>
