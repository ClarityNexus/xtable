<script setup>
import { computed } from 'vue';
import {
  clonePivotConfig,
  normalizePivotDimension,
} from '@claritynexus/plugin-pivot/utils/pivot';
import FieldBlock from './field-block.vue';
import ButtonGroup from './button-group.vue';

const props = defineProps({
  /**
   * 当前透视配置，作为维度分组修改的复制来源，其他透视选项原样保留
   * @type {{
   *   rows: Array<string>,
   *   columns: Array<string>,
   *   values: Array<object>,
   *   pageFields?: string|Array<string>,
   *   calculatedFields?: Array<object>,
   *   calculatedMembers?: Array<object>,
   *   totals?: boolean,
   *   totalLabel?: string,
   *   filters?: Array<object>,
   *   sort?: object,
   *   dateGroups?: object,
   *   axisAnalysis?: object,
   *   dimensionMembers?: object,
   *   limits?: object,
   *   worker?: boolean,
   *   workerThreshold?: number,
   *   dimensionGroups?: object,
   *   rowHierarchy?: object|false|null,
   *   columnHierarchy?: object|false|null,
   *   lazyCells?: boolean,
   *   layout?: 'compact'|'outline'|'tabular',
   *   valuesAxis?: 'columns'|'rows',
   *   repeatLabels?: boolean,
   *   rowTotals?: boolean,
   *   columnTotals?: boolean,
   *   nullDisplay?: string,
   *   errorDisplay?: string
   * }}
   */
  pivot: { type: Object, required: true },
  /** 正在编辑分组规则的维度字段名 */
  field: { type: String, required: true },
  /** 维度显示名称，用于控件标签与无障碍名称 */
  label: { type: String, required: true },
  /**
   * 用于提取当前维度可选成员的原始明细数据，记录字段由 field 指定
   * @type {Array<object>}
   */
  data: { type: Array, default: () => [] },
  /** 是否禁止编辑维度分组控件 */
  disabled: { type: Boolean, default: false },
});

const emit = defineEmits([
  /**
   * 提交维度分组修改，并清空受影响轴的折叠记录
   * @param {{
   *   rows: string[],
   *   columns: string[],
   *   values: object[],
   *   totals?: boolean|object,
   *   filters?: object[],
   *   sort?: object,
   *   dateGroups?: object,
   *   axisAnalysis?: object,
   *   dimensionMembers?: object,
   *   limits?: object,
   *   worker?: boolean,
   *   workerThreshold?: number,
   *   dimensionGroups: {[field: string]: object},
   *   rowHierarchy?: object|null,
   *   columnHierarchy?: object|null
   * }} config 更新后的完整透视配置副本
   * @param {string[]} config.rows 行轴维度字段名，顺序与原配置一致
   * @param {string[]} config.columns 列轴维度字段名，顺序与原配置一致
   * @param {object[]} config.values 保留的指标配置列表
   * @param {boolean|object} [config.totals] 保留的合计设置
   * @param {object[]} [config.filters] 保留的明细过滤条件
   * @param {object} [config.sort] 保留的行列维度排序规则
   * @param {object} [config.dateGroups] 保留的字段日期分组规则
   * @param {object} [config.axisAnalysis] 保留的行列轴排名与边界规则
   * @param {object} [config.dimensionMembers] 保留的维度成员设置
   * @param {object} [config.limits] 保留的透视规模限制
   * @param {boolean} [config.worker] 保留的工作线程开关
   * @param {number} [config.workerThreshold] 保留的工作线程启用行数阈值
   * @param {{[field: string]: object}} config.dimensionGroups 维度分组映射，当前 field 的规则被更新或移除
   * @param {'number'|'custom'} config.dimensionGroups[field].type 当前维度的数值区间或命名成员分组方式
   * @param {number|null} [config.dimensionGroups[field].start] 数值区间起点，清空输入时为 null
   * @param {number|null} [config.dimensionGroups[field].end] 数值区间终点，不包含终点，清空输入时为 null
   * @param {number|null} [config.dimensionGroups[field].interval] 数值区间步长，清空输入时为 null
   * @param {object[]} [config.dimensionGroups[field].groups] 命名成员组列表
   * @param {string} config.dimensionGroups[field].groups[].label 成员组名称
   * @param {(string|number|boolean|null)[]} config.dimensionGroups[field].groups[].values 保留原始标量类型的组成员
   * @param {'keep'|'other'} [config.dimensionGroups[field].unmatched] 未分组成员的保留或合并方式
   * @param {string} [config.dimensionGroups[field].otherLabel] 合并未分组成员时的组名称
   * @param {{collapsed?: Array<Array<string|number|boolean|null>>}|null} [config.rowHierarchy] 行层级配置，当前字段属于行轴时清空 collapsed
   * @param {Array<Array<string|number|boolean|null>>} [config.rowHierarchy.collapsed] 折叠的行轴层级前缀，当前字段属于行轴时重置为空数组
   * @param {{collapsed?: Array<Array<string|number|boolean|null>>}|null} [config.columnHierarchy] 列层级配置，当前字段属于列轴时清空 collapsed
   * @param {Array<Array<string|number|boolean|null>>} [config.columnHierarchy.collapsed] 折叠的列轴层级前缀，当前字段属于列轴时重置为空数组
   */
  'change',
]);

const group = computed(() => props.pivot.dimensionGroups?.[props.field]);

const memberOptions = computed(() => {
  const members = new Map();

  const values = [
    ...props.data.map((row) => row[props.field]),
    ...(group.value?.groups || []).flatMap((item) => item.values),
  ];

  values.forEach((value) => {
    try {
      const scalar = normalizePivotDimension(value);

      members.set(JSON.stringify([scalar]), {
        value: JSON.stringify([scalar]),
        label: `${String(scalar)} · ${scalar === null ? 'null' : typeof scalar}`,
      });
    } catch {
      /* 日期由原有 UTC 控件编辑 */
    }
  });

  return [...members.values()];
});

/**
 * 更新当前维度的分组配置，并清空受影响轴的层级折叠记录
 * @param {object|undefined} value 分组配置；未提供时移除分组
 */
function change(value) {
  const config = clonePivotConfig(props.pivot);

  config.dimensionGroups ||= {};

  if (value) config.dimensionGroups[props.field] = value;
  else delete config.dimensionGroups[props.field];

  for (const axis of ['rows', 'columns']) {
    const key = axis === 'rows' ? 'rowHierarchy' : 'columnHierarchy';

    if (config[axis].includes(props.field) && config[key])
      config[key].collapsed = [];
  }
  emit('change', config);
}

/**
 * 切换分组方式，为数值区间或命名成员组建立初始配置
 * @param {string} type 分组方式，none 表示不分组
 */
function setType(type) {
  if (type === 'none') change(undefined);
  else if (type === 'number')
    change({ type, start: 0, end: 100, interval: 10 });
  else change({ type, groups: [{ label: '', values: [] }], unmatched: 'keep' });
}

/**
 * 将字段改动合并到当前分组配置副本并提交
 * @param {{
 *   start?: number|null,
 *   end?: number|null,
 *   interval?: number|null,
 *   groups?: object[],
 *   unmatched?: 'keep'|'other',
 *   otherLabel?: string
 * }} partial 待更新的分组配置字段
 * @param {number|null} [partial.start] 数值区间起点，清空输入时为 null
 * @param {number|null} [partial.end] 数值区间终点，不包含终点
 * @param {number|null} [partial.interval] 数值区间步长
 * @param {object[]} [partial.groups] 更新后的命名成员组列表
 * @param {'keep'|'other'} [partial.unmatched] 未分组成员的保留或合并方式
 * @param {string} [partial.otherLabel] 合并未分组成员时的组名称
 */
function update(partial) {
  change({ ...clonePivotConfig(group.value), ...partial });
}

/**
 * 更新指定命名成员组，保留其余成员组配置
 * @param {number} index 成员组在配置数组中的索引
 * @param {{
 *   label?: string,
 *   values?: (string|number|boolean|null)[]
 * }} partial 待更新的名称或成员字段
 * @param {string} [partial.label] 命名成员组名称
 * @param {(string|number|boolean|null)[]} [partial.values] 保留原始标量类型的组成员
 */
function updateGroup(index, partial) {
  update({
    groups: group.value.groups.map((item, i) =>
      i === index ? { ...item, ...partial } : item,
    ),
  });
}
</script>

<template>
  <div class="pivot-grouping">
    <FieldBlock :label="`${label}分组`">
      <ui-select-v2
        :model-value="group?.type || 'none'"
        :options="[
          { value: 'none', label: '不分组' },
          { value: 'number', label: '数值区间' },
          { value: 'custom', label: '命名成员组' },
        ]"
        size="small"
        class="w-full"
        :disabled="disabled"
        :aria-label="`${label}分组方式`"
        @update:model-value="setType"
      />
    </FieldBlock>
    <template v-if="group?.type === 'number'">
      <FieldBlock
        v-for="entry in [
          { key: 'start', label: '起点' },
          { key: 'end', label: '终点（不含）' },
          { key: 'interval', label: '区间步长' },
        ]"
        :key="entry.key"
        :label="entry.label"
      >
        <ui-input-number
          :model-value="group[entry.key]"
          :controls="false"
          size="small"
          class="w-full"
          :disabled="disabled"
          :aria-label="`${label}${entry.label}`"
          @update:model-value="update({ [entry.key]: $event ?? null })"
        />
      </FieldBlock>
    </template>
    <template v-if="group?.type === 'custom'">
      <div
        v-for="(item, index) in group.groups"
        :key="index"
      >
        <FieldBlock :label="`组 ${index + 1} 名称`">
          <ui-input
            :model-value="item.label"
            size="small"
            class="w-full"
            :disabled="disabled"
            :aria-label="`${label}组 ${index + 1} 名称`"
            @update:model-value="updateGroup(index, { label: $event })"
          />
        </FieldBlock>
        <FieldBlock :label="`组 ${index + 1} 成员`">
          <ui-select-v2
            :model-value="item.values.map((value) => JSON.stringify([value]))"
            :options="memberOptions"
            multiple
            clearable
            collapse-tags
            collapse-tags-tooltip
            size="small"
            class="w-full"
            :disabled="disabled"
            :aria-label="`${label}组 ${index + 1} 成员`"
            @update:model-value="
              updateGroup(index, {
                values: $event.map((token) => JSON.parse(token)[0]),
              })
            "
          />
        </FieldBlock>
        <ButtonGroup>
          <ui-button
            size="small"
            text
            :disabled="disabled"
            :aria-label="`移除${label}组 ${index + 1}`"
            @click="
              update({ groups: group.groups.filter((_, i) => i !== index) })
            "
          >
            移除该组
          </ui-button>
        </ButtonGroup>
      </div>
      <ButtonGroup>
        <ui-button
          size="small"
          :disabled="disabled"
          :aria-label="`添加${label}分组`"
          @click="
            update({ groups: [...group.groups, { label: '', values: [] }] })
          "
        >
          添加分组
        </ui-button>
      </ButtonGroup>
      <FieldBlock label="未分组成员">
        <ui-select-v2
          :model-value="group.unmatched || 'keep'"
          :options="[
            { value: 'keep', label: '保留原始成员' },
            { value: 'other', label: '合并到其他' },
          ]"
          size="small"
          class="w-full"
          :disabled="disabled"
          :aria-label="`${label}未分组成员`"
          @update:model-value="update({ unmatched: $event })"
        />
      </FieldBlock>
      <FieldBlock
        v-if="group.unmatched === 'other'"
        label="其他组名称"
      >
        <ui-input
          :model-value="group.otherLabel ?? '其他'"
          size="small"
          class="w-full"
          :disabled="disabled"
          :aria-label="`${label}其他组名称`"
          @update:model-value="update({ otherLabel: $event })"
        />
      </FieldBlock>
    </template>
    <p
      v-if="group"
      class="control-hint"
    >
      分组先于聚合，区间左闭右开；命名成员保留类型且不能重叠。空配置或非法步长会阻止应用。
    </p>
  </div>
</template>
