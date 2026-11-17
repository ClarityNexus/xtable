<script setup>
import { usePanelState, usePlaygroundContext } from '../hooks/playground-key';
import Layout from './layout.vue';
import PanelGroup from './panel-group.vue';
import SwitchRow from './switch-row.vue';
import ButtonGroup from './button-group.vue';
import FieldBlock from './field-block.vue';

const pg = usePlaygroundContext();

const {
  useSelection,
  useSelectable,
  reserveSelection,
  selectOnIndeterminate,
  useRadio,
  useRadioSelectable,
  useRowSelection,
  useExpand,
  useStickyExpanded,
  useTableExpandable,
  highlightRow,
  cellFocus,
  selectableMode,
  radioSelectableMode,
  handleCheckAll,
  handleUncheckAll,
  handleGetChecked,
  handleClearSelection,
  handleToggleAllSelection,
  handleToggleRowSelection,
  handleSetCurrentRow,
  handleClearCurrentRow,
} = usePanelState(pg, [
  'useSelection',
  'useSelectable',
  'reserveSelection',
  'selectOnIndeterminate',
  'useRadio',
  'useRadioSelectable',
  'useRowSelection',
  'useExpand',
  'useStickyExpanded',
  'useTableExpandable',
  'highlightRow',
  'cellFocus',
  'selectableMode',
  'radioSelectableMode',
  'handleCheckAll',
  'handleUncheckAll',
  'handleGetChecked',
  'handleClearSelection',
  'handleToggleAllSelection',
  'handleToggleRowSelection',
  'handleSetCurrentRow',
  'handleClearCurrentRow',
]);
</script>

<template>
  <Layout title="选择与展开">
    <PanelGroup title="选择">
      <SwitchRow
        v-model="useSelection"
        label="多选 (selection)"
      />
      <template v-if="useSelection">
        <SwitchRow
          v-model="useSelectable"
          label="部分行可选 (selectable)"
        />
        <template v-if="useSelectable">
          <FieldBlock label="可选规则">
            <ui-select
              v-model="selectableMode"
              size="small"
              class="w-full"
            >
              <ui-option
                label="偶数行可选"
                value="even"
              />
              <ui-option
                label="奇数行可选"
                value="odd"
              />
              <ui-option
                label="仅前3行可选"
                value="first3"
              />
              <ui-option
                label="评分>=3可选"
                value="rating"
              />
            </ui-select>
          </FieldBlock>
        </template>
        <ButtonGroup>
          <ui-button
            size="small"
            @click="handleCheckAll"
          >
            全选
          </ui-button>
          <ui-button
            size="small"
            @click="handleUncheckAll"
          >
            全不选
          </ui-button>
          <ui-button
            size="small"
            @click="handleGetChecked"
          >
            查看选中
          </ui-button>
          <ui-button
            size="small"
            @click="handleClearSelection"
          >
            清除选中
          </ui-button>
          <ui-button
            size="small"
            @click="handleToggleAllSelection"
          >
            反选
          </ui-button>
          <ui-button
            size="small"
            @click="handleToggleRowSelection"
          >
            切换单行
          </ui-button>
        </ButtonGroup>
        <SwitchRow
          v-model="reserveSelection"
          label="保留选中 (reserveSelection)"
        />
        <SwitchRow
          v-model="selectOnIndeterminate"
          label="半选点击全选"
        />
      </template>

      <SwitchRow
        v-model="useRadio"
        label="单选框 (radio)"
      />
      <template v-if="useRadio">
        <SwitchRow
          v-model="useRadioSelectable"
          label="部分行不可选"
        />
        <template v-if="useRadioSelectable">
          <FieldBlock label="不可选规则">
            <ui-select
              v-model="radioSelectableMode"
              size="small"
              class="w-full"
            >
              <ui-option
                label="偶数行可选"
                value="even"
              />
              <ui-option
                label="奇数行可选"
                value="odd"
              />
              <ui-option
                label="仅前3行可选"
                value="first3"
              />
              <ui-option
                label="评分>=3可选"
                value="rating"
              />
            </ui-select>
          </FieldBlock>
        </template>
      </template>

      <SwitchRow
        v-model="useRowSelection"
        label="点击行选中 (rowSelection)"
      />
    </PanelGroup>
    <PanelGroup title="展开">
      <SwitchRow
        v-model="useExpand"
        label="行展开"
      />
      <template v-if="useExpand">
        <SwitchRow
          v-model="useStickyExpanded"
          label="粘性展开行"
        />
      </template>
      <SwitchRow
        v-model="useTableExpandable"
        label="表级 rowExpandable (每3行可展开)"
      />
    </PanelGroup>
    <PanelGroup title="当前行">
      <SwitchRow
        v-model="highlightRow"
        label="高亮当前行"
      />
      <SwitchRow
        v-model="cellFocus"
        label="单元格焦点"
      />
      <ButtonGroup>
        <ui-button
          size="small"
          @click="handleSetCurrentRow"
        >
          随机选中行
        </ui-button>
        <ui-button
          size="small"
          @click="handleClearCurrentRow"
        >
          取消选中
        </ui-button>
      </ButtonGroup>
    </PanelGroup>
  </Layout>
</template>

<style scoped>
.w-full {
  width: 100%;
  margin-top: 2px;
}
</style>
