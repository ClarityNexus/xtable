<script setup>
import { nextTick } from 'vue';
import { usePanelState, usePlaygroundContext } from '../hooks/playground-key';
import Layout from './layout.vue';
import PanelGroup from './panel-group.vue';
import SwitchRow from './switch-row.vue';
import ButtonGroup from './button-group.vue';
import FieldBlock from './field-block.vue';

const pg = usePlaygroundContext();

const {
  useTreeData,
  checkStrictly,
  useLazy,
  showTreeIndex,
  useTreeIndent,
  demoIndent,
  defaultExpandAll,
  handleExpandAll,
  handleCollapseAll,
  allowCheckingNotLoaded,
  handleToggleCascadeSelection,
} = usePanelState(pg, [
  'useTreeData',
  'checkStrictly',
  'useLazy',
  'showTreeIndex',
  'useTreeIndent',
  'demoIndent',
  'defaultExpandAll',
  'handleExpandAll',
  'handleCollapseAll',
  'allowCheckingNotLoaded',
  'handleToggleCascadeSelection',
]);

/**
 * 启用树形多选并关闭单选，等待表格更新后执行级联选择示例
 * @returns {Promise<void>} 级联选择调用完成后的任务
 */
async function onToggleCascade() {
  pg.useTreeData = true;
  pg.useSelection = true;
  pg.useRadio = false;
  await nextTick();
  handleToggleCascadeSelection();
}
</script>

<template>
  <Layout title="树形">
    <PanelGroup title="树形数据">
      <SwitchRow
        v-model="useTreeData"
        label="树形数据"
      />
      <template v-if="useTreeData">
        <SwitchRow
          v-model="checkStrictly"
          label="父节点不关联子节点"
        />
        <SwitchRow
          v-model="useLazy"
          label="懒加载子节点"
        />
        <SwitchRow
          v-model="showTreeIndex"
          label="树形编号连续"
        />
        <SwitchRow
          v-model="useTreeIndent"
          label="缩进宽度控制 (indent)"
        />
        <template v-if="useTreeIndent">
          <FieldBlock label="indent (px)">
            <ui-input-number
              v-model="demoIndent"
              :min="8"
              :max="64"
              size="small"
              class="w-full"
            />
          </FieldBlock>
        </template>
        <SwitchRow
          v-model="defaultExpandAll"
          label="默认展开全部"
        />
        <ButtonGroup>
          <ui-button
            size="small"
            @click="handleExpandAll"
          >
            展开全部
          </ui-button>
          <ui-button
            size="small"
            @click="handleCollapseAll"
          >
            收起全部
          </ui-button>
        </ButtonGroup>
      </template>
    </PanelGroup>
    <PanelGroup title="懒加载勾选">
      <SwitchRow
        v-model="allowCheckingNotLoaded"
        label="允许勾选未加载子节点"
      />
      <ButtonGroup>
        <ui-button
          size="small"
          @click="onToggleCascade"
        >
          toggleCascadeSelection
        </ui-button>
      </ButtonGroup>
    </PanelGroup>
  </Layout>
</template>

<style scoped>
.w-full {
  width: 100%;
}
</style>
