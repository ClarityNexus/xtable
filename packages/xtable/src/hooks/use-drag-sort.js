import { onScopeDispose } from 'vue';
import { useRowDrag } from './use-row-drag';
import { useColumnDrag } from './use-column-drag';

/**
 * 组合行列拖拽，并在当前作用域销毁时释放全部拖拽资源
 * @param {object} options - 行列拖拽共享依赖
 * @returns {{
 *   initRowDrag: () => void,
 *   initColumnDrag: () => void,
 *   destroyDragSort: () => void
 * }} 行列初始化与统一销毁接口
 */
export function useDragSort(options) {
  const rowDrag = useRowDrag(options);

  const columnDrag = useColumnDrag(options);

  // --- 方法 ---
  /**
   * 销毁行拖拽与列拖拽资源
   */
  function destroyDragSort() {
    rowDrag.destroy();
    columnDrag.destroy();
  }

  // --- 生命周期 ---
  onScopeDispose(destroyDragSort);

  return {
    initRowDrag: rowDrag.init,
    initColumnDrag: columnDrag.init,
    destroyDragSort,
  };
}
