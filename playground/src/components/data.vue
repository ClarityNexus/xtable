<script setup>
import { computed } from 'vue';
import { usePanelState, usePlaygroundContext } from '../hooks/playground-key';
import Layout from './layout.vue';
import PanelGroup from './panel-group.vue';
import SwitchRow from './switch-row.vue';
import ButtonGroup from './button-group.vue';
import FieldBlock from './field-block.vue';

const pg = usePlaygroundContext();

const {
  showPager,
  paginateSinglePage,
  showLoading,
  onPagerSwitch,
  handleInsertRow,
  handleRemoveRow,
  handleUpdateRow,
  handlePage2,
  useRowKeyFn,
  usePageNo,
  demoPageNo,
  useFields,
  handleSetDataSource,
  handleAppendRow,
  handleResetDataSource,
  handleRemoveVirtualProperties,
  handleViewDataSource,
  handleResetPageNo,
  dataActionMessage,
} = usePanelState(pg, [
  'showPager',
  'paginateSinglePage',
  'showLoading',
  'onPagerSwitch',
  'handleInsertRow',
  'handleRemoveRow',
  'handleUpdateRow',
  'handlePage2',
  'useRowKeyFn',
  'usePageNo',
  'demoPageNo',
  'useFields',
  'handleSetDataSource',
  'handleAppendRow',
  'handleResetDataSource',
  'handleRemoveVirtualProperties',
  'handleViewDataSource',
  'handleResetPageNo',
  'dataActionMessage',
]);

const rowKeyPreview = computed(() => {
  const rows = pg.tableRef?.dataSource?.data ?? pg.displayData;

  const row = rows?.[0];

  if (!row) return '无数据';

  const key = pg.computedRowKey;

  return typeof key === 'function' ? key(row) : row[key];
});
</script>

<template>
  <Layout title="基础">
    <PanelGroup title="分页">
      <SwitchRow
        v-model="showPager"
        label="分页"
        @update:model-value="onPagerSwitch"
      />
      <SwitchRow
        v-model="paginateSinglePage"
        label="单页时分页器"
      />
      <SwitchRow
        v-model="usePageNo"
        label="pageNo 初始页码"
      />
      <template v-if="usePageNo">
        <FieldBlock label="pageNo">
          <ui-input-number
            v-model="demoPageNo"
            :min="1"
            :max="10"
            size="small"
            class="w-full"
          />
        </FieldBlock>
      </template>
      <SwitchRow
        v-model="useFields"
        label="fields 分页字段映射"
      />
      <div
        v-if="useFields"
        class="control-hint"
      >
        内部分页字段改为 pageNo、pageSize
      </div>
      <ButtonGroup>
        <ui-button
          size="small"
          @click="handlePage2"
        >
          跳到第2页
        </ui-button>
        <ui-button
          size="small"
          @click="handleResetPageNo"
        >
          resetPageNo
        </ui-button>
      </ButtonGroup>
      <div class="control-hint">
        resetPageNo 回到 pageNo 指定的初始页。未指定时回到第 1 页
      </div>
    </PanelGroup>
    <PanelGroup title="数据">
      <SwitchRow
        v-model="showLoading"
        label="加载状态"
      />
      <SwitchRow
        v-model="useRowKeyFn"
        label="rowKey 函数形式"
      />
      <div class="control-hint">首行 key：{{ rowKeyPreview }}</div>
      <ButtonGroup>
        <ui-button
          size="small"
          @click="handleInsertRow"
        >
          插入行
        </ui-button>
        <ui-button
          size="small"
          @click="handleRemoveRow"
        >
          删除行
        </ui-button>
        <ui-button
          size="small"
          @click="handleUpdateRow"
        >
          更新行
        </ui-button>
        <ui-button
          size="small"
          @click="handleSetDataSource"
        >
          setDataSource(10行)
        </ui-button>
        <ui-button
          size="small"
          @click="handleAppendRow"
        >
          insertRow(追加1行)
        </ui-button>
        <ui-button
          size="small"
          @click="handleResetDataSource"
        >
          resetDataSource
        </ui-button>
        <ui-button
          size="small"
          @click="handleViewDataSource"
        >
          查看 dataSource
        </ui-button>
        <ui-button
          size="small"
          @click="handleRemoveVirtualProperties"
        >
          清洗虚拟属性
        </ui-button>
      </ButtonGroup>
      <div class="control-hint">resetDataSource 清空表格数据和总数</div>
      <template v-if="dataActionMessage">
        <div
          class="control-hint"
          role="status"
        >
          {{ dataActionMessage }}
        </div>
      </template>
    </PanelGroup>
  </Layout>
</template>

<style scoped>
.w-full {
  width: 100%;
}

.mt-2px {
  margin-top: 2px;
}

.control-hint {
  align-self: stretch;
}
</style>
