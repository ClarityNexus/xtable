import { ref, computed } from 'vue';

/**
 * 管理表格高度、布局与交互开关，虚拟滚动时强制固定布局
 * @param {import('vue').ComputedRef<boolean>} virtualScrollX - 横向虚拟滚动的响应式开关
 * @param {import('vue').ComputedRef<boolean>} virtualScrollY - 纵向虚拟滚动的响应式开关
 * @returns {{
 *   flexHeight: import('vue').Ref<boolean>,
 *   fixedTableHeight: import('vue').Ref<string>,
 *   demoMinHeight: import('vue').Ref<string>,
 *   demoMaxHeight: import('vue').Ref<string>,
 *   tableLayoutMode: import('vue').Ref<string>,
 *   reverseHScrollbar: import('vue').Ref<boolean>,
 *   scrollbarAlwaysOn: import('vue').Ref<boolean>,
 *   highlightRow: import('vue').Ref<boolean>,
 *   highlightedKey: import('vue').Ref<string|number|null>,
 *   rangeSelection: import('vue').Ref<boolean>,
 *   cellFocus: import('vue').Ref<boolean>,
 *   findEnabled: import('vue').Ref<boolean>,
 *   masterDetailConfig: import('vue').Ref<object|null>,
 *   computedHeight: import('vue').ComputedRef<string|undefined>,
 *   computedMinHeight: import('vue').ComputedRef<string|undefined>,
 *   computedMaxHeight: import('vue').ComputedRef<string|undefined>,
 *   computedTableLayout: import('vue').ComputedRef<string>
 * }} 布局交互状态与计算后的高度和布局绑定值
 */
export function useTableLayout(virtualScrollX, virtualScrollY) {
  const flexHeight = ref(false);

  const fixedTableHeight = ref('');

  const demoMinHeight = ref('');

  const demoMaxHeight = ref('');

  const tableLayoutMode = ref('fixed');

  const reverseHScrollbar = ref(false);

  const scrollbarAlwaysOn = ref(false);

  const highlightRow = ref(false);

  const rangeSelection = ref(false);

  const cellFocus = ref(false);

  const findEnabled = ref(false);

  const masterDetailConfig = ref(null);

  const highlightedKey = ref(null);

  const computedHeight = computed(() => {
    if (flexHeight.value) return undefined;

    /* 未指定固定高度时铺满示例舞台，避免下方留白 */
    return fixedTableHeight.value || '100%';
  });

  const computedMinHeight = computed(() =>
    flexHeight.value ? undefined : demoMinHeight.value || undefined,
  );

  const computedMaxHeight = computed(() => {
    if (flexHeight.value) return '100%';

    return demoMaxHeight.value || undefined;
  });

  const computedTableLayout = computed(() =>
    virtualScrollX.value || virtualScrollY.value
      ? 'fixed'
      : tableLayoutMode.value,
  );

  return {
    flexHeight,
    fixedTableHeight,
    demoMinHeight,
    demoMaxHeight,
    tableLayoutMode,
    reverseHScrollbar,
    scrollbarAlwaysOn,
    highlightRow,
    highlightedKey,
    rangeSelection,
    cellFocus,
    findEnabled,
    masterDetailConfig,
    computedHeight,
    computedMinHeight,
    computedMaxHeight,
    computedTableLayout,
  };
}
