<script setup>
import { usePanelState, usePlaygroundContext } from '../hooks/playground-key';
import Layout from './layout.vue';
import PanelGroup from './panel-group.vue';
import SwitchRow from './switch-row.vue';

const pg = usePlaygroundContext();

const {
  showSummary,
  useSpanMethod,
  useCustomRender,
  summaryPos,
  useAverageSummary,
} = usePanelState(pg, [
  'showSummary',
  'useSpanMethod',
  'useCustomRender',
  'summaryPos',
  'useAverageSummary',
]);
</script>

<template>
  <Layout title="合计与合并">
    <PanelGroup title="合计">
      <SwitchRow
        v-model="showSummary"
        label="合计行"
      />
      <template v-if="showSummary">
        <ui-segmented
          v-model="summaryPos"
          size="small"
          :options="[
            { label: '上方', value: 'top' },
            { label: '下方', value: 'bottom' },
          ]"
          class="control-segmented-block"
        />
        <div class="control-hint">
          销量、计划量、库存显示合计，并用 numberFormat 加千分位
        </div>
        <SwitchRow
          v-model="useAverageSummary"
          label="自定义合计方式"
        />
        <div
          v-if="useAverageSummary"
          class="control-hint"
        >
          改为各列均值，保留两位小数
        </div>
      </template>
    </PanelGroup>
    <PanelGroup title="合并与渲染">
      <SwitchRow
        v-model="useSpanMethod"
        label="单元格合并"
      />
      <SwitchRow
        v-model="useCustomRender"
        label="自定义渲染 (cell/icon)"
      />
    </PanelGroup>
  </Layout>
</template>

<style scoped>
.control-hint {
  margin-bottom: 8px;
  font-size: 12px;
  color: rgb(144 147 153);
}

.control-segmented-block {
  margin-bottom: 8px;
}
</style>
