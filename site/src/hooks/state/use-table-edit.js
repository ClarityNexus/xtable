import { ref, computed } from 'vue';

/**
 * 管理编辑触发模式、输入去空白与函数式只读开关
 * @returns {{
 *   useEditable: import('vue').Ref<boolean>,
 *   editableMode: import('vue').Ref<string>,
 *   useTrim: import('vue').Ref<boolean>,
 *   useReadonlyFn: import('vue').Ref<boolean>,
 *   computedEditable: import('vue').ComputedRef<string|undefined>
 * }} 编辑状态与可绑定的编辑模式
 */
export function useTableEdit() {
  const useEditable = ref(false);

  const editableMode = ref('CLICK');

  const useTrim = ref(false);

  const useReadonlyFn = ref(false);

  const computedEditable = computed(() =>
    useEditable.value ? editableMode.value : undefined,
  );

  return {
    useEditable,
    editableMode,
    useTrim,
    useReadonlyFn,
    computedEditable,
  };
}
