import { computed, ref } from 'vue';

/**
 * 管理表格尺寸、边框、加载态、空值显示与提示层外观选项
 * @returns {{
 *   tableSize: import('vue').Ref<string>,
 *   tableTheme: import('vue').Ref<'default'|'spreadsheet'>,
 *   showBorder: import('vue').Ref<boolean>,
 *   showStripe: import('vue').Ref<boolean>,
 *   showLoading: import('vue').Ref<boolean>,
 *   showHeader: import('vue').Ref<boolean>,
 *   showOverflowTooltip: import('vue').Ref<boolean>,
 *   showHeaderOverflowTooltip: import('vue').Ref<boolean>,
 *   cellEmptyText: import('vue').Ref<string>,
 *   tooltipEffect: import('vue').Ref<string>,
 *   paginateSinglePage: import('vue').Ref<boolean>,
 *   useTooltipOptions: import('vue').Ref<boolean>,
 *   tooltipPlacement: import('vue').Ref<string>,
 *   computedTooltipOptions: import('vue').ComputedRef<object|undefined>
 * }} 外观控制状态与计算后的提示层配置
 */
export function useTableAppearance() {
  const tableSize = ref('default');

  const tableTheme = ref('default');

  const showBorder = ref(false);

  const showStripe = ref(false);

  const showLoading = ref(false);

  const showHeader = ref(true);

  const showOverflowTooltip = ref(true);

  const showHeaderOverflowTooltip = ref(true);

  const cellEmptyText = ref('-');

  const tooltipEffect = ref('dark');

  const paginateSinglePage = ref(false);

  const useTooltipOptions = ref(false);

  const tooltipPlacement = ref('top');

  const computedTooltipOptions = computed(() =>
    useTooltipOptions.value ? { placement: tooltipPlacement.value } : undefined,
  );

  return {
    tableSize,
    tableTheme,
    showBorder,
    showStripe,
    showLoading,
    showHeader,
    showOverflowTooltip,
    showHeaderOverflowTooltip,
    cellEmptyText,
    tooltipEffect,
    paginateSinglePage,
    useTooltipOptions,
    tooltipPlacement,
    computedTooltipOptions,
  };
}
