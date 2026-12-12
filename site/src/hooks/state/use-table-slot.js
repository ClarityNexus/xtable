import { computed, ref } from 'vue';

/**
 * 初始化表头、空态、追加内容等插槽开关与自定义空态文本
 * @returns {{
 *   demoEmptyText: import('vue').Ref<boolean>,
 *   demoEmptyTextVal: import('vue').Ref<string>,
 *   computedEmptyText: import('vue').ComputedRef<string|undefined>,
 *   useHeaderSlots: import('vue').Ref<boolean>,
 *   useEmptySlot: import('vue').Ref<boolean>,
 *   useAppendSlot: import('vue').Ref<boolean>,
 *   usePaginationSlot: import('vue').Ref<boolean>,
 *   useLoadingSlot: import('vue').Ref<boolean>,
 *   useFooterSlot: import('vue').Ref<boolean>
 * }} 插槽控制状态与空态文本绑定值
 */
export function useTableSlot() {
  const demoEmptyText = ref(false);

  const demoEmptyTextVal = ref('暂无数据');

  const computedEmptyText = computed(() =>
    demoEmptyText.value ? demoEmptyTextVal.value : undefined,
  );

  return {
    demoEmptyText,
    demoEmptyTextVal,
    computedEmptyText,
    useHeaderSlots: ref(false),

    useEmptySlot: ref(false),

    useAppendSlot: ref(false),

    usePaginationSlot: ref(false),

    useLoadingSlot: ref(false),

    useFooterSlot: ref(false),
  };
}
