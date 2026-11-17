<script setup>
import { ref, watch, onActivated, onDeactivated } from 'vue';
import { ClarityXTable } from '@clarity/xtable';
import { usePlaygroundContext } from '../hooks/playground-key';
import { useTableBindings } from '../hooks/use-table';

defineProps({
  /**
   * 传给表格的单元格条件格式规则，null 表示不提供规则
   * @type {Array<{
   *   field?: string,
   *   type?: '>'|'gt'|'greaterThan'|'>='|'gte'|'greaterThanOrEqual'|'<'|'lt'|'lessThan'|'<='|'lte'|'lessThanOrEqual'|'='|'=='|'eq'|'equal'|'!='|'neq'|'notEqual'|'between'|'contains'|'empty'|'notEmpty'|'duplicate'|'colorScale'|'dataBar'|'iconSet',
   *   op?: '>'|'gt'|'greaterThan'|'>='|'gte'|'greaterThanOrEqual'|'<'|'lt'|'lessThan'|'<='|'lte'|'lessThanOrEqual'|'='|'=='|'eq'|'equal'|'!='|'neq'|'notEqual'|'between'|'contains'|'empty'|'notEmpty'|'duplicate'|'colorScale'|'dataBar'|'iconSet',
   *   value?: *,
   *   min?: number,
   *   max?: number,
   *   style?: import('vue').CSSProperties,
   *   className?: string,
   *   minColor?: string,
   *   maxColor?: string,
   *   scheme?: string,
   *   color?: string,
   *   showValue?: boolean,
   *   icons?: string|Array<string>,
   *   thresholds?: Array<number>
   * }>|null}
   */
  cellRules: { type: Array, default: null },
  /** 是否启用查找，未指定时沿用共享表格配置 */
  find: { type: Boolean, default: undefined },
  /** 是否启用选区统计 */
  rangeStats: { type: Boolean, default: true },
  /** 是否启用选区填充 */
  rangeFill: { type: Boolean, default: true },
});

const pg = usePlaygroundContext();

const tableBindings = useTableBindings(pg);

const tableInstance = ref(null);

const slotPage = ref(1);

let active = true;

/**
 * 在自定义分页槽中切换页码，并让真实表格使用相同页码
 * @param {number} page - 目标页码，从 1 开始
 */
function changeSlotPage(page) {
  slotPage.value = page;
  tableInstance.value?.page(page);
}

watch(
  () => pg.usePaginationSlot,
  (enabled) => {
    if (enabled) changeSlotPage(1);
  },
);

/**
 * 保存本地表格实例，仅由激活的示例更新共享引用
 * @param {object|null} el - Vue 传入的表格组件实例或卸载标记
 */
function bindTable(el) {
  const previous = tableInstance.value;

  tableInstance.value = el;

  if (el && active) pg.bindTableRef(el);
  else if (!el && pg.tableRef === previous) pg.bindTableRef(null);
}

onActivated(() => {
  active = true;
  if (tableInstance.value) pg.bindTableRef(tableInstance.value);
});

onDeactivated(() => {
  active = false;

  if (pg.tableRef === tableInstance.value) pg.bindTableRef(null);
});
</script>

<template>
  <ClarityXTable
    :ref="bindTable"
    v-bind="tableBindings"
    :cell-rules="cellRules"
    :find="find ?? tableBindings.find"
    :range-stats="rangeStats"
    :range-fill="rangeFill"
  >
    <template
      v-if="pg.useHeaderSlots"
      #header
    >
      <div class="playground-slot-header">
        <span>表格上方自定义区域 (header slot)</span>
        <ui-button
          size="small"
          @click="console.log('header slot button clicked')"
        >
          按钮
        </ui-button>
      </div>
    </template>

    <template
      v-if="pg.useEmptySlot"
      #empty
    >
      <div class="playground-custom-empty">
        <p>自定义空数据展示</p>
        <p class="playground-custom-empty-sub">当前没有数据，请添加数据</p>
      </div>
    </template>

    <template
      v-if="pg.useLoadingSlot"
      #loading
    >
      <div class="playground-custom-loading">
        <ui-icon name="loading" />
        <span>自定义加载中...</span>
      </div>
    </template>

    <template
      v-if="pg.useAppendSlot"
      #append
    >
      <div class="playground-slot-append">可以放批量操作按钮等</div>
    </template>

    <template
      v-if="pg.usePaginationSlot"
      #pagination
    >
      <div class="playground-custom-pager">
        <ui-button
          size="small"
          :disabled="slotPage <= 1 || pg.showLoading"
          @click="changeSlotPage(slotPage - 1)"
        >
          上一页
        </ui-button>
        <span class="playground-custom-pager-info">
          自定义分页器 (pagination slot)，第 {{ slotPage }} 页
        </span>
        <ui-button
          size="small"
          :disabled="
            slotPage * 10 >= (tableInstance?.dataSource?.data?.length ?? 0) ||
            pg.showLoading
          "
          @click="changeSlotPage(slotPage + 1)"
        >
          下一页
        </ui-button>
      </div>
    </template>

    <template
      v-if="pg.useFooterSlot"
      #footer
    >
      <div class="playground-slot-footer">
        <span>表格底部区域 (footer slot)</span>
      </div>
    </template>
  </ClarityXTable>
</template>
