import { computed, ref } from 'vue';

/**
 * 初始化多层表头、固定列、列排序筛选和文本展示开关
 * @returns {{
 *   useMultiHeader: import('vue').Ref<boolean>,
 *   useFixedColumns: import('vue').Ref<boolean>,
 *   useConditionalCol: import('vue').Ref<boolean>,
 *   useSortOrderCol: import('vue').Ref<boolean>,
 *   useCustomNextSortOrderCol: import('vue').Ref<boolean>,
 *   useFilterModeCol: import('vue').Ref<boolean>,
 *   filterModeVal: import('vue').Ref<string>,
 *   useRenderHeaderCol: import('vue').Ref<boolean>,
 *   useRenderSorterCol: import('vue').Ref<boolean>,
 *   useOptionLabel: import('vue').Ref<boolean>,
 *   useJoinSeparator: import('vue').Ref<boolean>,
 *   joinSeparatorVal: import('vue').Ref<string>,
 *   useColumnReadonly: import('vue').Ref<boolean>,
 *   useEllipsis: import('vue').Ref<boolean>,
 *   ellipsisLineClamp: import('vue').Ref<number>,
 *   ellipsisSuffixCount: import('vue').Ref<number>
 * }} 列基础配置的响应式状态
 */
export function useTableColumnConfig() {
  return {
    useMultiHeader: ref(false),

    useFixedColumns: ref(false),

    useConditionalCol: ref(false),

    useSortOrderCol: ref(false),

    useCustomNextSortOrderCol: ref(false),

    useFilterModeCol: ref(false),

    filterModeVal: ref('or'),

    useRenderHeaderCol: ref(false),

    useRenderSorterCol: ref(false),

    useOptionLabel: ref(false),

    useJoinSeparator: ref(false),

    joinSeparatorVal: ref('、'),

    useColumnReadonly: ref(false),

    useEllipsis: ref(false),

    ellipsisLineClamp: ref(2),

    ellipsisSuffixCount: ref(0),
  };
}

/**
 * 管理列跨度、宽度限制、格式化与高级排序筛选示例状态
 * @returns {{
 *   useColumnCellProps: import('vue').Ref<boolean>,
 *   useColumnColSpan: import('vue').Ref<boolean>,
 *   useColumnRowSpan: import('vue').Ref<boolean>,
 *   useMaxWidthCol: import('vue').Ref<boolean>,
 *   useIndexAutoWidth: import('vue').Ref<boolean>,
 *   demoIndexOffset: import('vue').Ref<number>,
 *   useGlobalFormatter: import('vue').Ref<boolean>,
 *   globalFormatterVal: import('vue').Ref<string>,
 *   computedGlobalFormatter: import('vue').ComputedRef<Function|null>,
 *   useImportanceSorter: import('vue').Ref<boolean>,
 *   useSortByCol: import('vue').Ref<boolean>,
 *   useSortMethodCol: import('vue').Ref<boolean>,
 *   useFilterFnColDynamic: import('vue').Ref<boolean>
 * }} 高级列选项与计算后的全局格式化回调
 */
export function useTableColumnAdvanced() {
  const useColumnCellProps = ref(false);

  const useColumnColSpan = ref(false);

  const useColumnRowSpan = ref(false);

  const useMaxWidthCol = ref(false);

  const useIndexAutoWidth = ref(false);

  const demoIndexOffset = ref(0);

  const useGlobalFormatter = ref(false);

  const globalFormatterVal = ref('');

  const computedGlobalFormatter = computed(() => {
    if (!useGlobalFormatter.value) return null;

    const suffix = globalFormatterVal.value || '(格式化)';

    return (_row, _column, value) => {
      if (value == null || value === '' || typeof value === 'object')
        return value;

      return `${value}${suffix}`;
    };
  });

  const useImportanceSorter = ref(false);

  const useSortByCol = ref(false);

  const useSortMethodCol = ref(false);

  const useFilterFnColDynamic = ref(false);

  return {
    useColumnCellProps,
    useColumnColSpan,
    useColumnRowSpan,
    useMaxWidthCol,
    useIndexAutoWidth,
    demoIndexOffset,
    useGlobalFormatter,
    globalFormatterVal,
    computedGlobalFormatter,
    useImportanceSorter,
    useSortByCol,
    useSortMethodCol,
    useFilterFnColDynamic,
  };
}
