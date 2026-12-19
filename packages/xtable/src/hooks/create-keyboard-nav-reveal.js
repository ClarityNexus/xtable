import { nextTick } from 'vue';
import {
  escapeCssAttr,
  getColumnKey,
  VIRTUAL_EXPAND_ATTR,
  VIRTUAL_INDEX_ATTR,
  VIRTUAL_COL_KEY_ATTR,
  VIRTUAL_SPAN_ROW_ATTR,
} from '@claritynexus/shared';
import { cellCoversSpanPosition } from '../utils/cell';
import { queryAllCached } from '../utils/dom-query-cache';

/**
 * 键盘导航视口揭示：滚动对齐、虚拟窗更新与可见单元格查找
 * @param {object} options - 揭示依赖
 * @param {import('vue').Ref<HTMLElement|null>} options.tableElRef - 表格根节点
 * @param {import('vue').Ref<HTMLElement|null>} options.bodyWrapperRef - 表体容器
 * @param {import('vue').Ref<boolean>} options.isVirtualized - 纵向虚滚
 * @param {import('vue').Ref<boolean>} options.isVirtualScrollX - 横向虚滚
 * @param {import('vue').Ref<number>} options.startX - 横向虚滚起始
 * @param {import('vue').Ref<number>} options.endX - 横向虚滚结束
 * @param {(rowIndex: number, options?: { align?: string, offset?: number }) => void} options.scrollY - 纵向定位
 * @param {(columnIndex: number) => number} options.getColumnLeft - 列左偏移
 * @param {(event?: Event) => void} options.onScroll - 同步滚动视口
 * @param {() => Array<object>} options.leafColumns - 当前叶子列
 * @returns {{
 *   revealCell: (cell: HTMLElement) => void,
 *   revealAndFocus: (rowIndex: number, columnIndex: number, focus?: boolean) => void,
 *   findVisibleFocusCell: (row: number, col: number, key: string) => HTMLElement|null
 * }} 揭示与查找面
 */
export function createKeyboardNavReveal({
  tableElRef,
  bodyWrapperRef,
  isVirtualized,
  isVirtualScrollX,
  startX,
  endX,
  scrollY,
  getColumnLeft,
  onScroll,
  leafColumns,
}) {
  // --- 方法 ---
  /**
   * 调整表体滚动，使已渲染单元格完整进入可视范围
   * @param {HTMLElement} cell - 目标单元格
   */
  function revealCell(cell) {
    const scrollEl = bodyWrapperRef.value;

    if (!scrollEl || !cell) return;

    const viewport = scrollEl.getBoundingClientRect();

    const rect = cell.getBoundingClientRect();

    const top = viewport.top + scrollEl.clientTop;

    const bottom = top + scrollEl.clientHeight;

    if (rect.top < top) scrollEl.scrollTop += rect.top - top;
    else if (rect.bottom > bottom) scrollEl.scrollTop += rect.bottom - bottom;

    const row = cell.closest('tr');

    let fixedLeft = 0;

    let fixedRight = 0;

    if (row) {
      queryAllCached(row, 'td.clarity-xtable--body-cell-fixed-left').forEach(
        (el) => {
          fixedLeft += el.offsetWidth;
        },
      );
      queryAllCached(row, 'td.clarity-xtable--body-cell-fixed-right').forEach(
        (el) => {
          fixedRight += el.offsetWidth;
        },
      );
    }

    const viewLeft = viewport.left + scrollEl.clientLeft + fixedLeft;

    const viewRight =
      viewport.left + scrollEl.clientLeft + scrollEl.clientWidth - fixedRight;

    if (rect.left < viewLeft) scrollEl.scrollLeft += rect.left - viewLeft;
    else if (rect.right > viewRight)
      scrollEl.scrollLeft += rect.right - viewRight;
  }

  /**
   * 更新虚拟视口并等待渲染后显示目标单元格，可选择聚焦
   * @param {number} rowIndex - 展示行索引
   * @param {number} columnIndex - 叶子列索引
   * @param {boolean} [focus] - 是否将 DOM 焦点移至单元格，默认 true
   */
  function revealAndFocus(rowIndex, columnIndex, focus = true) {
    const scrollEl = bodyWrapperRef.value;

    if (scrollEl && isVirtualized.value) scrollY(rowIndex);

    if (
      scrollEl &&
      isVirtualScrollX.value &&
      (columnIndex < startX.value || columnIndex >= endX.value)
    ) {
      scrollEl.scrollLeft = getColumnLeft(columnIndex);
    }

    if (scrollEl) {
      onScroll({
        scrollTop: scrollEl.scrollTop,
        scrollLeft: scrollEl.scrollLeft,
        scrollWidth: scrollEl.scrollWidth,
        scrollHeight: scrollEl.scrollHeight,
        clientWidth: scrollEl.clientWidth,
        clientHeight: scrollEl.clientHeight,
      });
    }

    /**
     * 在虚拟化窗口就绪后查找并聚焦目标单元格，最多重试三次
     * @param {number} attempt - 当前重试次数
     */
    function focusAfterReveal(attempt = 0) {
      nextTick(() => {
        const root = tableElRef.value;

        if (!root) return;

        const row = root.querySelector(
          `tr.clarity-xtable--row[${VIRTUAL_INDEX_ATTR}="${rowIndex}"]:not([${VIRTUAL_EXPAND_ATTR}])`,
        );

        if (!row) {
          if (isVirtualized.value && attempt < 3) {
            focusAfterReveal(attempt + 1);

            return;
          }

          return;
        }

        const columnKey = getColumnKey(leafColumns()[columnIndex], columnIndex);

        const cell =
          row.querySelector(
            `td[${VIRTUAL_COL_KEY_ATTR}="${escapeCssAttr(columnKey)}"]`,
          ) ||
          queryAllCached(
            root,
            `.clarity-xtable--body-inner td[${VIRTUAL_SPAN_ROW_ATTR}]`,
          ).find((td) => cellCoversSpanPosition(td, rowIndex, columnIndex)) ||
          row.querySelector(`td[${VIRTUAL_COL_KEY_ATTR}]`);

        if (!cell) return;

        if (focus && document.activeElement !== cell)
          cell.focus({ preventScroll: true });

        if (!isVirtualized.value || !cell.hasAttribute(VIRTUAL_SPAN_ROW_ATTR))
          revealCell(cell);
      });
    }

    focusAfterReveal();
  }

  /**
   * 判断单元格是否与表体视口相交（部分可见即可）
   * @param {HTMLElement} cell - 目标单元格
   * @param {DOMRect} viewport - 表体视口矩形
   * @returns {boolean} 是否与视口相交
   */
  function cellIntersectsViewport(cell, viewport) {
    const rect = cell.getBoundingClientRect();

    return (
      rect.bottom > viewport.top &&
      rect.top < viewport.bottom &&
      rect.right > viewport.left &&
      rect.left < viewport.right
    );
  }

  /**
   * 在已渲染 DOM 中查找覆盖目标行列的可见单元格（普通 td 或合并片段）
   * @param {number} row - 展示行索引
   * @param {number} col - 叶子列索引
   * @param {string} key - 列标识
   * @returns {HTMLElement|null} 视口内可见单元格；未找到或不在视口内为 null
   */
  function findVisibleFocusCell(row, col, key) {
    const root = tableElRef.value;

    const scrollEl = bodyWrapperRef.value;

    if (!root || !scrollEl) return null;

    const viewport = scrollEl.getBoundingClientRect();

    const rowEl = root.querySelector(
      `tr.clarity-xtable--row[${VIRTUAL_INDEX_ATTR}="${row}"]:not([${VIRTUAL_EXPAND_ATTR}])`,
    );

    const direct =
      rowEl?.querySelector(
        `td[${VIRTUAL_COL_KEY_ATTR}="${escapeCssAttr(key)}"]`,
      ) || null;

    if (direct && cellIntersectsViewport(direct, viewport)) return direct;

    return (
      queryAllCached(
        root,
        `.clarity-xtable--body-inner td[${VIRTUAL_SPAN_ROW_ATTR}]`,
      ).find((cell) => {
        if (!cellCoversSpanPosition(cell, row, col, { useFragment: false }))
          return false;

        return cellIntersectsViewport(cell, viewport);
      }) || null
    );
  }

  return { revealCell, revealAndFocus, findVisibleFocusCell };
}
