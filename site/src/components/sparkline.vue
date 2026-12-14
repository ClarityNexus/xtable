<script setup>
import { computed, ref } from 'vue';
import { ClarityXTable } from '@claritynexus/xtable';
import Layout from './layout.vue';
import PanelGroup from './panel-group.vue';
import SwitchRow from './switch-row.vue';
import FieldBlock from './field-block.vue';

const sparklineType = ref('bar');

const targetColumn = ref('trend');

const sparklineHeight = ref(32);

const showSparkline = ref(true);

const useFixedDomain = ref(false);

const domainMin = ref(-20);

const domainMax = ref(50);

const customAriaLabel = ref('');

const showMarkers = ref(false);

const lineWidth = ref(1.75);

const customColor = ref('');

const markerColor = ref('');

const positiveColor = ref('');

const negativeColor = ref('');

const showRefLine = ref(false);

const refLineValue = ref(0);

const fillOpacity = ref(0.15);

const typeOptions = [
  { value: 'bar', label: '柱状图' },
  { value: 'line', label: '折线图' },
  { value: 'area', label: '面积图' },
  { value: 'hbar', label: '横向柱图' },
  { value: 'winloss', label: '胜负图' },
  { value: 'pie', label: '饼图' },
  { value: 'bullet', label: '子弹图' },
];

const columnOptions = [
  { value: 'trend', label: '趋势数据' },
  { value: 'monthlySales', label: '月度销量' },
];

/** 迷你图边界样例，覆盖缺失值、单点、无效值、正负混合、常量与极端值 */
const baseSamples = [
  {
    id: 1,
    name: '正常趋势',
    trend: [12, 19, 15, 25, 22, 30, 28, 35, 40, 38],
    monthlySales: [100, 120, 115, 140, 135, 160, 155, 180, 200, 195, 210, 220],
  },
  {
    id: 2,
    name: '含缺失值(gap)',
    trend: [8, null, 10, undefined, NaN, 14, 20, null, 19, 25],
    monthlySales: [
      80,
      null,
      90,
      undefined,
      125,
      115,
      140,
      null,
      135,
      160,
      170,
      180,
    ],
  },
  {
    id: 3,
    name: '单点数据',
    trend: [42],
    monthlySales: [150],
  },
  {
    id: 4,
    name: '全无效(空占位)',
    trend: [null, undefined, NaN],
    monthlySales: [],
  },
  {
    id: 5,
    name: '混合正负',
    trend: [-15, -8, 0, 5, 12, -3, 8, 20, -10, 15],
    monthlySales: [-50, -20, 0, 30, 60, -10, 40, 80, -30, 70],
  },
  {
    id: 6,
    name: '常量值',
    trend: [10, 10, 10, 10, 10, 10, 10, 10],
    monthlySales: [100, 100, 100, 100, 100, 100, 100, 100],
  },
  {
    id: 7,
    name: '极端值',
    trend: [-1e6, 0, 1e6],
    monthlySales: [-999999, 0, 999999],
  },
];

const extraRows = Array.from({ length: 30 }, (_, i) => ({
  id: 8 + i,
  name: `扩展行 ${i + 1}`,
  trend: Array.from({ length: 10 }, () => Math.round(Math.random() * 40 - 10)),
  monthlySales: Array.from({ length: 12 }, () =>
    Math.round(Math.random() * 200),
  ),
}));

/** 组合边界样例与随机扩展行，供迷你图及滚动效果演示 */
const sampleData = [...baseSamples, ...extraRows];

/** 随控件派生的列配置，仅对目标列应用图形类型、数值域、配色和参考线 */
const columns = computed(() => [
  { prop: 'name', label: '产品名称', width: 120 },
  ...columnOptions.map(({ value, label }) => ({
    prop: value,
    label,
    minWidth: 220,
    flex: 1,
    /**
     * 将迷你图原始数组序列化为单元格文本
     * @param {object} _row 当前产品行，此回调不读取
     * @param {object} _column 当前列配置，此回调不读取
     * @param {(number|null|undefined)[]} cellValue 原始迷你图数据数组
     * @returns {string} JSON 数组文本，非有限数值与缺失项显示为 null
     */
    formatter: (_row, _column, cellValue) => JSON.stringify(cellValue),
    sparkline:
      showSparkline.value && targetColumn.value === value
        ? {
            variant: sparklineType.value,
            width: 196,
            height: sparklineHeight.value,
            ...(useFixedDomain.value
              ? { domain: [domainMin.value, domainMax.value] }
              : {}),
            ...(customAriaLabel.value
              ? { ariaLabel: customAriaLabel.value }
              : {}),
            ...(showMarkers.value ? { showMarkers: true } : {}),
            ...(sparklineType.value === 'line' || sparklineType.value === 'area'
              ? { lineWidth: lineWidth.value }
              : {}),
            ...(customColor.value ? { color: customColor.value } : {}),
            ...(markerColor.value ? { markerColor: markerColor.value } : {}),
            ...(positiveColor.value
              ? { positiveColor: positiveColor.value }
              : {}),
            ...(negativeColor.value
              ? { negativeColor: negativeColor.value }
              : {}),
            ...(showRefLine.value
              ? { referenceLines: [refLineValue.value] }
              : {}),
            ...(sparklineType.value === 'area'
              ? { fillOpacity: fillOpacity.value }
              : {}),
          }
        : false,
  })),
]);

defineExpose({
  columns,
  sampleData,
  showSparkline,
  sparklineHeight,
  sparklineType,
  targetColumn,
});
</script>

<template>
  <Layout title="迷你图">
    <template #table>
      <ClarityXTable
        row-key="id"
        :data="sampleData"
        :columns="columns"
        :pager="false"
        flex-height
        :frozen-columns="1"
      />
    </template>
    <PanelGroup title="迷你图设置">
      <SwitchRow
        v-model="showSparkline"
        label="显示迷你图"
      />
      <FieldBlock label="图表类型">
        <ui-select-v2
          v-model="sparklineType"
          size="small"
          class="w-full"
          :options="typeOptions"
        />
      </FieldBlock>
      <FieldBlock label="目标列">
        <ui-select-v2
          v-model="targetColumn"
          size="small"
          class="w-full"
          :options="columnOptions"
        />
      </FieldBlock>
      <FieldBlock label="高度 (px)">
        <ui-input-number
          v-model="sparklineHeight"
          :min="16"
          :max="48"
          size="small"
          class="w-full"
        />
      </FieldBlock>
      <SwitchRow
        v-model="useFixedDomain"
        label="固定值域 (domain)"
      />
      <template v-if="useFixedDomain">
        <FieldBlock label="最小值">
          <ui-input-number
            v-model="domainMin"
            size="small"
            class="w-full"
          />
        </FieldBlock>
        <FieldBlock label="最大值">
          <ui-input-number
            v-model="domainMax"
            size="small"
            class="w-full"
          />
        </FieldBlock>
      </template>
      <FieldBlock label="自定义 aria-label">
        <ui-input
          v-model="customAriaLabel"
          placeholder="留空则自动生成摘要"
          size="small"
          class="w-full"
        />
      </FieldBlock>
      <SwitchRow
        v-model="showMarkers"
        label="显示标记点 (首末/极值)"
      />
      <template v-if="sparklineType === 'line' || sparklineType === 'area'">
        <FieldBlock label="线宽 (px)">
          <ui-input-number
            v-model="lineWidth"
            :min="0.5"
            :max="10"
            :step="0.5"
            size="small"
            class="w-full"
          />
        </FieldBlock>
      </template>
      <template v-if="sparklineType === 'area'">
        <FieldBlock label="填充透明度">
          <ui-input-number
            v-model="fillOpacity"
            :min="0"
            :max="1"
            :step="0.05"
            size="small"
            class="w-full"
          />
        </FieldBlock>
      </template>
      <FieldBlock label="线条/填充颜色">
        <ui-input
          v-model="customColor"
          placeholder="如 #e74c3c 或 rgb(231,76,60)"
          size="small"
          class="w-full"
        />
      </FieldBlock>
      <template v-if="showMarkers">
        <FieldBlock label="标记点颜色">
          <ui-input
            v-model="markerColor"
            placeholder="留空则跟随线条颜色"
            size="small"
            class="w-full"
          />
        </FieldBlock>
      </template>
      <template
        v-if="
          sparklineType === 'winloss' ||
          sparklineType === 'hbar' ||
          sparklineType === 'bar'
        "
      >
        <FieldBlock label="正值颜色">
          <ui-input
            v-model="positiveColor"
            placeholder="留空使用主题成功色"
            size="small"
            class="w-full"
          />
        </FieldBlock>
        <FieldBlock label="负值颜色">
          <ui-input
            v-model="negativeColor"
            placeholder="留空使用主题危险色"
            size="small"
            class="w-full"
          />
        </FieldBlock>
      </template>
      <SwitchRow
        v-model="showRefLine"
        label="参考线"
      />
      <template v-if="showRefLine">
        <FieldBlock label="参考线值">
          <ui-input-number
            v-model="refLineValue"
            size="small"
            class="w-full"
          />
        </FieldBlock>
      </template>
    </PanelGroup>
    <PanelGroup title="示例数据">
      <div class="control-hint">
        <p>迷你图要求单元格数据为数组格式：</p>
        <pre class="data-preview">{{
          JSON.stringify(sampleData[0][targetColumn], null, 2)
        }}</pre>
      </div>
    </PanelGroup>
    <PanelGroup title="说明">
      <div class="control-hint">
        <p>SparklinePlugin 提供以下能力：</p>
        <ul>
          <li>柱状图 (bar) - 垂直条形，适合对比</li>
          <li>折线图 (line) - 连续线条，适合趋势</li>
          <li>面积图 (area) - 折线下方填充，强调量级</li>
          <li>横向柱图 (hbar) - 水平条形，适合排名</li>
          <li>胜负图 (winloss) - 正负二值，适合涨跌</li>
          <li>饼图 (pie) - 扇区占比，支持环形图</li>
          <li>子弹图 (bullet) - 实际值 vs 目标值</li>
        </ul>
        <p style="margin-top: 8px">
          列配置中使用
          <code>sparkline: 'bar'</code>
          指定类型，数据为数值数组。
        </p>
        <p>
          自定义尺寸时使用
          <code>sparkline: { variant: 'line', width: 196, height: 24 }</code>
          。本例使用 formatter 将未绘图的数组显示为 JSON，保留括号和逗号。
        </p>
        <p>
          默认逐格自动归一化；启用"固定值域"后跨行统一比例，混合正负时启用零基线。
        </p>
        <p>
          缺失值(null/undefined/NaN)保留索引间隙：折线断开、柱图跳过。空数据或全无效值显示占位。单点显示圆点标记。
        </p>
        <p>
          支持 tuple [x,y] 和对象 {x,y} 数据格式，可通过 xField/yField
          自定义字段名。
        </p>
        <p>
          参考线通过 referenceLines 配置，支持数值或 {value, color, dash} 对象。
        </p>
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

.data-preview {
  padding: 8px;
  margin: 8px 0 0;
  overflow-x: auto;
  font-family: monospace;
  font-size: 11px;
  background: var(--site-bg-soft, rgb(245 247 250));
  border-radius: 4px;
}
</style>
