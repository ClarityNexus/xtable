<script setup>
import { usePanelState, usePlaygroundContext } from '../hooks/playground-key';
import Layout from './layout.vue';
import PanelGroup from './panel-group.vue';
import SwitchRow from './switch-row.vue';

const pg = usePlaygroundContext();

const {
  useHeaderSlots,
  useEmptySlot,
  useAppendSlot,
  usePaginationSlot,
  useLoadingSlot,
  useFooterSlot,
  demoEmptyText,
} = usePanelState(pg, [
  'useHeaderSlots',
  'useEmptySlot',
  'useAppendSlot',
  'usePaginationSlot',
  'useLoadingSlot',
  'useFooterSlot',
  'demoEmptyText',
]);
</script>

<template>
  <Layout title="插槽">
    <PanelGroup title="插槽 (Slots)">
      <SwitchRow
        v-model="useHeaderSlots"
        label="header 插槽 (表格上方)"
      />
      <SwitchRow
        v-model="useEmptySlot"
        label="empty 插槽 (自定义空状态)"
      />
      <SwitchRow
        v-model="useAppendSlot"
        label="append 插槽 (表体下方)"
      />
      <SwitchRow
        v-model="usePaginationSlot"
        label="pagination 插槽 (自定义分页器)"
      />
      <SwitchRow
        v-model="useLoadingSlot"
        label="loading 插槽 (自定义加载)"
      />
      <SwitchRow
        v-model="useFooterSlot"
        label="footer 插槽 (表格最下方)"
      />
      <SwitchRow
        v-model="demoEmptyText"
        label="emptyText (非插槽)"
      />
    </PanelGroup>
  </Layout>
</template>
