import { ref } from 'vue';

/**
 * 初始化行列拖动、拖动图标与行列尺寸调整的示例状态
 * @returns {{
 *   useRowDragSort: import('vue').Ref<boolean>,
 *   dragResult: import('vue').Ref<{
 *     fromKey: string|number,
 *     toKey: string|number,
 *     insertAfter: boolean
 *   }|null>,
 *   useColumnDragSort: import('vue').Ref<boolean>,
 *   columnDragResult: import('vue').Ref<{
 *     oldIndex: number,
 *     newIndex: number
 *   }|null>,
 *   useUnstableColResize: import('vue').Ref<boolean>,
 *   useSortableOptions: import('vue').Ref<boolean>,
 *   useDragIcon: import('vue').Ref<boolean>,
 *   useColumnResize: import('vue').Ref<boolean>,
 *   resizeColumnKeys: import('vue').Ref<Array<string>|null>,
 *   useRowResize: import('vue').Ref<boolean>
 * }} 拖动和尺寸调整开关及操作结果
 */
export function useTableDrag() {
  return {
    useRowDragSort: ref(false),

    dragResult: ref(null),

    useColumnDragSort: ref(false),

    columnDragResult: ref(null),

    useUnstableColResize: ref(false),

    useSortableOptions: ref(false),

    useDragIcon: ref(false),

    useColumnResize: ref(true),

    resizeColumnKeys: ref(null),

    useRowResize: ref(false),
  };
}
