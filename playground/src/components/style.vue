<script setup>
import { usePanelState, usePlaygroundContext } from '../hooks/playground-key';
import Layout from './layout.vue';
import PanelGroup from './panel-group.vue';
import SwitchRow from './switch-row.vue';
import FieldBlock from './field-block.vue';

const pg = usePlaygroundContext();

const {
  tableSize,
  tableTheme,
  showBorder,
  showStripe,
  showHeader,
  showOverflowTooltip,
  showHeaderOverflowTooltip,
  tooltipEffect,
  cellEmptyText,
  fixedTableHeight,
  demoMinHeight,
  flexHeight,
  reverseHScrollbar,
  scrollbarAlwaysOn,
  useGlobalFormatter,
  globalFormatterVal,
  useTooltipOptions,
  tooltipPlacement,
  tableLayoutMode,
  demoMaxHeight,
  computedTableLayout,
  useRowClass,
  useCellClass,
  useRowStyle,
  useRowProps,
  useCellStyle,
  useCellProps,
  useHeaderRowStyle,
  useHeaderCellStyle,
  useHeaderCellClass,
  useHeaderRowClass,
} = usePanelState(pg, [
  'tableSize',
  'tableTheme',
  'showBorder',
  'showStripe',
  'showHeader',
  'showOverflowTooltip',
  'showHeaderOverflowTooltip',
  'tooltipEffect',
  'cellEmptyText',
  'fixedTableHeight',
  'demoMinHeight',
  'flexHeight',
  'reverseHScrollbar',
  'scrollbarAlwaysOn',
  'useGlobalFormatter',
  'globalFormatterVal',
  'useTooltipOptions',
  'tooltipPlacement',
  'tableLayoutMode',
  'demoMaxHeight',
  'computedTableLayout',
  'useRowClass',
  'useCellClass',
  'useRowStyle',
  'useRowProps',
  'useCellStyle',
  'useCellProps',
  'useHeaderRowStyle',
  'useHeaderCellStyle',
  'useHeaderCellClass',
  'useHeaderRowClass',
]);
</script>

<template>
  <Layout title="样式">
    <PanelGroup title="外观">
      <FieldBlock label="主题">
        <ui-select
          v-model="tableTheme"
          size="small"
          class="w-full"
        >
          <ui-option
            label="默认"
            value="default"
          />
          <ui-option
            label="电子表格"
            value="spreadsheet"
          />
        </ui-select>
      </FieldBlock>

      <FieldBlock label="尺寸">
        <ui-select
          v-model="tableSize"
          size="small"
          class="w-full"
        >
          <ui-option
            label="默认"
            value="default"
          />
          <ui-option
            label="紧凑"
            value="small"
          />
          <ui-option
            label="宽松"
            value="large"
          />
        </ui-select>
      </FieldBlock>

      <SwitchRow
        v-model="showBorder"
        label="边框"
      />
      <SwitchRow
        v-model="showStripe"
        label="斑马纹"
      />
      <SwitchRow
        v-model="showHeader"
        label="显示表头"
      />
      <SwitchRow
        v-model="showOverflowTooltip"
        label="溢出 tooltip (表体)"
      />
      <SwitchRow
        v-model="showHeaderOverflowTooltip"
        label="溢出省略 (表头)"
      />

      <SwitchRow
        v-model="useTooltipOptions"
        label="tooltipOptions"
      />
      <FieldBlock
        v-if="useTooltipOptions"
        label="tooltip 方向"
      >
        <ui-select
          v-model="tooltipPlacement"
          size="small"
          class="w-full"
        >
          <ui-option
            label="top"
            value="top"
          />
          <ui-option
            label="bottom"
            value="bottom"
          />
          <ui-option
            label="left"
            value="left"
          />
          <ui-option
            label="right"
            value="right"
          />
        </ui-select>
        <div class="control-hint">
          产品名称列变窄并带「提示在{{
            tooltipPlacement
          }}」。悬停溢出文字可看到弹出方向
        </div>
      </FieldBlock>

      <FieldBlock label="tooltip 主题">
        <ui-select
          v-model="tooltipEffect"
          size="small"
          class="w-full"
        >
          <ui-option
            label="深色 (dark)"
            value="dark"
          />
          <ui-option
            label="浅色 (light)"
            value="light"
          />
        </ui-select>
      </FieldBlock>

      <FieldBlock label="空值占位">
        <ui-input
          v-model="cellEmptyText"
          size="small"
          class="w-full"
        />
        <div class="control-hint">
          每 6 行有一个空型号，这里的文字会替换这些空单元格
        </div>
      </FieldBlock>

      <FieldBlock
        label="固定高度"
        detail="height"
      >
        <ui-input
          v-model="fixedTableHeight"
          size="small"
          class="w-full"
          placeholder="例如: 400px"
        />
      </FieldBlock>

      <FieldBlock
        label="最小高度"
        detail="minHeight"
      >
        <ui-input
          v-model="demoMinHeight"
          size="small"
          class="w-full"
          placeholder="例如: 300px"
        />
      </FieldBlock>

      <FieldBlock
        label="最大高度"
        detail="maxHeight"
      >
        <ui-input
          v-model="demoMaxHeight"
          size="small"
          class="w-full"
          placeholder="例如: 240px"
        />
      </FieldBlock>

      <SwitchRow
        v-model="flexHeight"
        label="flex 自适应"
      />
      <SwitchRow
        v-model="reverseHScrollbar"
        label="反向滚动条 (置顶)"
      />
      <SwitchRow
        v-model="scrollbarAlwaysOn"
        label="始终显示滚动条"
      />
    </PanelGroup>
    <PanelGroup title="布局">
      <FieldBlock label="tableLayout">
        <ui-select
          v-model="tableLayoutMode"
          size="small"
          class="w-full"
        >
          <ui-option
            label="fixed"
            value="fixed"
          />
          <ui-option
            label="auto"
            value="auto"
          />
        </ui-select>
        <div class="control-hint">
          当前生效：{{ computedTableLayout }}。虚拟滚动开启时强制 fixed
        </div>
      </FieldBlock>
    </PanelGroup>
    <PanelGroup title="内容格式">
      <SwitchRow
        v-model="useGlobalFormatter"
        label="全局 formatter"
      />
      <template v-if="useGlobalFormatter">
        <FieldBlock label="formatter 表达式">
          <ui-input
            v-model="globalFormatterVal"
            size="small"
            class="w-full"
            placeholder="后缀字符串，如: (格式化)"
          />
        </FieldBlock>
      </template>
    </PanelGroup>
    <PanelGroup title="行与单元格">
      <SwitchRow
        v-model="useRowClass"
        label="行 className (评分着色)"
      />
      <SwitchRow
        v-model="useCellClass"
        label="单元格 className (低分/高销量)"
      />
      <SwitchRow
        v-model="useRowStyle"
        label="行 style (隔行变色)"
      />
      <SwitchRow
        v-model="useRowProps"
        label="行 props (data-row-level)"
      />
      <SwitchRow
        v-model="useCellStyle"
        label="单元格 style (评分着色)"
      />
      <SwitchRow
        v-model="useCellProps"
        label="单元格 props"
      />
      <SwitchRow
        v-model="useHeaderRowStyle"
        label="表头行 style"
      />
      <SwitchRow
        v-model="useHeaderCellStyle"
        label="表头单元格 style"
      />
      <SwitchRow
        v-model="useHeaderCellClass"
        label="表头单元格 className"
      />
      <SwitchRow
        v-model="useHeaderRowClass"
        label="表头行 className"
      />
    </PanelGroup>
  </Layout>
</template>

<style scoped>
.w-full {
  width: 100%;
  margin-top: 2px;
}

.control-hint {
  font-size: 12px;
  color: rgb(144 147 153);
}
</style>
