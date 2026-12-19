import { ref, unref } from 'vue';
import { createDirectionalOverscan } from './create-directional-overscan';

/**
 * 默认滚动停止判定间隔，单位为毫秒
 * @type {number}
 */
const SCROLL_STOP_THRESHOLD = 100;

/**
 * 同步双轴虚拟窗口、滚动快照与加载检查，并管理滚动结束调度
 * @param {object} options - 双轴同步配置
 * @param {() => boolean} options.getIsDestroyed - 查询销毁状态的函数
 * @param {number|import('vue').Ref<number>} [options.delay] - 滚动停止判定延迟
 * @param {number|import('vue').Ref<number>} [options.updateInterval] - 窗口更新节流间隔
 * @param {boolean|import('vue').Ref<boolean>} options.isVirtualScrollY - 纵向虚拟化开关
 * @param {boolean|import('vue').Ref<boolean>} options.isVirtualScrollX - 横向虚拟化开关
 * @param {{
 *   startY: import('vue').Ref<number>,
 *   isVirtualized: import('vue').Ref<boolean>,
 *   rowFT: {
 *     n: number,
 *     tree: Float64Array,
 *     _highestBit: number,
 *     update: function(number, number): void,
 *     query: function(number): number,
 *     range: function(number, number): number,
 *     find: function(number): number,
 *     rebuild: function(Array<number>): void
 *   },
 *   rowHeights: Array<number>,
 *   getDefaultRowHeight: () => number,
 *   getMinItemSize: () => number,
 *   calcVisibleRowRange: (scrollTop: number, clientHeight: number) => {
 *     start: number,
 *     end: number
 *   },
 *   updateActualHeight: () => void,
 *   updateTranslateY: (start: number) => void,
 *   initRowFT: () => void,
 *   attachRowResizeObserver: (reapplyWindow: () => void, onMeasurementsReady?: () => void) => void,
 *   observeRows: () => void,
 *   observeRowElement: (el: Element|null|undefined) => void,
 *   unobserveRowElement: (el: Element|null|undefined) => void,
 *   scrollY: (rowIndex: number) => void,
 *   updateItemsSize: (reapplyWindow: () => void) => void,
 *   resetEstimateState: () => void,
 *   disconnectRowObserver: () => void
 * }} options.rowVirtual - 行虚拟化能力
 * @param {{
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
 *   getColumnLeft: (columnIndex: number) => number
 * }} options.columnVirtual - 列虚拟化能力
 * @param {import('vue').Ref<number>} options.visibleEndY - 可见行排他终点引用
 * @param {(scrollTop: number, scrollHeight: number, clientHeight: number, skipInfiniteScroll: boolean) => void} options.handleInfiniteScroll - 触底加载检查函数
 * @param {() => Element|null} options.getScrollEl - 获取滚动容器的函数
 * @param {() => void} [options.onScrollEnd] - 用户滚动结束后的回调（冲刷推迟的测量补偿）
 * @returns {{
 *   isScrolling: import('vue').Ref<boolean>,
 *   lastScrollSnapshot: {
 *     top: number,
 *     left: number,
 *     height: number,
 *     width: number
 *   },
 *   onVirtualScroll: (snapshot: {
 *     scrollTop: number,
 *     scrollLeft: number,
 *     clientHeight: number,
 *     clientWidth: number,
 *     scrollHeight: number
 *   }, options?: {skipInfiniteScroll?: boolean}) => void,
 *   refreshVisibleWindow: () => void,
 *   syncScrollPositionFromDom: () => void,
 *   resetScrollPosition: () => void,
 *   resetSyncState: () => void,
 *   refreshWindowAfterAppend: () => void,
 *   applyRowVirtualWindow: (scrollTop: number, clientHeight: number) => void,
 *   disposeScrollSync: () => void
 * }} 滚动状态、快照与窗口同步方法
 */
export function useSyncAxes({
  getIsDestroyed,
  delay,
  updateInterval,
  isVirtualScrollY,
  isVirtualScrollX,
  rowVirtual,
  columnVirtual,
  visibleEndY,
  handleInfiniteScroll,
  getScrollEl,
  onScrollEnd,
}) {
  const isScrolling = ref(false);

  let isRafScheduled = false;

  let scrollingRafId = null;

  let lastScrollTimestamp = 0;

  let lastUpdateTime = 0;

  let lastUpdateScrollTop = NaN;

  let lastUpdateClientHeight = NaN;

  let pendingScroll = null;

  let updateTimer = null;

  const lastScrollSnapshot = {
    top: 0,
    left: 0,
    height: 0,
    width: 0,
  };

  const overscan = createDirectionalOverscan(rowVirtual, columnVirtual);

  /**
   * 取消滚动结束检查的动画帧并清空调度标记
   */
  function disposeScrollSync() {
    isRafScheduled = false;

    if (scrollingRafId !== null) cancelAnimationFrame(scrollingRafId);

    scrollingRafId = null;
    if (updateTimer !== null) clearTimeout(updateTimer);

    updateTimer = null;
    pendingScroll = null;
  }

  /**
   * 清空滚动快照、节流记录与滚动状态，并取消待执行检查
   */
  function resetSyncState() {
    isScrolling.value = false;
    overscan.reset();
    lastScrollSnapshot.top = 0;
    lastScrollSnapshot.left = 0;
    lastScrollSnapshot.height = 0;
    lastScrollSnapshot.width = 0;
    lastUpdateScrollTop = NaN;
    lastUpdateClientHeight = NaN;
    lastUpdateTime = 0;
    lastScrollTimestamp = 0;
    disposeScrollSync();
  }

  /**
   * 更新纵向窗口索引并同步内容平移位置
   * @param {number} scrollTop - 纵向滚动偏移
   * @param {number} clientHeight - 视口高度
   */
  function applyRowVirtualWindow(scrollTop, clientHeight) {
    const { start, end } = rowVirtual.calcVisibleRowRange(
      scrollTop,
      clientHeight,
    );

    if (start !== rowVirtual.startY.value || end !== visibleEndY.value) {
      rowVirtual.startY.value = start;
      visibleEndY.value = end;
    }

    rowVirtual.updateTranslateY(start);
  }

  /**
   * 更新双轴窗口和加载检查，主动刷新不参与滚动状态判定
   * @param {object} snapshot - 滚动位置与视口尺寸
   * @param {number} snapshot.scrollTop - 纵向偏移
   * @param {number} snapshot.scrollLeft - 横向偏移
   * @param {number} snapshot.clientHeight - 视口高度
   * @param {number} snapshot.clientWidth - 视口宽度
   * @param {number} snapshot.scrollHeight - 内容高度
   * @param {boolean} skipInfiniteScroll - 是否跳过加载检查
   */
  function applyScrollSnapshot(
    { scrollTop, scrollLeft, clientHeight, clientWidth, scrollHeight },
    skipInfiniteScroll,
  ) {
    if (unref(isVirtualScrollY)) {
      if (
        skipInfiniteScroll ||
        scrollTop !== lastUpdateScrollTop ||
        clientHeight !== lastUpdateClientHeight
      ) {
        lastUpdateScrollTop = scrollTop;
        lastUpdateClientHeight = clientHeight;
        applyRowVirtualWindow(scrollTop, clientHeight);
      }
    }

    if (unref(isVirtualScrollX)) {
      columnVirtual.calcVisibleColumnRange(scrollLeft, clientWidth);
    }

    handleInfiniteScroll(
      scrollTop,
      scrollHeight,
      clientHeight,
      skipInfiniteScroll,
    );
  }

  /** 应用节流期间保留的最新快照，不延长真实滚动状态 */
  function flushPendingScroll() {
    if (updateTimer !== null) clearTimeout(updateTimer);

    updateTimer = null;

    const snapshot = pendingScroll;

    pendingScroll = null;

    if (!snapshot || getIsDestroyed()) return;

    lastUpdateTime = performance.now();
    applyScrollSnapshot(snapshot, false);
  }

  /**
   * 用最近快照重算窗口，不把主动刷新记成用户滚动
   */
  function reapplyLastWindow() {
    if (lastScrollSnapshot.height === 0 && lastScrollSnapshot.width === 0)
      return;

    applyScrollSnapshot(
      {
        scrollTop: lastScrollSnapshot.top,
        scrollLeft: lastScrollSnapshot.left,
        clientHeight: lastScrollSnapshot.height,
        clientWidth: lastScrollSnapshot.width,
        scrollHeight: 0,
      },
      true,
    );
  }

  /** 检查滚动结束并完成待更新窗口 */
  function checkScrollingEnd() {
    if (getIsDestroyed()) {
      isRafScheduled = false;

      return;
    }

    const threshold = unref(delay) ?? SCROLL_STOP_THRESHOLD;

    if (performance.now() - lastScrollTimestamp >= threshold) {
      flushPendingScroll();
      overscan.reset();
      isScrolling.value = false;
      isRafScheduled = false;
      reapplyLastWindow();
      onScrollEnd?.();
    } else if (typeof requestAnimationFrame !== 'undefined') {
      scrollingRafId = requestAnimationFrame(checkScrollingEnd);
    } else {
      overscan.reset();
      isScrolling.value = false;
      isRafScheduled = false;
      reapplyLastWindow();
      onScrollEnd?.();
    }
  }

  /**
   * 判断本次更新是否受节流限制，并预约尾部更新
   * @param {boolean} skipInfiniteScroll - 是否为主动刷新
   * @returns {boolean} 是否跳过本次窗口更新
   */
  function skipUpdateByInterval(skipInfiniteScroll) {
    const interval = unref(updateInterval) || 0;

    if (interval <= 0 || skipInfiniteScroll) return false;

    const now = performance.now();

    const remaining = interval - (now - lastUpdateTime);

    if (remaining > 0) {
      if (updateTimer === null)
        updateTimer = setTimeout(flushPendingScroll, remaining);

      return true;
    }

    lastUpdateTime = now;

    return false;
  }

  /**
   * 用最新几何替换待更新快照，保留未完成的加载检查
   * @param {object} snapshot - 最新滚动快照
   * @param {boolean} skipInfiniteScroll - 是否为主动刷新
   */
  function updatePendingScroll(snapshot, skipInfiniteScroll) {
    if (updateTimer !== null) clearTimeout(updateTimer);

    updateTimer = null;

    if (skipInfiniteScroll && pendingScroll) {
      pendingScroll = {
        ...snapshot,
        scrollHeight: getScrollEl()?.scrollHeight ?? pendingScroll.scrollHeight,
      };
      updateTimer = setTimeout(flushPendingScroll, 0);
    } else {
      pendingScroll = null;
    }
  }

  /**
   * 保存滚动快照并按配置更新双轴窗口和触底加载状态
   * @param {object} snapshot - 本次滚动位置与尺寸
   * @param {number} snapshot.scrollTop - 纵向滚动偏移
   * @param {number} snapshot.scrollLeft - 横向滚动偏移
   * @param {number} snapshot.clientHeight - 视口高度
   * @param {number} snapshot.clientWidth - 视口宽度
   * @param {number} snapshot.scrollHeight - 内容滚动高度
   * @param {object} [options] - 更新选项，默认为空对象
   * @param {boolean} [options.skipInfiniteScroll] - 是否跳过加载检查和节流，默认否
   */
  function onVirtualScroll(
    { scrollTop, scrollLeft, clientHeight, clientWidth, scrollHeight },
    { skipInfiniteScroll = false } = {},
  ) {
    if (getIsDestroyed()) return;

    const prevTop = lastScrollSnapshot.top;

    const prevLeft = lastScrollSnapshot.left;

    lastScrollSnapshot.top = scrollTop;
    lastScrollSnapshot.left = scrollLeft;
    lastScrollSnapshot.height = clientHeight;
    lastScrollSnapshot.width = clientWidth;

    if (!skipInfiniteScroll) {
      overscan.apply(scrollTop, scrollLeft, prevTop, prevLeft);

      if (!isScrolling.value) isScrolling.value = true;

      lastScrollTimestamp = performance.now();

      if (!isRafScheduled && typeof requestAnimationFrame !== 'undefined') {
        isRafScheduled = true;
        scrollingRafId = requestAnimationFrame(checkScrollingEnd);
      }
    }

    const snapshot = {
      scrollTop,
      scrollLeft,
      clientHeight,
      clientWidth,
      scrollHeight,
    };

    if (skipUpdateByInterval(skipInfiniteScroll)) {
      pendingScroll = snapshot;

      return;
    }

    updatePendingScroll(snapshot, skipInfiniteScroll);
    applyScrollSnapshot(snapshot, skipInfiniteScroll);
  }

  /**
   * 按当前行高与最近视口尺寸刷新窗口，并限制超出的纵向滚动位置
   */
  function refreshVisibleWindow() {
    if (getIsDestroyed()) return;

    const scrollEl = getScrollEl();

    // 空数据重置会清空快照；恢复数据时从现有容器重新取得视口。
    if (lastScrollSnapshot.height === 0 && lastScrollSnapshot.width === 0) {
      if (!scrollEl || (!scrollEl.clientHeight && !scrollEl.clientWidth))
        return;

      lastScrollSnapshot.height = scrollEl.clientHeight;
      lastScrollSnapshot.width = scrollEl.clientWidth;
      lastScrollSnapshot.left = scrollEl.scrollLeft;
    }

    const totalHeight =
      rowVirtual.rowFT.n > 0 ? rowVirtual.rowFT.query(rowVirtual.rowFT.n) : 0;

    const maxScrollTop = Math.max(0, totalHeight - lastScrollSnapshot.height);

    let currentScrollTop = scrollEl
      ? scrollEl.scrollTop
      : lastScrollSnapshot.top;

    if (currentScrollTop > maxScrollTop) {
      currentScrollTop = maxScrollTop;

      if (scrollEl) scrollEl.scrollTop = maxScrollTop;
    }

    onVirtualScroll(
      {
        scrollTop: currentScrollTop,
        scrollLeft: lastScrollSnapshot.left,
        clientHeight: lastScrollSnapshot.height,
        clientWidth: lastScrollSnapshot.width,
        scrollHeight: 0,
      },
      { skipInfiniteScroll: true },
    );
  }

  /**
   * 将滚动容器的双轴偏移归零
   */
  function resetScrollPosition() {
    const scrollEl = getScrollEl();

    if (scrollEl) {
      scrollEl.scrollTop = 0;
      scrollEl.scrollLeft = 0;
    }
  }

  /**
   * 从滚动容器读取位置和视口尺寸并刷新窗口，不触发加载
   */
  function syncScrollPositionFromDom() {
    const scrollEl = getScrollEl();

    if (!scrollEl) {
      if (unref(isVirtualScrollX) && columnVirtual.columnFT.n > 0) {
        columnVirtual.calcVisibleColumnRange(0, 0);
      }

      refreshVisibleWindow();

      return;
    }

    lastScrollSnapshot.left = scrollEl.scrollLeft;
    lastScrollSnapshot.width = scrollEl.clientWidth;
    lastScrollSnapshot.top = scrollEl.scrollTop;
    lastScrollSnapshot.height = scrollEl.clientHeight;

    onVirtualScroll(
      {
        scrollTop: lastScrollSnapshot.top,
        scrollLeft: lastScrollSnapshot.left,
        clientHeight: lastScrollSnapshot.height,
        clientWidth: lastScrollSnapshot.width,
        scrollHeight: 0,
      },
      { skipInfiniteScroll: true },
    );
  }

  /**
   * 追加数据后按实际滚动位置刷新纵向窗口，避免重新触发加载
   */
  function refreshWindowAfterAppend() {
    const scrollEl = getScrollEl();

    if (!scrollEl) {
      refreshVisibleWindow();

      return;
    }

    lastUpdateScrollTop = scrollEl.scrollTop;

    applyRowVirtualWindow(scrollEl.scrollTop, scrollEl.clientHeight);
  }

  return {
    isScrolling,
    lastScrollSnapshot,
    onVirtualScroll,
    refreshVisibleWindow,
    syncScrollPositionFromDom,
    resetScrollPosition,
    resetSyncState,
    refreshWindowAfterAppend,
    applyRowVirtualWindow,
    disposeScrollSync,
  };
}
