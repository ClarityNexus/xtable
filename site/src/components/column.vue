<script setup>
import { watch } from 'vue';
import { usePanelState, useSiteContext } from '../hooks/site-key';
import Layout from './layout.vue';
import PanelGroup from './panel-group.vue';
import SwitchRow from './switch-row.vue';
import FieldBlock from './field-block.vue';

const pg = useSiteContext();

const {
  useFixedColumns,
  useMultiHeader,
  useConditionalCol,
  useSortOrderCol,
  useCustomNextSortOrderCol,
  useFilterModeCol,
  useRenderHeaderCol,
  useRenderSorterCol,
  useOptionLabel,
  useJoinSeparator,
  useColumnReadonly,
  useEllipsis,
  useColumnCellProps,
  useColumnColSpan,
  useColumnRowSpan,
  useMaxWidthCol,
  useIndexAutoWidth,
  useImportanceSorter,
  useSortByCol,
  useSortMethodCol,
  useFilterFnColDynamic,
  sortOrdersVal,
  filterModeVal,
  joinSeparatorVal,
  ellipsisLineClamp,
  ellipsisSuffixCount,
  demoIndexOffset,
} = usePanelState(pg, [
  'useFixedColumns',
  'useMultiHeader',
  'useConditionalCol',
  'useSortOrderCol',
  'useCustomNextSortOrderCol',
  'useFilterModeCol',
  'useRenderHeaderCol',
  'useRenderSorterCol',
  'useOptionLabel',
  'useJoinSeparator',
  'useColumnReadonly',
  'useEllipsis',
  'useColumnCellProps',
  'useColumnColSpan',
  'useColumnRowSpan',
  'useMaxWidthCol',
  'useIndexAutoWidth',
  'useImportanceSorter',
  'useSortByCol',
  'useSortMethodCol',
  'useFilterFnColDynamic',
  'sortOrdersVal',
  'filterModeVal',
  'joinSeparatorVal',
  'ellipsisLineClamp',
  'ellipsisSuffixCount',
  'demoIndexOffset',
]);

watch(useSortOrderCol, (enabled) => {
  if (enabled && !sortOrdersVal.value.rating) {
    sortOrdersVal.value = { ...sortOrdersVal.value, rating: 'ascending' };
  }
});
</script>

<template>
  <Layout title="列配置">
    <PanelGroup title="结构">
      <SwitchRow
        v-model="useFixedColumns"
        label="固定列 (左/右)"
      />
      <div
        v-if="useFixedColumns"
        class="control-hint"
      >
        产品名称固定在左侧，并在状态列之后追加一列右固定。状态列默认就固定在右侧
      </div>
      <SwitchRow
        v-model="useMultiHeader"
        label="多级表头"
      />
      <SwitchRow
        v-model="useConditionalCol"
        label="条件显示列 (vIf)"
      />
      <FieldBlock label="序号列偏移 (index)">
        <ui-input-number
          v-model="demoIndexOffset"
          :min="0"
          :max="100"
          size="small"
          class="w-full"
        />
      </FieldBlock>
      <SwitchRow
        v-model="useIndexAutoWidth"
        label="序号列按最大序号自适应宽度"
      />
      <template v-if="useIndexAutoWidth">
        <div class="control-hint">
          去掉固定 52px，按当前页最大序号位数估算列宽
        </div>
      </template>
    </PanelGroup>
    <PanelGroup title="排序">
      <SwitchRow
        v-model="useSortOrderCol"
        label="sortOrder 受控列"
      />
      <template v-if="useSortOrderCol">
        <FieldBlock label="sortOrdersVal.rating">
          <ui-select
            v-model="sortOrdersVal.rating"
            size="small"
            class="w-full"
          >
            <ui-option
              label="ascending"
              value="ascending"
            />
            <ui-option
              label="descending"
              value="descending"
            />
          </ui-select>
        </FieldBlock>
      </template>

      <SwitchRow
        v-model="useCustomNextSortOrderCol"
        label="customNextSortOrder"
      />
      <div
        v-if="useCustomNextSortOrderCol"
        class="control-hint"
      >
        市场份额列只在降序和升序之间切换，第一次点击直接降序
      </div>
      <SwitchRow
        v-model="useRenderSorterCol"
        label="renderSorter 自定义排序"
      />
      <SwitchRow
        v-model="useImportanceSorter"
        label="importance 多列排序 (salesQty/库存)"
      />
      <div
        v-if="useImportanceSorter"
        class="control-hint"
      >
        销量按 200
        分档作为主排序，同一档内按库存从高到低。两个表头都会出现降序箭头
      </div>
      <SwitchRow
        v-model="useSortByCol"
        label="sortBy 自定义排序字段 (rating)"
      />
      <SwitchRow
        v-model="useSortMethodCol"
        label="sortMethod 自定义比较器 (marketShare)"
      />
    </PanelGroup>
    <PanelGroup title="筛选">
      <SwitchRow
        v-model="useFilterModeCol"
        label="filterMode (and/or)"
      />
      <template v-if="useFilterModeCol">
        <div class="control-hint">
          已预选公路和铁路。or 保留这两种运输，and
          要求同一单元格同时包含两者，结果为空
        </div>
        <FieldBlock label="filterMode">
          <ui-select
            v-model="filterModeVal"
            size="small"
            class="w-full"
          >
            <ui-option
              label="or (默认)"
              value="or"
            />
            <ui-option
              label="and"
              value="and"
            />
          </ui-select>
        </FieldBlock>
      </template>
      <SwitchRow
        v-model="useFilterFnColDynamic"
        label="动态 filter/filterMethod (物流)"
      />
    </PanelGroup>
    <PanelGroup title="单元格">
      <SwitchRow
        v-model="useRenderHeaderCol"
        label="renderHeader 自定义表头"
      />
      <SwitchRow
        v-model="useOptionLabel"
        label="optionLabel+options 枚举"
      />
      <div
        v-if="useOptionLabel"
        class="control-hint"
      >
        品类由「家电」变为「家电·枚举」
      </div>
      <SwitchRow
        v-model="useJoinSeparator"
        label="joinSeparator 分隔符"
      />
      <template v-if="useJoinSeparator">
        <FieldBlock label="分隔符">
          <ui-input
            v-model="joinSeparatorVal"
            size="small"
            class="w-full"
          />
        </FieldBlock>
      </template>

      <SwitchRow
        v-model="useColumnReadonly"
        label="列级 readonly (planQty)"
      />
      <SwitchRow
        v-model="useEllipsis"
        label="ellipsis 文本省略"
      />
      <template v-if="useEllipsis">
        <FieldBlock label="lineClamp">
          <ui-input-number
            v-model="ellipsisLineClamp"
            :min="1"
            :max="5"
            size="small"
            class="w-full"
          />
        </FieldBlock>
        <FieldBlock
          label="suffixCount"
          detail="保留尾部字符数，>0 时走测量截断"
        >
          <ui-input-number
            v-model="ellipsisSuffixCount"
            :min="0"
            :max="20"
            size="small"
            class="w-full"
          />
        </FieldBlock>
        <div
          v-if="ellipsisSuffixCount > 0"
          class="control-hint"
        >
          看「产品名称」每 12
          行一条超长样本（虚拟滚动精简数据也保留）：中间省略、尾部保留
        </div>
      </template>

      <SwitchRow
        v-model="useColumnCellProps"
        label="列级 cellProps"
      />
      <SwitchRow
        v-model="useColumnColSpan"
        label="列级 colSpan"
      />
      <SwitchRow
        v-model="useColumnRowSpan"
        label="列级 rowSpan"
      />
      <SwitchRow
        v-model="useMaxWidthCol"
        label="maxWidth (model列)"
      />
      <div
        v-if="useMaxWidthCol"
        class="control-hint"
      >
        型号列配置宽度 220，maxWidth 64，实际列宽被压到 64 并出现省略
      </div>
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
