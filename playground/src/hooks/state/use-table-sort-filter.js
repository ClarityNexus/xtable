import { ref, computed, watch } from 'vue';
import { COL_KEYS } from '@/constants/column-keys';

/**
 * 管理远程排序筛选、受控排序和筛选弹层配置及模拟结果
 * @returns {{
 *   useRemoteSortFilter: import('vue').Ref<boolean>,
 *   useFnFilterCol: import('vue').Ref<boolean>,
 *   useModelFilter: import('vue').Ref<boolean>,
 *   showCustomFilterMenu: import('vue').Ref<boolean>,
 *   singleFilterValue: import('vue').Ref<*>,
 *   useSortOrders: import('vue').Ref<boolean>,
 *   sortOrdersVal: import('vue').Ref<{[field: string]: 'ascending'|'descending'|false}>,
 *   paginationBehaviorOnFilter: import('vue').Ref<string>,
 *   useFilterIconPopoverProps: import('vue').Ref<boolean>,
 *   computedFilterIconPopoverProps: import('vue').ComputedRef<{
 *     placement: string,
 *     width: number,
 *     popperClass: string
 *   }|undefined>,
 *   remoteRows: import('vue').Ref<Array<object>|null>,
 *   remoteMessage: import('vue').Ref<string>,
 *   fnFilterValues: import('vue').ComputedRef<{category: Array<string>}|null>
 * }} 排序筛选状态、远程结果与筛选绑定值
 */
export function useTableSortFilter() {
  const useRemoteSortFilter = ref(false);

  const useFnFilterCol = ref(false);

  const useModelFilter = ref(false);

  const showCustomFilterMenu = ref(false);

  const singleFilterValue = ref(null);

  const useSortOrders = ref(false);

  const sortOrdersVal = ref({});

  const paginationBehaviorOnFilter = ref('current');

  const useFilterIconPopoverProps = ref(false);

  const computedFilterIconPopoverProps = computed(() =>
    useFilterIconPopoverProps.value
      ? {
          placement: 'right',
          width: 320,
          popperClass: 'clarity-xtable--filter-popper playground-filter-popper',
        }
      : undefined,
  );

  watch(useSortOrders, (on) => {
    sortOrdersVal.value = on ? { [COL_KEYS.SALES_QTY]: 'descending' } : {};
  });

  const remoteRows = ref(null);

  const remoteMessage = ref('');

  const fnFilterValues = computed(() =>
    useFnFilterCol.value ? { category: ['家电'] } : null,
  );

  return {
    useRemoteSortFilter,
    useFnFilterCol,
    useModelFilter,
    showCustomFilterMenu,
    singleFilterValue,
    useSortOrders,
    sortOrdersVal,
    paginationBehaviorOnFilter,
    useFilterIconPopoverProps,
    computedFilterIconPopoverProps,
    remoteRows,
    remoteMessage,
    fnFilterValues,
  };
}
