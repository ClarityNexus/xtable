<script setup>
import { usePanelState, usePlaygroundContext } from '../hooks/playground-key';
import Layout from './layout.vue';
import PanelGroup from './panel-group.vue';
import SwitchRow from './switch-row.vue';
import ButtonGroup from './button-group.vue';
import FieldBlock from './field-block.vue';

const pg = usePlaygroundContext();

const {
  useRemoteSortFilter,
  showCustomFilterMenu,
  useFnFilterCol,
  useModelFilter,
  useSortOrders,
  handleClearSort,
  handleClearFilter,
  handleSortByProp,
  handleApplyFilter,
  handleDumpColumns,
  handleResetAll,
  useFilterIconPopoverProps,
  paginationBehaviorOnFilter,
  handleGetFilteredSortedData,
  remoteMessage,
} = usePanelState(pg, [
  'useRemoteSortFilter',
  'showCustomFilterMenu',
  'useFnFilterCol',
  'useModelFilter',
  'useSortOrders',
  'handleClearSort',
  'handleClearFilter',
  'handleSortByProp',
  'handleApplyFilter',
  'handleDumpColumns',
  'handleResetAll',
  'useFilterIconPopoverProps',
  'paginationBehaviorOnFilter',
  'handleGetFilteredSortedData',
  'remoteMessage',
]);

/**
 * 启用分页并关闭无限滚动与自定义空态，使过滤后的分页行为可见
 */
function onFilterPageBehavior() {
  pg.showPager = true;
  pg.useInfiniteScroll = false;
  pg.useEmptySlot = false;
}
</script>

<template>
  <Layout title="排序与筛选">
    <PanelGroup title="排序">
      <SwitchRow
        v-model="useRemoteSortFilter"
        label="远程模式 (remote)"
      />
      <div
        v-if="remoteMessage"
        class="control-hint"
      >
        {{ remoteMessage }}
      </div>
      <SwitchRow
        v-model="useSortOrders"
        label="受控 sortOrders"
      />
      <div
        v-if="useSortOrders"
        class="control-hint"
      >
        打开后销量立即按降序排列，表头出现降序箭头。再点击表头会写回 sortOrders
      </div>
      <ButtonGroup>
        <ui-button
          size="small"
          @click="handleClearSort"
        >
          清除排序
        </ui-button>
        <ui-button
          size="small"
          @click="handleSortByProp"
        >
          编程排序(salesQty desc)
        </ui-button>
      </ButtonGroup>
    </PanelGroup>
    <PanelGroup title="筛选">
      <SwitchRow
        v-model="showCustomFilterMenu"
        label="自定义筛选列图标"
      />
      <SwitchRow
        v-model="useFnFilterCol"
        label="函数式过滤列 (阻断 Worker)"
      />
      <div
        v-if="useFnFilterCol"
        class="control-hint"
      >
        品类列已注入函数式 filter 并下发受控值；数据量 ≥ 5000 时将阻断
        Worker、触发 workerFallback（见控制台日志）
      </div>
      <SwitchRow
        v-model="useModelFilter"
        label="受控 filterOptionValues (model)"
      />
      <div
        v-if="useModelFilter"
        class="control-hint"
      >
        只保留型号 M-1000
      </div>

      <ButtonGroup>
        <ui-button
          size="small"
          @click="handleClearFilter"
        >
          清除筛选
        </ui-button>
        <ui-button
          size="small"
          @click="handleApplyFilter"
        >
          编程筛选(category=数码)
        </ui-button>
        <ui-button
          size="small"
          @click="handleGetFilteredSortedData"
        >
          获取过滤排序数据
        </ui-button>
      </ButtonGroup>
      <SwitchRow
        v-model="useFilterIconPopoverProps"
        label="filterIconPopoverProps"
      />
      <div
        v-if="useFilterIconPopoverProps"
        class="control-hint"
      >
        打开品类或运输的筛选，弹层出现在图标右侧，宽 320，并带蓝色描边
      </div>
      <FieldBlock label="筛选后页码">
        <ui-select
          v-model="paginationBehaviorOnFilter"
          size="small"
          class="w-full"
          @update:model-value="onFilterPageBehavior"
        >
          <ui-option
            label="保持当前页 (current)"
            value="current"
          />
          <ui-option
            label="回到第一页 (first)"
            value="first"
          />
        </ui-select>
      </FieldBlock>
    </PanelGroup>
    <PanelGroup title="操作">
      <ButtonGroup>
        <ui-button
          size="small"
          @click="handleDumpColumns"
        >
          查看列
        </ui-button>
        <ui-button
          size="small"
          @click="handleResetAll"
        >
          重置全部
        </ui-button>
      </ButtonGroup>
    </PanelGroup>
  </Layout>
</template>

<style scoped>
.control-hint {
  margin-bottom: 8px;
  font-size: 12px;
  color: rgb(144 147 153);
}

.w-full {
  width: 100%;
  margin-top: 2px;
}
</style>
