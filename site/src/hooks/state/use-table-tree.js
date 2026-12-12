import { ref, computed } from 'vue';

/**
 * 管理展开行、树选择、懒加载和缩进并派生展开相关绑定值
 * @returns {{
 *   useExpand: import('vue').Ref<boolean>,
 *   expandedRowKeys: import('vue').Ref<Array<string|number>>,
 *   useStickyExpanded: import('vue').Ref<boolean>,
 *   defaultExpandAll: import('vue').Ref<boolean>,
 *   useTableExpandable: import('vue').Ref<boolean>,
 *   computedTableExpandable: import('vue').ComputedRef<Function|undefined>,
 *   defaultExpandedKeys: import('vue').Ref<Array<string|number>>,
 *   checkStrictly: import('vue').Ref<boolean>,
 *   useLazy: import('vue').Ref<boolean>,
 *   showTreeIndex: import('vue').Ref<boolean>,
 *   useTreeIndent: import('vue').Ref<boolean>,
 *   demoIndent: import('vue').Ref<number>,
 *   allowCheckingNotLoaded: import('vue').Ref<boolean>,
 *   computedExpandRowKeys: import('vue').ComputedRef<Array<string|number>>,
 *   computedDefaultExpandedRowKeys: import('vue').ComputedRef<Array<string|number>>
 * }} 树形与展开控制状态及可展开判断函数
 */
export function useTableTree() {
  const useExpand = ref(false);

  const expandedRowKeys = ref([]);

  const useStickyExpanded = ref(false);

  const defaultExpandAll = ref(false);

  const useTableExpandable = ref(false);

  const defaultExpandedKeys = ref([]);

  const checkStrictly = ref(false);

  const useLazy = ref(false);

  const showTreeIndex = ref(true);

  const useTreeIndent = ref(false);

  const demoIndent = ref(16);

  const allowCheckingNotLoaded = ref(false);

  const computedTableExpandable = computed(() => {
    if (useTableExpandable.value) return (_, rowIndex) => rowIndex % 3 === 0;

    return undefined;
  });

  const computedExpandRowKeys = computed(() => expandedRowKeys.value);

  const computedDefaultExpandedRowKeys = computed(() =>
    defaultExpandAll.value ? defaultExpandedKeys.value : [],
  );

  return {
    useExpand,
    expandedRowKeys,
    useStickyExpanded,
    defaultExpandAll,
    useTableExpandable,
    computedTableExpandable,
    defaultExpandedKeys,
    checkStrictly,
    useLazy,
    showTreeIndex,
    useTreeIndent,
    demoIndent,
    allowCheckingNotLoaded,
    computedExpandRowKeys,
    computedDefaultExpandedRowKeys,
  };
}
