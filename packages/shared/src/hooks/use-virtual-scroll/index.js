import {
  ref,
  computed,
  unref,
  watch,
  onMounted,
  onBeforeUnmount,
  nextTick,
} from 'vue';
import { useInfiniteScroll } from '../use-infinite-scroll';
import { useRowVirtual } from './use-row-virtual';
import { useColumnVirtual } from './use-column-virtual';
import { useSyncAxes } from './use-sync-axes';
import { useInfiniteTail } from './use-infinite-tail';

/** 容器宽度尚未可读时用于首屏列窗口的估算视口宽度，单位为像素 */
const DEFAULT_COLUMN_VIEWPORT_WIDTH = 1280;

/**
 * 组合行列虚拟化、滚动同步与触底加载，并管理挂载和卸载资源
 * @template {object} [T=object]
 * @param {object} options - 虚拟滚动配置
 * @param {import('vue').Ref<HTMLElement|null>} options.wrapperRef - 外层容器的响应式引用
 * @param {import('vue').Ref<T[]>} options.data - 行数据的响应式引用，记录字段由业务定义并原样保留
 * @param {import('vue').Ref<number>} [options.rowEpoch] - 原地数据更新的版本引用
 * @param {import('vue').Ref<number>|number} [options.structureEpoch] - 结构/次序修订代数，等长换引用时驱动全量行高重建
 * @param {boolean|import('vue').Ref<boolean>} options.isVirtualScrollY - 纵向虚拟化开关
 * @param {boolean|import('vue').Ref<boolean>} options.isVirtualScrollX - 横向虚拟化开关
 * @param {import('vue').Ref<Array<number>>} [options.virtualColumnWidths] - 列宽列表的响应式引用
 * @param {number|import('vue').Ref<number>} options.itemHeight - 默认行高
 * @param {number|import('vue').Ref<number>} options.buffer - 纵向缓冲像素数
 * @param {number|import('vue').Ref<number>} [options.columnBuffer] - 横向缓冲列数，默认为零
 * @param {string|import('vue').Ref<string>} [options.estimateRowHeight] - 行高估算策略，默认为 fixed
 * @param {number|import('vue').Ref<number>} [options.delay] - 滚动结束判定延迟
 * @param {number|import('vue').Ref<number>} [options.updateInterval] - 窗口更新间隔
 * @param {boolean|import('vue').Ref<boolean>} [options.infiniteScroll] - 触底加载开关
 * @param {number|import('vue').Ref<number>} [options.infiniteDistance] - 触底加载距离阈值
 * @param {boolean|import('vue').Ref<boolean>} [options.infiniteDisabled] - 触底加载禁用状态
 * @param {(row: T, index: number) => unknown} [options.getRowKey] - 获取稳定行键的函数，键类型由调用方定义并用于 Map 缓存
 * @param {boolean|import('vue').Ref<boolean>} [options.skipUniformRowKeys] - 等高缓存下允许省略行键读取，调用方须保证不依赖读取副作用
 * @param {() => unknown} [options.onLoadMore] - 触底加载回调，返回值不参与加载锁管理
 * @param {string} options.scrollContainer - 滚动容器选择器
 * @param {string} options.actualContainer - 高度占位容器选择器
 * @param {string} options.translateContainer - 内容容器选择器（纵向用 relative top 偏移）
 * @param {number|import('vue').Ref<number>} [options.pinnedPrefixCount] - 表内顶部钉住行数
 * @returns {{
 *   list: import('vue').ComputedRef<T[]>,
 *   startY: import('vue').Ref<number>,
 *   listStartY: import('vue').ComputedRef<number>,
 *   startX: import('vue').Ref<number>,
 *   endX: import('vue').Ref<number>,
 *   totalColumnWidth: import('vue').Ref<number>,
 *   scrollY: (rowIndex: number, options?: { alignCenter?: boolean }) => void,
 *   observeRowElement: (el: Element|null|undefined) => void,
 *   unobserveRowElement: (el: Element|null|undefined) => void,
 *   isScrolling: import('vue').Ref<boolean>,
 *   isVirtualized: import('vue').Ref<boolean>,
 *   isLoadingMore: import('vue').Ref<boolean>,
 *   resetState: () => void,
 *   resyncRowCount: (newLen: number, oldLen: number) => void,
 *   updateItemsSize: () => void,
 *   syncScrollPositionFromDom: () => void,
 *   rebuildColumnFT: () => void,
 *   getColumnLeft: (columnIndex: number) => number,
 *   onVirtualScroll: (snapshot: {
 *     scrollTop: number,
 *     scrollLeft: number,
 *     clientHeight: number,
 *     clientWidth: number,
 *     scrollHeight: number
 *   }, options?: {skipInfiniteScroll?: boolean}) => void
 * }} 可见数据、虚拟化状态与滚动操作方法
 */
export function useVirtualScroll({
  wrapperRef,
  data,
  rowEpoch,
  structureEpoch,
  isVirtualScrollY,
  isVirtualScrollX,
  virtualColumnWidths,
  itemHeight,
  buffer,
  columnBuffer = 0,
  estimateRowHeight = 'fixed',
  delay,
  updateInterval,
  infiniteScroll,
  infiniteDistance,
  infiniteDisabled,
  getRowKey,
  skipUniformRowKeys,
  onLoadMore,
  scrollContainer,
  actualContainer,
  translateContainer,
  pinnedPrefixCount = 0,
}) {
  // --- DOM 访问（一次性缓存，避免每帧 querySelector） ---
  let cachedScrollEl = null;

  let cachedActualEl = null;

  let cachedInnerEl = null;

  let virtualizeTimer = null;

  let isDestroyed = false;

  /**
   * 查询虚拟滚动是否已卸载
   * @returns {boolean} 是否已销毁
   */
  const getIsDestroyed = () => isDestroyed;

  /**
   * 获取缓存的滚动容器
   * @returns {Element|null} 滚动容器或 null
   */
  const getScrollEl = () => cachedScrollEl;

  /**
   * 获取缓存的高度占位容器
   * @returns {HTMLElement|null} 高度占位容器或 null
   */
  const getActualEl = () => cachedActualEl;

  /**
   * 获取缓存的平移内容容器
   * @returns {HTMLElement|null} 内容容器或 null
   */
  const getInnerEl = () => cachedInnerEl;

  // --- 子组合 ---
  // isScrolling 由 useSyncAxes 创建；行测量经此门控在滚动中推迟锚点补偿
  const scrollingGate = {
    /**
     * 读取当前是否处于用户滚动中
     * @returns {boolean} 滚动中为 true
     */
    getIsScrolling: () => false,
  };

  const rowVirtual = useRowVirtual({
    data,
    isVirtualScrollY,
    itemHeight,
    buffer,
    estimateStrategy: estimateRowHeight,
    getRowKey,
    skipUniformRowKeys,
    getScrollEl,
    getActualEl,
    getInnerEl,
    pinnedPrefixCount,
    getIsScrolling: () => scrollingGate.getIsScrolling(),
  });

  const columnVirtual = useColumnVirtual({
    isVirtualScrollX,
    virtualColumnWidths,
    columnBuffer,
  });

  const { isLoadingMore, handleInfiniteScroll } = useInfiniteScroll({
    infiniteScroll,
    infiniteDistance,
    infiniteDisabled,
    onLoadMore,
  });

  const visibleEndY = ref(0);

  rowVirtual.initRowFT();
  visibleEndY.value = rowVirtual.calcVisibleRowRange(0, 0).end;

  /**
   * 解析横向窗口计算使用的视口宽度；DOM 未就绪时用估算值，避免 0 宽把窗口收成空
   * @param {number} [clientWidth] - 已知视口宽度
   * @returns {number} 用于列窗口计算的宽度
   */
  function resolveColumnClientWidth(clientWidth) {
    if (Number.isFinite(clientWidth) && clientWidth > 0) return clientWidth;

    const elWidth = getScrollEl()?.clientWidth;

    if (elWidth > 0) return elWidth;

    return DEFAULT_COLUMN_VIEWPORT_WIDTH;
  }

  /**
   * 重建列宽索引，并按当前或估算视口刷新横向窗口
   * @param {number} [scrollLeft] - 横向滚动偏移
   * @param {number} [clientWidth] - 视口宽度
   */
  function syncColumnWindow(scrollLeft = 0, clientWidth = 0) {
    columnVirtual.initColumnFT();

    if (!unref(isVirtualScrollX) || columnVirtual.columnFT.n === 0) return;

    columnVirtual.calcVisibleColumnRange(
      Number.isFinite(scrollLeft) ? scrollLeft : 0,
      resolveColumnClientWidth(clientWidth),
    );
  }

  syncColumnWindow(0, 0);

  const syncAxes = useSyncAxes({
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
    onScrollEnd: () => rowVirtual.flushDeferredMeasurements(),
  });

  const {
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
  } = syncAxes;

  scrollingGate.getIsScrolling = () => isScrolling.value;

  // --- DOM 缓存函数 ---
  /**
   * 按配置选择器刷新虚拟滚动使用的 DOM 缓存
   */
  function refreshCachedEls() {
    cachedScrollEl = wrapperRef.value?.querySelector(scrollContainer) ?? null;
    cachedActualEl = wrapperRef.value?.querySelector(actualContainer) ?? null;
    cachedInnerEl = wrapperRef.value?.querySelector(translateContainer) ?? null;
  }

  let plainRows = null;

  let plainEpoch = -1;

  let plainList = null;

  // --- 派生数据（computed） ---
  /**
   * 钉住前缀与窗口起点取大，作为实际渲染切片起点
   * @returns {number} 列表零基起点
   */
  function resolveListStartY() {
    if (!unref(isVirtualScrollY)) return 0;

    const pinned = Math.max(0, unref(pinnedPrefixCount) || 0);

    return Math.max(rowVirtual.startY.value, pinned);
  }

  const listStartY = computed(() => resolveListStartY());

  const list = computed(() => {
    const epoch = rowEpoch ? rowEpoch.value : 0;

    const rows = data.value;

    if (!unref(isVirtualScrollY)) {
      if (plainRows !== rows) {
        plainRows = rows;
        plainEpoch = epoch;
        plainList = rows;

        return rows;
      }

      // 仅换列表外壳身份以通知下游；行对象已就地/retarget，避免深拷贝
      if (plainEpoch !== epoch) {
        plainEpoch = epoch;
        plainList = rows.slice();
      }

      return plainList;
    }

    const start = resolveListStartY();

    const end = visibleEndY.value;

    return rows.slice(start, Math.max(start, end));
  });

  // --- 公开方法 ---
  /**
   * 重置窗口、加载与滚动状态，并根据当前数据重建行高索引
   */
  function resetState() {
    rowVirtual.startY.value = 0;
    visibleEndY.value = 0;
    rowVirtual.isVirtualized.value = false;
    isLoadingMore.value = false;
    resetSyncState();

    resetScrollPosition();

    rowVirtual.initRowFT();
    rowVirtual.updateActualHeight();

    visibleEndY.value = rowVirtual.calcVisibleRowRange(0, 0).end;

    syncColumnWindow(0, lastScrollSnapshot.width);

    const tableEl = getInnerEl();

    if (tableEl) {
      tableEl.style.transform = '';
      tableEl.style.marginTop = '';
      tableEl.style.top = '';
    }
  }

  const { applyRowCountChange } = useInfiniteTail({
    data,
    rowEpoch,
    structureEpoch,
    infiniteScroll,
    rowVirtual,
    isLoadingMore,
    lastScrollSnapshot,
    getScrollEl,
    getIsDestroyed,
    refreshVisibleWindow,
    refreshWindowAfterAppend,
    resetState,
  });

  /**
   * 同引用改长度时走增量 append/shrink，避免无脑 resetState + 全量 initRowFT
   * @param {number} newLen - 新行数
   * @param {number} oldLen - 原行数
   */
  function resyncRowCount(newLen, oldLen) {
    if (newLen === 0) {
      resetState();

      return;
    }

    applyRowCountChange(newLen, oldLen ?? 0);
  }

  /**
   * 重新测量当前行元素并在尺寸变化时刷新可见窗口
   */
  function updateItemsSize() {
    rowVirtual.updateItemsSize(refreshVisibleWindow);
  }

  /**
   * 重建列宽索引，并在横向虚拟化启用时同步当前滚动位置
   */
  function rebuildColumnFT() {
    columnVirtual.initColumnFT();

    if (!unref(isVirtualScrollX)) return;

    const scrollEl = getScrollEl();

    if (scrollEl) {
      syncScrollPositionFromDom();

      return;
    }

    syncColumnWindow(lastScrollSnapshot.left, lastScrollSnapshot.width);
  }

  /**
   * 初始化列宽与占位高度，渲染后观察行尺寸并同步首次滚动窗口
   */
  function initialize() {
    rowVirtual.updateActualHeight();
    syncColumnWindow(
      getScrollEl()?.scrollLeft ?? 0,
      getScrollEl()?.clientWidth,
    );

    nextTick(() => {
      if (isDestroyed) return;

      let virtualizeDeferred = true;

      /**
       * 在测量就绪或超时后幂等启用虚拟化，卸载后不再更新
       */
      function scheduleVirtualizeEnabled() {
        if (!isDestroyed && virtualizeDeferred) {
          rowVirtual.isVirtualized.value = true;
          virtualizeDeferred = false;
        }
      }

      rowVirtual.attachRowResizeObserver(
        refreshVisibleWindow,
        scheduleVirtualizeEnabled,
      );

      // 降级兜底：若 ResizeObserver 始终未触发（如所有行高等于默认值，或挂载时容器隐藏），则在超时后仍启用虚拟化。外层 data.value.length > 0 守卫防止表格为空时调度，scheduleVirtualizeEnabled 本身幂等，重复调用无副作用
      if (
        virtualizeDeferred &&
        unref(isVirtualScrollY) &&
        data.value.length > 0
      ) {
        virtualizeTimer = setTimeout(() => {
          scheduleVirtualizeEnabled();
        }, 300);
      }

      rowVirtual.observeRows();

      const scrollEl = getScrollEl();

      if (scrollEl) {
        onVirtualScroll(
          {
            scrollTop: scrollEl.scrollTop,
            scrollLeft: scrollEl.scrollLeft,
            clientHeight: scrollEl.clientHeight,
            clientWidth: scrollEl.clientWidth,
            scrollHeight: scrollEl.scrollHeight,
          },
          { skipInfiniteScroll: true },
        );
      }
    });
  }

  // --- 监听 & 配置变化 ---
  watch(
    () => [unref(itemHeight), unref(estimateRowHeight)],
    () => {
      rowVirtual.resetEstimateState();
      rowVirtual.initRowFT();
      rowVirtual.updateActualHeight();
      applyRowVirtualWindow(lastScrollSnapshot.top, lastScrollSnapshot.height);
    },
  );

  watch(
    () => unref(buffer),
    () => {
      applyRowVirtualWindow(lastScrollSnapshot.top, lastScrollSnapshot.height);
    },
  );

  watch(
    () => unref(columnBuffer),
    () => {
      columnVirtual.calcVisibleColumnRange(
        lastScrollSnapshot.left,
        lastScrollSnapshot.width,
      );
    },
  );

  watch(
    () => virtualColumnWidths?.value,
    () => {
      rebuildColumnFT();
    },
  );

  watch(
    () => unref(isVirtualScrollY),
    (enabled) => {
      if (enabled) {
        rowVirtual.initRowFT();
        rowVirtual.updateActualHeight();
        rowVirtual.attachRowResizeObserver(refreshVisibleWindow);
        rowVirtual.isVirtualized.value = true;
        applyRowVirtualWindow(
          lastScrollSnapshot.top,
          lastScrollSnapshot.height,
        );
        nextTick(refreshVisibleWindow);
      } else {
        rowVirtual.disconnectRowObserver();
        rowVirtual.updateActualHeight();

        const innerEl = getInnerEl();

        if (innerEl) {
          innerEl.style.transform = '';
          innerEl.style.marginTop = '';
          innerEl.style.top = '';
        }

        nextTick(() => {
          if (isDestroyed) return;

          rowVirtual.isVirtualized.value = false;
        });
      }
    },
  );

  watch(
    () => unref(pinnedPrefixCount),
    () => {
      if (!unref(isVirtualScrollY)) return;

      applyRowVirtualWindow(lastScrollSnapshot.top, lastScrollSnapshot.height);
    },
  );

  watch(
    () => unref(isVirtualScrollX),
    (enabled) => {
      if (enabled) {
        syncColumnWindow(
          getScrollEl()?.scrollLeft ?? lastScrollSnapshot.left,
          getScrollEl()?.clientWidth ?? lastScrollSnapshot.width,
        );
        syncScrollPositionFromDom();
      } else {
        columnVirtual.startX.value = 0;
        columnVirtual.endX.value = 0;
      }
    },
  );

  onMounted(() => {
    refreshCachedEls();
    initialize();
  });

  onBeforeUnmount(() => {
    isDestroyed = true;

    disposeScrollSync();

    if (virtualizeTimer !== null) clearTimeout(virtualizeTimer);

    cachedScrollEl = null;
    cachedActualEl = null;
    cachedInnerEl = null;
    plainRows = null;
    plainList = null;
  });

  // --- 对外暴露 ---
  return {
    list,
    startY: rowVirtual.startY,
    listStartY,
    startX: columnVirtual.startX,
    endX: columnVirtual.endX,
    totalColumnWidth: columnVirtual.totalColumnWidth,
    scrollY: rowVirtual.scrollY,
    observeRowElement: rowVirtual.observeRowElement,
    unobserveRowElement: rowVirtual.unobserveRowElement,
    isScrolling,
    isVirtualized: rowVirtual.isVirtualized,
    isLoadingMore,
    resetState,
    resyncRowCount,
    updateItemsSize,
    syncScrollPositionFromDom,
    rebuildColumnFT,
    getColumnLeft: columnVirtual.getColumnLeft,
    onVirtualScroll,
  };
}
