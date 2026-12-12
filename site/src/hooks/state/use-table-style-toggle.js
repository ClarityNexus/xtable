import { ref } from 'vue';

/**
 * 初始化行、单元格与表头的类名、样式和属性示例开关
 * @returns {{
 *   useRowClass: import('vue').Ref<boolean>,
 *   useCellClass: import('vue').Ref<boolean>,
 *   useRowStyle: import('vue').Ref<boolean>,
 *   useHeaderCellClass: import('vue').Ref<boolean>,
 *   useHeaderRowStyle: import('vue').Ref<boolean>,
 *   useHeaderCellStyle: import('vue').Ref<boolean>,
 *   useCellStyle: import('vue').Ref<boolean>,
 *   useHeaderRowClass: import('vue').Ref<boolean>,
 *   useRowProps: import('vue').Ref<boolean>,
 *   useCellProps: import('vue').Ref<boolean>
 * }} 表格样式回调的响应式开关
 */
export function useTableStyleToggle() {
  const useRowClass = ref(false);

  const useCellClass = ref(false);

  const useRowStyle = ref(false);

  const useHeaderCellClass = ref(false);

  const useHeaderRowStyle = ref(false);

  const useHeaderCellStyle = ref(false);

  const useCellStyle = ref(false);

  const useHeaderRowClass = ref(false);

  const useRowProps = ref(false);

  const useCellProps = ref(false);

  return {
    useRowClass,
    useCellClass,
    useRowStyle,
    useHeaderCellClass,
    useHeaderRowStyle,
    useHeaderCellStyle,
    useCellStyle,
    useHeaderRowClass,
    useRowProps,
    useCellProps,
  };
}
