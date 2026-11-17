import { computed, ref } from 'vue';
import { COL_KEYS } from '@/constants/column-keys';

const FIELD_LABEL = {
  [COL_KEYS.CATEGORY]: '品类',
  [COL_KEYS.STATUS]: '状态',
  [COL_KEYS.SERVICE_STATION]: '服务站',
};

/**
 * 将分组字段、分组文本与组内行数组合为分组标题
 * @param {{
 *   field: string,
 *   text: string,
 *   count: number
 * }} context - 包含分组字段、文本和行数的上下文
 * @param {string} context.field - 分组字段
 * @param {string} context.text - 分组值的显示文本
 * @param {number} context.count - 组内行数
 * @returns {string} 中文分组标题
 */
function groupLabel({ field, text, count }) {
  const name = FIELD_LABEL[field] || field;

  return `${name} · ${text}（${count}）`;
}

/**
 * 管理行分组字段、展开状态与自定义标题并派生分组配置
 * @returns {{
 *   useRowGroup: import('vue').Ref<boolean>,
 *   groupFields: import('vue').Ref<string>,
 *   groupExpandAll: import('vue').Ref<boolean>,
 *   useGroupLabel: import('vue').Ref<boolean>,
 *   expandedGroupKeys: import('vue').Ref<Array<string>|undefined>,
 *   computedGroupBy: import('vue').ComputedRef<{
 *     keys: string|Array<string>,
 *     defaultExpandAll: boolean,
 *     label: Function|undefined
 *   }|null>
 * }} 行分组控制状态与计算后的配置
 */
export function useTableGroup() {
  const useRowGroup = ref(false);

  const groupFields = ref(COL_KEYS.CATEGORY);

  const groupExpandAll = ref(true);

  const useGroupLabel = ref(true);

  const expandedGroupKeys = ref(undefined);

  const computedGroupBy = computed(() => {
    if (!useRowGroup.value) return null;

    const keys = groupFields.value.split(',').filter(Boolean);

    if (!keys.length) return null;

    return {
      keys: keys.length === 1 ? keys[0] : keys,
      defaultExpandAll: groupExpandAll.value,
      label: useGroupLabel.value ? groupLabel : undefined,
    };
  });

  return {
    useRowGroup,
    groupFields,
    groupExpandAll,
    useGroupLabel,
    expandedGroupKeys,
    computedGroupBy,
  };
}
