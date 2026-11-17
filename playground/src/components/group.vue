<script setup>
import { computed, watch } from 'vue';
import {
  resolveGroupedTree,
  collectGroupKeys,
} from '@clarity/xtable/utils/group';
import { COL_KEYS } from '../constants/column-keys';
import { usePanelState, usePlaygroundContext } from '../hooks/playground-key';
import Layout from './layout.vue';
import PanelGroup from './panel-group.vue';
import SwitchRow from './switch-row.vue';
import ButtonGroup from './button-group.vue';
import FieldBlock from './field-block.vue';

const pg = usePlaygroundContext();

const { useRowGroup, groupFields, groupExpandAll, useGroupLabel } =
  usePanelState(pg, [
    'useRowGroup',
    'groupFields',
    'groupExpandAll',
    'useGroupLabel',
  ]);

const allGroupKeys = computed(() => {
  if (!pg.useRowGroup) return [];

  const keys = String(pg.groupFields || '')
    .split(',')
    .filter(Boolean);

  return collectGroupKeys(resolveGroupedTree(pg.displayData, keys));
});

/**
 * 根据分组开关、字段和默认展开状态重建受控分组键
 */
function applyExpand() {
  if (!pg.useRowGroup) {
    pg.expandedGroupKeys = undefined;

    return;
  }

  pg.expandedGroupKeys = pg.groupExpandAll ? allGroupKeys.value.slice() : [];
}

watch(
  () => [pg.useRowGroup, pg.groupFields, pg.groupExpandAll, pg.displayData],
  applyExpand,
  { immediate: true },
);

/**
 * 开启默认展开并同步全部分组键
 */
function expandGroups() {
  if (pg.groupExpandAll) {
    applyExpand();

    return;
  }

  pg.groupExpandAll = true;
}

/**
 * 关闭默认展开并清空受控分组键
 */
function collapseGroups() {
  if (!pg.groupExpandAll) {
    applyExpand();

    return;
  }

  pg.groupExpandAll = false;
}
</script>

<template>
  <Layout title="分组">
    <PanelGroup title="行分组">
      <SwitchRow
        v-model="useRowGroup"
        label="按字段分组"
      />
      <template v-if="useRowGroup">
        <FieldBlock label="分组字段">
          <ui-select
            v-model="groupFields"
            size="small"
            class="w-full"
          >
            <ui-option
              label="品类"
              :value="COL_KEYS.CATEGORY"
            />
            <ui-option
              label="状态"
              :value="COL_KEYS.STATUS"
            />
            <ui-option
              label="服务站"
              :value="COL_KEYS.SERVICE_STATION"
            />
            <ui-option
              label="品类 / 状态"
              :value="`${COL_KEYS.CATEGORY},${COL_KEYS.STATUS}`"
            />
          </ui-select>
        </FieldBlock>
        <SwitchRow
          v-model="groupExpandAll"
          label="默认展开全部分组"
        />
        <SwitchRow
          v-model="useGroupLabel"
          label="自定义分组标题"
        />
        <ButtonGroup>
          <ui-button
            size="small"
            @click="expandGroups"
          >
            展开全部
          </ui-button>
          <ui-button
            size="small"
            @click="collapseGroups"
          >
            收起全部
          </ui-button>
        </ButtonGroup>
      </template>
    </PanelGroup>
  </Layout>
</template>

<style scoped>
.w-full {
  width: 100%;
}
</style>
