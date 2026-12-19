import { ref, unref, onBeforeUnmount } from 'vue';
import { FenwickTree } from '../../utils/fenwick-tree';
import { resolveRowDataIndex, isVirtualExpandRow } from '../../utils/dom-attr';
import {
  measureVirtualRowHeight,
  resolveVirtualMeasureRow,
} from './measure-virtual-row';
import {
  createRowVisibleRange,
  bindBufferPx,
  bindEstimateStrategy,
} from './create-row-visible-range';
import { createRowHeightIndex } from './create-row-height-index';
import { createRowResizeObserve } from './create-row-resize-observe';

/**
 * 管理行高估算、尺寸测量与前缀和索引，提供纵向窗口计算和定位能力
 * @param {object} options - 行虚拟化配置
 * @param {import('vue').Ref<Array<object>>} options.data - 行数据引用，记录字段由业务定义
 * @param {boolean|import('vue').Ref<boolean>} options.isVirtualScrollY - 纵向虚拟化开关
 * @param {number|import('vue').Ref<number>} options.itemHeight - 默认行高
 * @param {number|import('vue').Ref<number>} options.buffer - 纵向缓冲像素数
 * @param {string|import('vue').Ref<string>} [options.estimateStrategy] - 行高估算策略，默认为 fixed
 * @param {(row: object, index: number) => unknown} [options.getRowKey] - 获取稳定行键的函数，键类型由调用方定义并用于 Map 缓存
 * @param {boolean|import('vue').Ref<boolean>} [options.skipUniformRowKeys] - 等高缓存下是否允许省略行键读取，调用方须保证不依赖读取副作用
 * @param {() => Element|null} options.getScrollEl - 获取滚动容器的函数
 * @param {() => HTMLElement|null} options.getActualEl - 获取高度占位容器的函数
 * @param {() => HTMLElement|null} options.getInnerEl - 获取内容容器的函数（纵向用 relative top 偏移，避免 transform 破坏 sticky、margin 撑高滚动）
 * @param {number|import('vue').Ref<number>} [options.pinnedPrefixCount] - 表内始终渲染的顶部钉住行数，偏移与窗口切片会跳过其高度
 * @param {() => boolean} [options.getIsScrolling] - 用户是否正在滚动，滚动中推迟锚点补偿
 * @returns {{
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
 *   scrollY: (rowIndex: number, options?: { alignCenter?: boolean }) => void,
 *   updateItemsSize: (reapplyWindow: () => void) => void,
 *   flushDeferredMeasurements: () => void,
 *   setOverscan: (pads?: { before?: number, after?: number }) => void,
 *   resetEstimateState: () => void,
 *   disconnectRowObserver: () => void
 * }} 行窗口状态、尺寸索引和测量操作方法
 */
export function useRowVirtual({
  data,
  isVirtualScrollY,
  itemHeight,
  buffer,
  estimateStrategy = 'fixed',
  getRowKey,
  skipUniformRowKeys = false,
  getScrollEl,
  getActualEl,
  getInnerEl,
  pinnedPrefixCount = 0,
  getIsScrolling = () => false,
}) {
  // --- 状态 & 缓存 ---
  let resolvedItemHeight = unref(itemHeight) ?? 40;

  let isEstimateRefined = false;

  let hasVariableHeights = false;

  const rowHeights = [];

  const measuredSet = new Set();

  let minItemSize = resolvedItemHeight;

  let overscanBefore = 1;

  let overscanAfter = 1;

  let lastOffsetEl = null;

  let lastOffsetPx = NaN;

  /**
   * 获取当前估算策略解析后的默认行高
   * @returns {number} 默认行高，单位为像素
   */
  function getDefaultRowHeight() {
    return resolvedItemHeight;
  }

  /**
   * 获取用于缓冲行数计算的最小行高
   * @returns {number} 当前最小行高
   */
  function getMinItemSize() {
    return minItemSize;
  }

  /**
   * 根据最小行高将像素缓冲转换为至少一行的缓冲数量
   * @returns {number} 缓冲行数
   */
  function resolveBufferRows() {
    const px = unref(buffer) ?? 200;

    const rowHeight = getMinItemSize() || getDefaultRowHeight() || 1;

    if (rowHeight <= 0) return 1;

    return Math.max(1, Math.ceil(px / rowHeight));
  }

  /**
   * 将配置像素缓冲换算为视口前后行数，并乘上方向性 overscan
   * @returns {{ before: number, after: number }} 前后缓冲行数
   */
  function resolveBufferRowPads() {
    const rows = resolveBufferRows();

    return {
      before: Math.max(0, Math.ceil(rows * overscanBefore)),
      after: Math.max(0, Math.ceil(rows * overscanAfter)),
    };
  }

  /**
   * 读取视口前后像素缓冲，滚动方向一侧可加大
   * @returns {{ before: number, after: number }} 前后像素缓冲
   */
  function getBufferPads() {
    const px = bindBufferPx(buffer)();

    return {
      before: px * overscanBefore,
      after: px * overscanAfter,
    };
  }

  /**
   * 根据视口与缓冲规模计算稳定行键测量缓存的容量上限
   * @returns {number} 最大缓存条数
   */
  function getMaxMeasuredCache() {
    const pads = resolveBufferRowPads();

    const scrollEl = getScrollEl();

    const clientH = scrollEl ? scrollEl.clientHeight : 600;

    const visibleCount =
      Math.ceil(clientH / resolvedItemHeight) + pads.before + pads.after;

    return Math.max(visibleCount * 5, 200);
  }

  const measuredByKey = new Map();

  /**
   * 首次启用虚拟化前所需的最少已测量行数
   * @type {number}
   */
  const MIN_MEASURED_BEFORE_VIRTUALIZE = 5;

  let isDestroyed = false;

  const liveRows = new Set();

  /** 与行高索引共享：测量补偿与触摸惯性状态 */
  const anchorState = {
    pendingAnchorDelta: 0,
    anchorScrollTop: null,
    touchActive: false,
    touchSettling: false,
    anchorTimer: null,
  };

  const startY = ref(0);

  const isVirtualized = ref(false);

  const rowFT = new FenwickTree(0);

  const { calcVisibleRowRange, clearVisibleRange } = createRowVisibleRange({
    getRowCount: () => data.value.length,
    getRowFT: () => rowFT,
    getBufferPads,
    resolveBufferRowPads,
    getEstimateStrategy: bindEstimateStrategy(estimateStrategy),
    isEstimateRefined: () => isEstimateRefined,
    hasVariableHeights: () => hasVariableHeights,
    getDefaultRowHeight,
  });

  /**
   * 设置纵向 overscan 倍率，停下后恢复对称缓冲
   * @param {{ before?: number, after?: number }} [pads] - 前后倍率，默认 1
   */
  function setOverscan({ before = 1, after = 1 } = {}) {
    if (before === overscanBefore && after === overscanAfter) return;

    overscanBefore = before;
    overscanAfter = after;

    clearVisibleRange();
  }

  // --- DOM 写入 / 估算（须早于 createRowHeightIndex，避免 use-before-define） ---
  /**
   * 将行高总和写入占位容器，虚拟化关闭时清空占位高度
   */
  function updateActualHeight() {
    const el = getActualEl();

    if (!el) return;

    if (!unref(isVirtualScrollY)) {
      el.style.height = '';

      return;
    }

    el.style.height = `${rowFT.n > 0 ? rowFT.query(rowFT.n) : 0}px`;
  }

  /**
   * 按首个测量值或平均测量值修正未测量行高，并重建尺寸索引
   */
  function refineEstimate() {
    const strategy = unref(estimateStrategy) ?? 'fixed';

    if (isEstimateRefined || strategy === 'fixed') return;

    const validHeights = Array.from(
      measuredSet,
      (index) => rowHeights[index],
    ).filter((height) => height > 0);

    if (validHeights.length === 0) return;

    if (strategy === 'firstMeasured') {
      const [firstValid] = validHeights;

      resolvedItemHeight = firstValid;
    } else if (strategy === 'average') {
      resolvedItemHeight =
        validHeights.reduce((s, h) => s + h, 0) / validHeights.length;
    }

    isEstimateRefined = true;

    for (let i = 0; i < rowHeights.length; i += 1) {
      const oldH = rowHeights[i];

      if (!measuredSet.has(i) && Math.abs(oldH - resolvedItemHeight) >= 0.5) {
        rowHeights[i] = resolvedItemHeight;
      }
    }

    rowFT.rebuild(rowHeights);
    clearVisibleRange();
    updateActualHeight();
  }

  /**
   * 优先删除距当前视口最远的稳定行键测量缓存，重复键以最近测量位置为准
   * @param {number} [maxCache] - 本批次缓存容量
   */
  function trimMeasuredCache(maxCache = getMaxMeasuredCache()) {
    if (measuredByKey.size <= maxCache) return;

    const excess = measuredByKey.size - maxCache;

    const scrollTop = getScrollEl()?.scrollTop ?? 0;

    const anchor = rowFT.find(Math.max(0, scrollTop) + 0.001);

    for (let i = 0; i < excess; i += 1) {
      let farthestKey;

      let farthestDist = -1;

      for (const [key, measurement] of measuredByKey) {
        const dist = Math.abs(measurement.index - anchor);

        if (dist > farthestDist) {
          farthestDist = dist;
          farthestKey = key;
        }
      }

      if (farthestKey === undefined) break;

      measuredByKey.delete(farthestKey);
    }
  }

  const { resetRowGeometry, initRowFT, applyRowHeightUpdate } =
    createRowHeightIndex({
      data,
      getRowKey,
      skipUniformRowKeys,
      estimateStrategy,
      rowHeights,
      measuredSet,
      measuredByKey,
      rowFT,
      getResolvedItemHeight: () => resolvedItemHeight,
      setHasVariableHeights: (value) => {
        hasVariableHeights = value;
      },
      getMinItemSize: () => minItemSize,
      setMinItemSize: (value) => {
        minItemSize = value;
      },
      clearVisibleRange,
      trimMeasuredCache,
      getPendingAnchorReset: () => () => {
        anchorState.pendingAnchorDelta = 0;
        anchorState.anchorScrollTop = null;
      },
    });

  const {
    captureAnchor,
    recordAnchorDelta,
    commitMeasurementEffects,
    flushDeferredMeasurements,
    attachRowResizeObserver,
    disconnectRowObserver,
    observeRowElement,
    unobserveRowElement,
    observeRows,
  } = createRowResizeObserve({
    isVirtualScrollY,
    getScrollEl,
    getRowKey,
    getIsDestroyed: () => isDestroyed,
    getRowFT: () => rowFT,
    measuredSet,
    liveRows,
    applyRowHeightUpdate,
    refineEstimate,
    trimMeasuredCache,
    getMaxMeasuredCache,
    updateActualHeight,
    minMeasuredBeforeVirtualize: MIN_MEASURED_BEFORE_VIRTUALIZE,
    getIsEstimateRefined: () => isEstimateRefined,
    getIsScrolling,
    anchor: anchorState,
  });

  /**
   * 解析顶部钉住前缀行数（夹在合法范围内）
   * @param {number} safeStart - 已夹紧的窗口起点
   * @returns {number} 钉住行数
   */
  function resolvePinnedPrefix(safeStart) {
    const pinned = Math.max(0, unref(pinnedPrefixCount) || 0);

    return Math.min(pinned, safeStart);
  }

  /**
   * 根据窗口起点之前的累计行高更新内容容器的 top 偏移（跳过表内钉住前缀高度）
   * relative + top 不占布局高度（避免 margin 撑出底部空白），也不像 transform 那样破坏 sticky
   * @param {number} start - 可见窗口的零基起点
   */
  function updateTranslateY(start) {
    const el = getInnerEl();

    if (!el) return;

    const n = data.value.length;

    const safeStart = Math.min(start, Math.max(0, n));

    const pinned = resolvePinnedPrefix(safeStart);

    const full = safeStart > 0 ? rowFT.query(safeStart) : 0;

    const pinH = pinned > 0 ? rowFT.query(pinned) : 0;

    const offset = Math.max(0, full - pinH);

    const top = offset > 0 ? `${offset}px` : '';

    if (
      el === lastOffsetEl &&
      offset === lastOffsetPx &&
      el.style.top === top &&
      el.style.position === 'relative' &&
      !el.style.transform &&
      !el.style.marginTop
    )
      return;

    lastOffsetEl = el;
    lastOffsetPx = offset;

    if (el.style.transform) el.style.transform = '';

    if (el.style.marginTop) el.style.marginTop = '';

    el.style.position = 'relative';
    el.style.top = top;
  }

  // --- 滚动定位 & 重新测量 ---
  /**
   * 将滚动容器定位到指定行；可选垂直居中
   * @param {number} rowIndex - 零基目标行索引
   * @param {{ alignCenter?: boolean }} [options] - alignCenter 时尽量将行置于视口中部
   */
  function scrollY(rowIndex, options = {}) {
    const scrollEl = getScrollEl();

    if (!scrollEl) return;

    const top = rowIndex > 0 ? rowFT.query(rowIndex) : 0;

    if (!options.alignCenter) {
      scrollEl.scrollTop = top;

      return;
    }

    // query 为一基前缀和：零基行 i 的高度 = query(i+1) - query(i)
    const nextTop =
      rowIndex + 1 <= rowFT.n ? rowFT.query(rowIndex + 1) : undefined;

    const rowH =
      Number.isFinite(nextTop) && nextTop >= top
        ? nextTop - top
        : getDefaultRowHeight();

    const max = Math.max(0, scrollEl.scrollHeight - scrollEl.clientHeight);

    scrollEl.scrollTop = Math.min(
      max,
      Math.max(0, top - (scrollEl.clientHeight - rowH) / 2),
    );
  }

  /**
   * 读取行元素的索引与实际布局高度，并应用测量结果
   * @param {Element} rowEl - 要测量的行元素
   * @returns {boolean} 尺寸索引是否发生有效变化
   */
  function processRowNode(rowEl) {
    if (isVirtualExpandRow(rowEl)) return false;

    const measureEl = resolveVirtualMeasureRow(rowEl) ?? rowEl;

    const index = resolveRowDataIndex(measureEl);

    if (Number.isNaN(index)) return false;

    const newH = measureVirtualRowHeight(measureEl);

    return applyRowHeightUpdate(index, newH);
  }

  /**
   * 重新测量存活行，在尺寸变化时同步总高度和可见窗口
   * @param {() => void} reapplyWindow - 刷新可见窗口的函数
   */
  function updateItemsSize(reapplyWindow) {
    if (!unref(isVirtualScrollY)) return;

    const scrollEl = getScrollEl();

    if (!scrollEl) return;

    let changed = false;

    const anchor = captureAnchor();

    const maxCache = getRowKey ? getMaxMeasuredCache() : 0;

    liveRows.forEach((rowEl) => {
      if (processRowNode(rowEl)) changed = true;
    });

    if (getRowKey) trimMeasuredCache(maxCache);

    recordAnchorDelta(anchor);

    if (changed) {
      commitMeasurementEffects(reapplyWindow);
    }
  }

  // --- 重置 & 生命周期清理 ---
  /**
   * 清空测量缓存并恢复配置中的默认行高与估算状态
   */
  function resetEstimateState() {
    isEstimateRefined = false;
    resolvedItemHeight = unref(itemHeight) ?? 40;
    resetRowGeometry();
    clearVisibleRange();
    measuredByKey.clear();
    measuredSet.clear();
  }

  onBeforeUnmount(() => {
    isDestroyed = true;
    disconnectRowObserver();
    liveRows.clear();

    measuredByKey.clear();
    measuredSet.clear();

    rowHeights.length = 0;
    rowFT.rebuild([]);
  });

  return {
    startY,
    isVirtualized,
    rowFT,
    rowHeights,
    getDefaultRowHeight,
    getMinItemSize,
    calcVisibleRowRange,
    updateActualHeight,
    updateTranslateY,
    initRowFT,
    attachRowResizeObserver,
    observeRows,
    observeRowElement,
    unobserveRowElement,
    scrollY,
    updateItemsSize,
    flushDeferredMeasurements,
    setOverscan,
    resetEstimateState,
    disconnectRowObserver,
  };
}
