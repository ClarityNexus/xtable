import { ref } from 'vue';

/**
 * 初始化表格排序、筛选、页码与每页条数的双向绑定模型
 * @returns {{
 *   sorterVal: import('vue').Ref<{
 *     columnKey: string,
 *     order: 'ascending'|'descending',
 *     sorter: boolean|object|Function
 *   }|null>,
 *   filtersVal: import('vue').Ref<{[field: string]: Array<unknown>}>,
 *   pageVal: import('vue').Ref<number>,
 *   pageSizeVal: import('vue').Ref<number>
 * }} 表格双向绑定的响应式值
 */
export function useTableModel() {
  return {
    sorterVal: ref(null),

    filtersVal: ref({}),

    pageVal: ref(1),

    pageSizeVal: ref(10),
  };
}
