<script setup>
import { ref, computed } from 'vue';
import { ClarityXTable } from '@claritynexus/xtable';
import {
  isMasterTreeSelectable,
  flattenMasterTree,
  updateMasterTreeSelection,
} from '@claritynexus/manufacturing-scenes';
import Layout from '../components/layout.vue';
import PanelGroup from '../components/panel-group.vue';
import ButtonGroup from '../components/button-group.vue';
import { createScene } from './index';

const scene = createScene('master-tree');

const tableRef = ref(null);

const checkedKeys = ref([]);

const expandedKeys = ref([]);

const failNext = ref(false);

const message = ref(
  '展开装配总成加载子节点；级联只作用于已加载且允许选择的节点。',
);

const selection = computed(() => {
  const rows = flattenMasterTree(tableRef.value?.dataSource.data ?? scene.data);

  return {
    ids: checkedKeys.value,
    unloadedIds: rows
      .filter((row) => row.hasChildren && !row.children?.length)
      .map((row) => row.id),
  };
});

/**
 * 加载独立合成子节点，失败保留提示并允许收起后重新展开
 * @param {object} row - 待加载的父节点
 * @returns {Promise<Array<object>>} 独立子节点数组
 */
async function load(row) {
  message.value = `正在加载 ${row.id}…`;
  await new Promise((resolve) => {
    setTimeout(resolve, 250);
  });
  if (failNext.value) {
    failNext.value = false;
    message.value = `${row.id} 加载失败，请收起后重新展开重试。`;
    throw new Error('模拟 BOM 加载失败');
  }

  const children = JSON.parse(JSON.stringify(scene.lazyChildren[row.id] ?? []));

  message.value = `${row.id} 已加载 ${children.length} 个子节点；新节点不自动继承选择，请再次勾选父节点进行级联。`;

  return children;
}

/**
 * 接管所有表格选择入口，过滤禁选节点并仅对已加载后代级联
 * @param {Array<string>} keys - 表格建议选择键
 * @param {Array<object>} rows - 表格建议选择行
 * @param {object} meta - 操作目标与类型
 */
function updateSelection(keys, rows, meta) {
  checkedKeys.value = updateMasterTreeSelection(
    tableRef.value.dataSource.data,
    checkedKeys.value,
    { keys, ...meta },
  );
}

/**
 * 同步受控展开键并刷新已加载范围提示
 * @param {Array<string>} keys - 新展开键
 */
function updateExpansion(keys) {
  expandedKeys.value = keys;
}
</script>

<template>
  <Layout title="BOM 主数据工作台">
    <template #table>
      <ClarityXTable
        ref="tableRef"
        row-key="id"
        :data="scene.data"
        :columns="scene.columns"
        :tree-props="{
          children: 'children',
          hasChildren: 'hasChildren',
          checkStrictly: true,
        }"
        lazy
        :load="load"
        :selectable="isMasterTreeSelectable"
        :checked-row-keys="checkedKeys"
        :expand-row-keys="expandedKeys"
        :pager="false"
        flex-height
        @update:checked-row-keys="updateSelection"
        @update:expanded-row-keys="updateExpansion"
      />
    </template>
    <PanelGroup title="树加载">
      <p role="status">{{ message }}</p>
      <ButtonGroup>
        <ui-button
          size="small"
          @click="expandedKeys = []"
          >收起全部</ui-button
        >
        <ui-button
          size="small"
          :disabled="failNext"
          @click="failNext = true"
          >模拟下次加载失败</ui-button
        >
      </ButtonGroup>
    </PanelGroup>
    <PanelGroup title="已加载范围选择">
      <p>
        已选 {{ selection.ids.length }} 个节点。未加载分支：{{
          selection.unloadedIds.join('、') || '无'
        }}。
      </p>
      <pre
        class="tree-selection"
        aria-label="已选节点"
        >{{ JSON.stringify(selection.ids, null, 2) }}</pre
      >
      <ui-button
        size="small"
        @click="checkedKeys = []"
        >清空选择</ui-button
      >
    </PanelGroup>
    <PanelGroup title="业务约定">
      <p>
        合成 BOM
        数据，只读展示。仅生效且明确授权的节点可选；停用、待审核、未知状态与受限节点不可选。
      </p>
      <p>
        勾选父节点级联已加载后代，收起不清除选择。新加载节点不自动继承选择；全选也仅覆盖已加载且授权的节点。
      </p>
      <p>
        选择不是完整 BOM 提交、审批或 ERP
        写入。加载、展开与选择为手动操作，不属于当前 AI
        动作协议；生产宿主须再次校验权限、完整性与版本。
      </p>
    </PanelGroup>
  </Layout>
</template>

<style scoped>
p {
  font-size: 12px;
  line-height: 1.6;
  overflow-wrap: anywhere;
}

.tree-selection {
  max-height: 180px;
  padding: 8px;
  overflow: auto;
  font-size: 11px;
  background: var(--site-paper);
}
</style>
