import { computed } from 'vue';

/**
 * 根据数据模式协调选择行键、保留选择与树懒加载的绑定值
 * @param {{useTreeData: import('vue').Ref<boolean>}} dm - 数据模式状态
 * @param {{
 *   useSelection: import('vue').Ref<boolean>,
 *   checkedRowKeys: import('vue').Ref<Array<string|number>>,
 *   reserveSelection: import('vue').Ref<boolean>,
 *   useRadio: import('vue').Ref<boolean>,
 *   useRowSelection: import('vue').Ref<boolean>
 * }} sel - 行选择状态
 * @param {{useLazy: import('vue').Ref<boolean>}} tr - 树形功能状态
 * @returns {{
 *   selectionOrTree: import('vue').ComputedRef<boolean>,
 *   computedCheckedRowKeys: import('vue').ComputedRef<Array<string|number>>,
 *   computedReserveSelection: import('vue').ComputedRef<boolean|undefined>,
 *   computedLazy: import('vue').ComputedRef<boolean>
 * }} 跨功能组合得到的表格绑定状态
 */
export function useTableDerived(dm, sel, tr) {
  const selectionOrTree = computed(
    () => sel.useSelection.value || dm.useTreeData.value,
  );

  const hasSelectionControl = computed(
    () =>
      sel.useSelection.value ||
      sel.useRadio.value ||
      sel.useRowSelection.value ||
      dm.useTreeData.value,
  );

  const computedCheckedRowKeys = computed(() =>
    hasSelectionControl.value ? sel.checkedRowKeys.value : [],
  );

  const computedReserveSelection = computed(() =>
    selectionOrTree.value ? sel.reserveSelection.value : undefined,
  );

  const computedLazy = computed(() =>
    dm.useTreeData.value ? tr.useLazy.value : false,
  );

  return {
    selectionOrTree,
    computedCheckedRowKeys,
    computedReserveSelection,
    computedLazy,
  };
}
