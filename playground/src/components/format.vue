<script setup>
import { ref, computed } from 'vue';
import { ClarityXTable } from '@clarity/xtable';
import { usePlaygroundContext } from '../hooks/playground-key';
import Layout from './layout.vue';
import PanelGroup from './panel-group.vue';
import ButtonGroup from './button-group.vue';
import SwitchRow from './switch-row.vue';
import FieldBlock from './field-block.vue';

const pg = usePlaygroundContext();

/**
 * 使用原始数值展示以演示条件格式叠加的产品列
 * @type {object[]}
 */
const columns = [
  { prop: 'name', label: '产品名称', minWidth: 160, flex: 2 },
  { prop: 'salesQty', label: '销量', minWidth: 100, flex: 1 },
  { prop: 'rating', label: '评分', minWidth: 100, flex: 1 },
  { prop: 'marketShare', label: '市场份额%', minWidth: 120, flex: 1 },
  { prop: 'inventoryTotal', label: '库存', minWidth: 100, flex: 1 },
];

const targetColumn = ref('salesQty');

const colorScaleEnabled = ref(true);

const colorScheme = ref('greenYellowRed');

const dataBarEnabled = ref(false);

const dataBarColor = ref('#409eff');

const iconSetEnabled = ref(false);

const iconSetType = ref('arrows');

const columnOptions = [
  { value: 'salesQty', label: '销量' },
  { value: 'rating', label: '评分' },
  { value: 'marketShare', label: '市场份额' },
  { value: 'inventoryTotal', label: '库存' },
];

const colorSchemes = [
  { value: 'greenYellowRed', label: '绿-黄-红 (三色)' },
  { value: 'redYellowGreen', label: '红-黄-绿 (三色)' },
  { value: 'blueWhiteRed', label: '蓝-白-红 (三色)' },
  { value: 'whiteGreen', label: '白-绿 (双色)' },
  { value: 'whiteRed', label: '白-红 (双色)' },
];

const iconSetTypes = [
  { value: 'arrows', label: '箭头' },
  { value: 'flags', label: '旗帜' },
  { value: 'circles', label: '圆形' },
  { value: 'symbols', label: '符号' },
];

const barColors = [
  { value: '#409eff', label: '蓝色' },
  { value: '#67c23a', label: '绿色' },
  { value: '#e6a23c', label: '橙色' },
  { value: '#f56c6c', label: '红色' },
];

/**
 * 根据目标列与色阶、数据条、图标开关生成的待应用规则
 * @type {object}
 */
const cellRules = computed(() => {
  const rules = [];

  if (colorScaleEnabled.value) {
    rules.push({
      type: 'colorScale',
      field: targetColumn.value,
      scheme: colorScheme.value,
    });
  }

  if (dataBarEnabled.value) {
    rules.push({
      type: 'dataBar',
      field: targetColumn.value,
      color: dataBarColor.value,
      showValue: true,
    });
  }

  if (iconSetEnabled.value) {
    rules.push({
      type: 'iconSet',
      field: targetColumn.value,
      icons: iconSetType.value,
      thresholds: [0.33, 0.67],
    });
  }

  return rules;
});

const appliedRules = ref(cellRules.value);

const hasPendingChanges = computed(
  () => JSON.stringify(cellRules.value) !== JSON.stringify(appliedRules.value),
);

/**
 * 将当前编辑的条件格式规则应用到示例表格
 */
function applyFormat() {
  appliedRules.value = cellRules.value;
}

/**
 * 关闭全部条件格式开关并清空已应用规则
 */
function clearFormat() {
  colorScaleEnabled.value = false;
  dataBarEnabled.value = false;
  iconSetEnabled.value = false;
  appliedRules.value = [];
}

/**
 * 应用仅使用红黄绿色阶的低值高亮预设
 */
function applyPresetLow() {
  colorScaleEnabled.value = true;
  colorScheme.value = 'redYellowGreen';
  dataBarEnabled.value = false;
  iconSetEnabled.value = false;
  applyFormat();
}

/**
 * 应用仅使用绿色数据条的比较预设
 */
function applyPresetBar() {
  colorScaleEnabled.value = false;
  dataBarEnabled.value = true;
  dataBarColor.value = '#67c23a';
  iconSetEnabled.value = false;
  applyFormat();
}

defineExpose({
  appliedRules,
  applyFormat,
  applyPresetBar,
  applyPresetLow,
  clearFormat,
  colorScaleEnabled,
  colorScheme,
  columns,
  dataBarColor,
  dataBarEnabled,
  hasPendingChanges,
  iconSetEnabled,
  iconSetType,
  pg,
  targetColumn,
});
</script>

<template>
  <Layout title="条件格式">
    <template #table>
      <ClarityXTable
        row-key="id"
        :data="pg.displayData"
        :columns="columns"
        :cell-rules="appliedRules"
        :pager="false"
        flex-height
      />
    </template>
    <PanelGroup title="目标列">
      <FieldBlock label="应用列">
        <ui-select-v2
          v-model="targetColumn"
          size="small"
          class="w-full"
          :options="columnOptions"
        />
      </FieldBlock>
    </PanelGroup>
    <PanelGroup title="色阶 (ColorScale)">
      <SwitchRow
        v-model="colorScaleEnabled"
        label="启用色阶"
      />
      <FieldBlock label="配色方案">
        <ui-select-v2
          v-model="colorScheme"
          size="small"
          class="w-full"
          :disabled="!colorScaleEnabled"
          :options="colorSchemes"
        />
      </FieldBlock>
      <div class="control-hint">
        根据数值大小自动映射背景色，支持双色和三色渐变
      </div>
    </PanelGroup>
    <PanelGroup title="数据条 (DataBar)">
      <SwitchRow
        v-model="dataBarEnabled"
        label="启用数据条"
      />
      <FieldBlock label="条形颜色">
        <ui-select-v2
          v-model="dataBarColor"
          size="small"
          class="w-full"
          :disabled="!dataBarEnabled"
          :options="barColors"
        />
      </FieldBlock>
      <div class="control-hint">
        按列内最小值到最大值归一化，最小值为 0%，最大值为 100%，不是占总量的比例
      </div>
    </PanelGroup>
    <PanelGroup title="图标集 (IconSet)">
      <SwitchRow
        v-model="iconSetEnabled"
        label="启用图标集"
      />
      <FieldBlock label="图标类型">
        <ui-select-v2
          v-model="iconSetType"
          size="small"
          class="w-full"
          :disabled="!iconSetEnabled"
          :options="iconSetTypes"
        />
      </FieldBlock>
      <div class="control-hint">
        按列内数值区间的 33%、67% 分段显示图标，不是百分位排名
      </div>
    </PanelGroup>
    <PanelGroup title="预设方案">
      <ButtonGroup>
        <ui-button
          size="small"
          @click="applyPresetLow"
        >
          高亮低值 (红-绿)
        </ui-button>
        <ui-button
          size="small"
          @click="applyPresetBar"
        >
          数据条对比
        </ui-button>
      </ButtonGroup>
    </PanelGroup>
    <PanelGroup title="操作">
      <div
        class="control-hint"
        role="status"
      >
        {{
          hasPendingChanges ? '设置已修改，请点击应用格式' : '当前设置已应用'
        }}
      </div>
      <ButtonGroup>
        <ui-button
          size="small"
          @click="applyFormat"
        >
          应用格式
        </ui-button>
        <ui-button
          size="small"
          @click="clearFormat"
        >
          清除格式
        </ui-button>
      </ButtonGroup>
    </PanelGroup>
    <PanelGroup title="API 说明">
      <div class="control-hint">
        <p>ConditionalFormatPlugin 提供：</p>
        <ul>
          <li>
            <code>cellRules</code>
            prop - 设置条件格式规则，使用 field 指定目标列
          </li>
          <li>
            <code>computeFormatStats(rows, columns, rules)</code>
            - 获取列统计 (min/max/counts)
          </li>
          <li>规则类型：colorScale / dataBar / iconSet</li>
          <li>
            透视表支持：
            <code>pivotCellRules</code>
            prop
          </li>
        </ul>
        <p style="margin-top: 8px">多种规则可叠加应用到同一列</p>
        <p>本例使用原始数值列，避免自定义 render 覆盖数据条和图标内容。</p>
      </div>
    </PanelGroup>
  </Layout>
</template>

<style scoped>
.w-full {
  width: 100%;
}

.control-hint {
  font-size: 12px;
  color: rgb(144 147 153);
}

.control-hint ul {
  padding: 0;
  margin: 8px 0 0 16px;
}

.control-hint li {
  margin: 4px 0;
}

.control-hint code {
  padding: 2px 6px;
  font-family: monospace;
  background: var(--site-bg-soft, rgb(245 247 250));
  border-radius: 3px;
}
</style>
