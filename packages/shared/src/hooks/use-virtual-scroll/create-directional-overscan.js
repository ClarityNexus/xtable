/** 滚动中沿前进方向放大的 overscan 倍率 */
const FORWARD_OVERSCAN_SCALE = 2;

/**
 * 按滚动方向生成前后 overscan 倍率，停下或方向未知时对称
 * @param {number} direction - 正数向前、负数向后、0 为对称
 * @returns {{ before: number, after: number }} 前后倍率
 */
function resolveAxisOverscan(direction) {
  if (direction > 0) return { before: 1, after: FORWARD_OVERSCAN_SCALE };

  if (direction < 0) return { before: FORWARD_OVERSCAN_SCALE, after: 1 };

  return { before: 1, after: 1 };
}

/**
 * 跟踪双轴滚动方向，并在停下后恢复对称缓冲
 * @param {{ setOverscan?: Function }} rowVirtual - 行虚拟化能力
 * @param {{ setOverscan?: Function }} columnVirtual - 列虚拟化能力
 * @returns {{
 *   apply: (scrollTop: number, scrollLeft: number, prevTop: number, prevLeft: number) => void,
 *   reset: () => void
 * }} 方向缓冲控制器
 */
export function createDirectionalOverscan(rowVirtual, columnVirtual) {
  let scrollDirY = 0;

  let scrollDirX = 0;

  /**
   * 将行列 overscan 恢复为对称缓冲
   */
  function reset() {
    scrollDirY = 0;
    scrollDirX = 0;
    rowVirtual.setOverscan?.({ before: 1, after: 1 });
    columnVirtual.setOverscan?.({ before: 1, after: 1 });
  }

  /**
   * 按本次滚动方向加大前方缓冲
   * @param {number} scrollTop - 当前纵向偏移
   * @param {number} scrollLeft - 当前横向偏移
   * @param {number} prevTop - 上次纵向偏移
   * @param {number} prevLeft - 上次横向偏移
   */
  function apply(scrollTop, scrollLeft, prevTop, prevLeft) {
    if (scrollTop !== prevTop) scrollDirY = scrollTop > prevTop ? 1 : -1;

    if (scrollLeft !== prevLeft) scrollDirX = scrollLeft > prevLeft ? 1 : -1;

    rowVirtual.setOverscan?.(resolveAxisOverscan(scrollDirY));

    columnVirtual.setOverscan?.(resolveAxisOverscan(scrollDirX));
  }

  return { apply, reset };
}
