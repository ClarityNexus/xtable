<script setup>
import { computed } from 'vue';
import { formatNumber } from '@claritynexus/shared';

const props = defineProps({
  /**
   * 透视图表快照，null 表示无数据
   * @type {{
   *   columns: Array<object>,
   *   points: Array<{
   *     key: string,
   *     label: string,
   *     value: number,
   *     row: object,
   *     column?: object
   *   }>,
   *   column: object|null,
   *   valueId: string|null|undefined,
   *   truncated: boolean,
   *   total: number
   * }|null}
   */
  data: { type: Object, default: null },
  /** 是否标记图表忙碌并禁止点击数据点下钻 */
  disabled: { type: Boolean, default: false },
  /** 优先于数据点显示的图表状态提示，为空时展示数据或空状态 */
  message: { type: String, default: '' },
});

const emit = defineEmits([
  /**
   * 点击数据点时请求查看指标构成明细
   * @param {{
   *   row: object,
   *   column: object,
   *   event: MouseEvent
   * }} context 下钻上下文
   * @param {object} context.row 数据点对应的透视结果行
   * @param {{
   *   prop: string,
   *   label: string
   * }} context.column 数据点指标列或图表默认指标列，触发时已完成回退选择
   * @param {string} context.column.prop 指标值在透视结果行中的字段名
   * @param {string} context.column.label 指标显示名称，用于明细标题
   * @param {MouseEvent} context.event 点击事件，用于识别触发元素
   */
  'drilldown',
]);

const points = computed(() => props.data?.points || []);

const maxAbsolute = computed(() =>
  points.value.reduce((max, point) => Math.max(max, Math.abs(point.value)), 0),
);

/**
 * 按最大绝对值计算条形宽度，使正负数分别从中心向右、向左延伸
 * @param {number} value 当前数据点的数值
 * @returns {{
 *   width: string,
 *   left: string
 * }} 条形的百分比宽度与左侧位置
 */
function barStyle(value) {
  const width = maxAbsolute.value
    ? (Math.abs(value) / maxAbsolute.value) * 50
    : 0;

  return { width: `${width}%`, left: `${value < 0 ? 50 - width : 50}%` };
}

/**
 * 使用数据点指标或图表默认指标的格式显示数值
 * @param {{
 *   value: number,
 *   column?: object
 * }} point 包含数值与可选指标列的数据点
 * @param {number} point.value 待格式化的有限数值
 * @param {{format?: string|object}} [point.column] 数据点指标列，缺省时使用图表默认列
 * @param {string|object} [point.column.format] 指标的数值格式
 * @returns {string} 格式化后的数值文本
 */
function pointValue(point) {
  return formatNumber(
    point.value,
    (point.column || props.data?.column)?.format,
  );
}
</script>

<template>
  <section
    class="pivot-chart"
    aria-label="透视结果条形图"
    :aria-busy="disabled"
  >
    <header class="pivot-chart-heading">
      <h3>{{ data?.column?.label || '透视结果' }} · 条形图</h3>
      <p>负值向左，正值向右；点击分组查看构成明细。</p>
    </header>
    <p
      v-if="message || !points.length"
      class="pivot-chart-status"
      role="status"
    >
      {{ message || '当前结果没有可绘制的有限数值。' }}
    </p>
    <template v-else>
      <div
        class="pivot-chart-axis"
        aria-hidden="true"
      >
        <span>−</span>
        <span>0</span>
        <span>+</span>
      </div>
      <div class="pivot-chart-points">
        <button
          v-for="point in points"
          :key="point.key"
          type="button"
          class="pivot-chart-point"
          :disabled="disabled"
          :aria-label="`${point.label}，${pointValue(point)}，查看构成明细`"
          @click="
            emit('drilldown', {
              row: point.row,
              column: point.column || data.column,
              event: $event,
            })
          "
        >
          <span
            class="pivot-chart-label"
            :title="point.label"
          >
            {{ point.label }}
          </span>
          <span
            class="pivot-chart-track"
            aria-hidden="true"
          >
            <span
              class="pivot-chart-bar"
              :class="{ 'is-negative': point.value < 0 }"
              :style="barStyle(point.value)"
            />
          </span>
          <span
            class="pivot-chart-value"
            :title="pointValue(point)"
          >
            {{ pointValue(point) }}
          </span>
        </button>
      </div>
      <p
        v-if="data.truncated"
        class="pivot-chart-status"
        role="status"
      >
        展示前 {{ points.length }} /
        {{ data.total }} 个有限数值点，更多分组请查看表格。
      </p>
    </template>
  </section>
</template>

<style scoped>
.pivot-chart {
  min-width: 0;
  padding: 16px;
  color: var(--site-ink);
  border-top: 1px solid var(--site-line);
}

.pivot-chart-heading h3 {
  margin: 0 0 4px;
  font-size: 13px;
  font-weight: 600;
}

.pivot-chart-heading p,
.pivot-chart-status {
  margin: 0 0 12px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--site-muted);
}

.pivot-chart-axis {
  display: flex;
  justify-content: space-between;
  margin: 0 calc(25% + 8px) 4px;
  font-size: 11px;
  color: var(--site-muted);
}

.pivot-chart-points {
  max-height: 360px;
  overflow-y: auto;
}

.pivot-chart-point {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 2fr) minmax(0, 1fr);
  gap: 8px;
  align-items: center;
  width: 100%;
  min-height: 36px;
  padding: 6px 0;
  font: inherit;
  font-size: 12px;
  color: inherit;
  text-align: left;
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 3px;
}

.pivot-chart-point:focus-visible {
  outline: 2px solid var(--site-accent);
  outline-offset: -2px;
}

.pivot-chart-point:disabled {
  cursor: default;
  opacity: 0.6;
}

.pivot-chart-point:hover:not(:disabled) {
  background: var(--site-bg);
}

.pivot-chart-label,
.pivot-chart-value {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pivot-chart-value {
  font-variant-numeric: tabular-nums;
  text-align: right;
}

.pivot-chart-track {
  position: relative;
  height: 22px;
}

.pivot-chart-track::after {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 50%;
  width: 1px;
  content: '';
  background: var(--site-muted);
}

.pivot-chart-bar {
  position: absolute;
  top: 4px;
  height: 14px;
  background: var(--site-accent);
  border-radius: 2px;
}

.pivot-chart-bar.is-negative {
  background: var(--site-muted);
}

.pivot-chart-status:last-child {
  margin: 8px 0 0;
}
</style>
