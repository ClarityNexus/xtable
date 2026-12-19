import { ref, unref } from 'vue';
import { FenwickTree } from '../../utils/fenwick-tree';

/**
 * 使用列宽前缀和计算横向可见列窗口与列起始偏移
 * @param {object} options - 横向虚拟化配置
 * @param {boolean|import('vue').Ref<boolean>} options.isVirtualScrollX - 横向虚拟化开关
 * @param {import('vue').Ref<Array<number>>} [options.virtualColumnWidths] - 列宽列表引用
 * @param {number|import('vue').Ref<number>} options.columnBuffer - 可见区两侧的缓冲列数
 * @returns {{
 *   startX: import('vue').Ref<number>,
 *   endX: import('vue').Ref<number>,
 *   totalColumnWidth: import('vue').Ref<number>,
 *   columnFT: {
 *     n: number,
 *     tree: Float64Array,
 *     _highestBit: number,
 *     update: function(number, number): void,
 *     query: function(number): number,
 *     range: function(number, number): number,
 *     find: function(number): number,
 *     rebuild: function(Array<number>): void
 *   },
 *   initColumnFT: () => void,
 *   calcVisibleColumnRange: (scrollLeft: number, clientWidth: number) => void,
 *   setOverscan: (pads?: { before?: number, after?: number }) => void,
 *   getColumnLeft: (columnIndex: number) => number
 * }} 列窗口状态、总宽度和索引操作方法
 */
export function useColumnVirtual({
  isVirtualScrollX,
  virtualColumnWidths,
  columnBuffer,
}) {
  const columnFT = new FenwickTree(0);

  let columnWidthsCache = [];

  const startX = ref(0);

  const endX = ref(0);

  const totalColumnWidth = ref(0);

  let lastUpdateScrollX = NaN;

  let lastClientWidth = NaN;

  let lastColumnBuffer = '';

  let overscanBefore = 1;

  let overscanAfter = 1;

  /**
   * 读取含方向倍率的横向缓冲列数
   * @returns {{ before: number, after: number, key: string }} 前后缓冲与缓存键
   */
  function resolveColumnBufferPads() {
    const buf = Math.max(0, Math.ceil(unref(columnBuffer) ?? 0));

    const before = Math.max(0, Math.ceil(buf * overscanBefore));

    const after = Math.max(0, Math.ceil(buf * overscanAfter));

    return { before, after, key: `${before}:${after}` };
  }

  /**
   * 更新总列宽，并在横向虚拟化启用时重建列宽前缀和
   */
  function initColumnFT() {
    lastUpdateScrollX = NaN;

    if (!virtualColumnWidths) return;

    const widths = virtualColumnWidths.value;

    totalColumnWidth.value = widths.reduce((sum, w) => sum + w, 0);

    if (!unref(isVirtualScrollX)) return;

    if (columnWidthsCache.length !== widths.length) {
      columnWidthsCache = widths.slice();
      columnFT.rebuild(columnWidthsCache);

      return;
    }

    for (let i = 0; i < widths.length; i += 1) {
      const delta = widths[i] - columnWidthsCache[i];

      if (delta !== 0) {
        columnFT.update(i + 1, delta);
        columnWidthsCache[i] = widths[i];
      }
    }
  }

  /**
   * 根据横向偏移与视口宽度更新含缓冲列的半开可见区间
   * @param {number} scrollLeft - 横向滚动偏移
   * @param {number} clientWidth - 视口宽度
   */
  function calcVisibleColumnRange(scrollLeft, clientWidth) {
    const columnCount = columnWidthsCache.length;

    if (columnCount === 0) {
      startX.value = 0;
      endX.value = 0;

      return;
    }

    if (!Number.isFinite(scrollLeft) || !Number.isFinite(clientWidth)) return;

    const pads = resolveColumnBufferPads();

    if (
      scrollLeft === lastUpdateScrollX &&
      clientWidth === lastClientWidth &&
      pads.key === lastColumnBuffer
    )
      return;

    lastUpdateScrollX = scrollLeft;
    lastClientWidth = clientWidth;
    lastColumnBuffer = pads.key;

    const rawStart = columnFT.find(scrollLeft + 1);

    const rawEnd = columnFT.find(scrollLeft + clientWidth + 1);

    const start = Math.max(0, rawStart - pads.before);

    const end = Math.min(columnCount, rawEnd + pads.after + 1);

    if (start !== startX.value || end !== endX.value) {
      startX.value = start;
      endX.value = end;
    }
  }

  /**
   * 查询指定零基列索引之前的累计宽度
   * @param {number} columnIndex - 零基列索引
   * @returns {number} 列左侧偏移，单位为像素
   */
  function getColumnLeft(columnIndex) {
    return columnIndex > 0 ? columnFT.query(columnIndex) : 0;
  }

  /**
   * 设置横向 overscan 倍率，停下后恢复对称缓冲
   * @param {{ before?: number, after?: number }} [pads] - 前后倍率，默认 1
   */
  function setOverscan({ before = 1, after = 1 } = {}) {
    if (before === overscanBefore && after === overscanAfter) return;

    overscanBefore = before;
    overscanAfter = after;
    lastColumnBuffer = '';
  }

  return {
    startX,
    endX,
    totalColumnWidth,
    columnFT,
    initColumnFT,
    calcVisibleColumnRange,
    setOverscan,
    getColumnLeft,
  };
}
