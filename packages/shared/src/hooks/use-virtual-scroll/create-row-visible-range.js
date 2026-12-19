import { unref } from 'vue';

/**
 * 行虚滚可见窗口计算器（半开区间 + 稳定边界 + 等高快路径）
 * @param {object} options - 尺寸索引与缓冲读取
 * @param {() => number} options.getRowCount - 当前行数
 * @param {() => { n: number, query: Function, find: Function }} options.getRowFT - Fenwick 索引
 * @param {() => { before: number, after: number }} options.getBufferPads - 视口前后像素缓冲
 * @param {() => { before: number, after: number }} options.resolveBufferRowPads - 等高快路径前后行数缓冲
 * @param {() => string} options.getEstimateStrategy - 估算策略
 * @param {() => boolean} options.isEstimateRefined - 估算是否已修正
 * @param {() => boolean} options.hasVariableHeights - 是否已出现变高
 * @param {() => number} options.getDefaultRowHeight - 默认行高
 * @returns {{
 *   calcVisibleRowRange: (scrollTop: number, clientHeight: number) => { start: number, end: number },
 *   clearVisibleRange: () => void
 * }} 可见行范围计算器与清空缓存方法
 */
export function createRowVisibleRange({
  getRowCount,
  getRowFT,
  getBufferPads,
  resolveBufferRowPads,
  getEstimateStrategy,
  isEstimateRefined,
  hasVariableHeights,
  getDefaultRowHeight,
}) {
  let lastVisibleRange = null;

  let lastVisibleN = 0;

  /**
   * 在相邻窗口边界附近保留上一范围，减少尺寸抖动造成的切换
   * @param {number} start - 候选可见起始行（含缓冲）
   * @param {number} end - 候选可见结束行（半开区间）
   * @param {number} clampedScrollTop - 钳制后的滚动顶距
   * @param {number} viewBottom - 视口底部对应的累计偏移
   * @returns {{ start: number, end: number }} 稳定边界修正后的半开可见范围
   */
  function shrinkByStableBoundary(start, end, clampedScrollTop, viewBottom) {
    const n = getRowCount();

    const rowFT = getRowFT();

    if (
      start !== lastVisibleRange.start &&
      Math.abs(start - lastVisibleRange.start) === 1 &&
      lastVisibleRange.start >= 0 &&
      lastVisibleRange.start < n
    ) {
      // rowFT.query(i) 已是前 i 行高度和，即第 i 行（0-based）顶部偏移
      const b =
        start > lastVisibleRange.start
          ? rowFT.query(lastVisibleRange.start + 1)
          : rowFT.query(lastVisibleRange.start);

      if (Math.abs(b - clampedScrollTop) <= 8) start = lastVisibleRange.start;
    }

    if (
      end !== lastVisibleRange.end &&
      Math.abs(end - lastVisibleRange.end) === 1 &&
      lastVisibleRange.end >= 0 &&
      lastVisibleRange.end < n
    ) {
      const b =
        end > lastVisibleRange.end
          ? rowFT.query(lastVisibleRange.end + 1)
          : rowFT.query(lastVisibleRange.end);

      if (Math.abs(b - viewBottom) <= 8) end = lastVisibleRange.end;
    }

    return { start, end };
  }

  /**
   * 在固定等高且未修正估算时直接计算窗口，避免前缀和查找
   * @param {number} scrollTop - 纵向滚动位置
   * @param {number} clientHeight - 视口高度
   * @param {number} n - 当前行数
   * @returns {{ start: number, end: number }|null} 等高快路径下的半开范围，不满足条件时为 null
   */
  function tryFastPath(scrollTop, clientHeight, n) {
    const { before: bufBefore, after: bufAfter } = resolveBufferRowPads();

    if (
      getEstimateStrategy() !== 'fixed' ||
      isEstimateRefined() ||
      hasVariableHeights()
    )
      return null;

    const h = getDefaultRowHeight();

    const top = Math.max(
      0,
      Math.min(scrollTop, Math.max(0, n * h - clientHeight)),
    );

    const start = Math.max(0, Math.floor(top / h) - bufBefore);

    const end = Math.min(n, Math.ceil((top + clientHeight) / h) + bufAfter);

    lastVisibleRange = { start, end };
    lastVisibleN = n;

    return { start, end };
  }

  /**
   * 使用像素缓冲计算可变行高窗口
   * @param {number} scrollTop - 纵向滚动位置
   * @param {number} clientHeight - 视口高度
   * @param {number} n - 当前行数
   * @returns {{ start: number, end: number }} 含像素缓冲的半开可见范围
   */
  function calcVariableRowRange(scrollTop, clientHeight, n) {
    const rowFT = getRowFT();

    const totalHeight = rowFT.n > 0 ? rowFT.query(rowFT.n) : 0;

    const clampedScrollTop = Math.min(
      Math.max(0, scrollTop),
      Math.max(0, totalHeight - clientHeight),
    );

    const viewBottom = clampedScrollTop + clientHeight;

    const pads = getBufferPads();

    const bufferBefore = Math.max(0, pads.before);

    const bufferAfter = Math.max(0, pads.after);

    const rangeTop = Math.max(0, clampedScrollTop - bufferBefore);

    const rangeBottom = Math.min(totalHeight, viewBottom + bufferAfter);

    let start = rowFT.find(rangeTop + Number.EPSILON * Math.max(1, rangeTop));

    if (bufferBefore === 0) start = Math.max(0, start - 1);

    let end = Math.min(
      n,
      (rangeBottom > 0 ? rowFT.find(rangeBottom) : 0) +
        (bufferAfter === 0 ? 2 : 1),
    );

    start = Math.min(start, Math.max(0, n - 1));

    if (lastVisibleRange && lastVisibleN === n) {
      ({ start, end } = shrinkByStableBoundary(
        start,
        end,
        rangeTop,
        rangeBottom,
      ));
    }

    lastVisibleRange = { start, end };
    lastVisibleN = n;

    return { start, end };
  }

  /**
   * 计算包含缓冲行的半开可见范围
   * @param {number} scrollTop - 纵向滚动位置
   * @param {number} clientHeight - 视口高度
   * @returns {{ start: number, end: number }} 半开区间 [start, end) 的可见行范围
   */
  function calcVisibleRowRange(scrollTop, clientHeight) {
    const n = getRowCount();

    if (n === 0) {
      lastVisibleRange = null;
      lastVisibleN = 0;

      return { start: 0, end: 0 };
    }

    if (!Number.isFinite(scrollTop) || !Number.isFinite(clientHeight)) {
      return lastVisibleRange ?? { start: 0, end: 0 };
    }

    clientHeight = Math.max(0, clientHeight);

    return (
      tryFastPath(scrollTop, clientHeight, n) ??
      calcVariableRowRange(scrollTop, clientHeight, n)
    );
  }

  return {
    calcVisibleRowRange,
    clearVisibleRange: () => {
      lastVisibleRange = null;
      lastVisibleN = 0;
    },
  };
}

/**
 * 绑定像素缓冲读取器，缺省为 200px
 * @param {import('vue').MaybeRefOrGetter<number|undefined>|number|undefined} bufferRef - 像素缓冲 ref 或值
 * @returns {() => number} 读取非负像素缓冲的函数
 */
export function bindBufferPx(bufferRef) {
  return () => unref(bufferRef) ?? 200;
}

/**
 * 绑定行高估算策略读取器，缺省为 fixed
 * @param {import('vue').MaybeRefOrGetter<string|undefined>|string|undefined} estimateStrategyRef - 估算策略 ref 或值
 * @returns {() => string} 读取当前估算策略名的函数
 */
export function bindEstimateStrategy(estimateStrategyRef) {
  return () => unref(estimateStrategyRef) ?? 'fixed';
}
