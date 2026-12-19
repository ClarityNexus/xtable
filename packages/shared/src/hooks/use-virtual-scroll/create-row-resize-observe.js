import { unref } from 'vue';
import { resolveRowDataIndex, isVirtualExpandRow } from '../../utils/dom-attr';
import {
  measureVirtualRowHeight,
  resolveVirtualMeasureRow,
} from './measure-virtual-row';

/**
 * 行尺寸观察、触摸惯性下的锚点补偿，以及存活行订阅
 * @param {object} options - 虚拟滚动行测量与锚点上下文
 * @param {import('vue').MaybeRefOrGetter<boolean>|boolean} options.isVirtualScrollY - 是否启用纵向虚拟滚动
 * @param {() => Element|null|undefined} options.getScrollEl - 读取滚动容器元素
 * @param {((row: object, index: number) => string)|null|undefined} options.getRowKey - 行稳定键读取器
 * @param {() => boolean} options.getIsDestroyed - 组件是否已销毁
 * @param {() => { n: number, find: (y: number) => number, query: (i: number) => number }} options.getRowFT - 读取行高前缀和索引
 * @param {Set<number>} options.measuredSet - 已测量行索引集合
 * @param {Set<Element>} options.liveRows - 当前挂载的行 DOM 集合
 * @param {(index: number, height: number) => boolean} options.applyRowHeightUpdate - 应用单行测量并更新索引
 * @param {() => void} options.refineEstimate - 根据测量结果修正估算策略
 * @param {(maxCache?: number) => void} options.trimMeasuredCache - 裁剪行键测量缓存
 * @param {() => number} options.getMaxMeasuredCache - 读取测量缓存上限
 * @param {() => void} options.updateActualHeight - 刷新内容总高度
 * @param {number} options.minMeasuredBeforeVirtualize - 开启虚拟化前所需的最小测量行数
 * @param {() => boolean} options.getIsEstimateRefined - 估算是否已修正
 * @param {() => boolean} [options.getIsScrolling] - 用户是否正在滚动（滚轮/触控板等）
 * @param {{
 *   pendingAnchorDelta: number,
 *   anchorScrollTop: number|null,
 *   touchActive: boolean,
 *   touchSettling: boolean,
 *   anchorTimer: ReturnType<typeof setTimeout>|null
 * }} options.anchor - 与行高索引共享的锚点可变槽
 * @returns {{
 *   captureAnchor: () => { index: number, top: number, scrollTop: number }|null,
 *   recordAnchorDelta: (spot: { index: number, top: number, scrollTop: number }|null) => void,
 *   applyAnchorDelta: () => void,
 *   commitMeasurementEffects: (reapplyWindow?: () => void) => void,
 *   flushDeferredMeasurements: () => void,
 *   attachRowResizeObserver: (reapplyWindow: () => void, onMeasurementsReady?: () => void) => void,
 *   disconnectRowObserver: () => void,
 *   observeRowElement: (el: Element|null|undefined) => void,
 *   unobserveRowElement: (el: Element|null|undefined) => void,
 *   observeRows: () => void
 * }} 行观察与锚点补偿方法集合
 */
export function createRowResizeObserve({
  isVirtualScrollY,
  getScrollEl,
  getRowKey,
  getIsDestroyed,
  getRowFT,
  measuredSet,
  liveRows,
  applyRowHeightUpdate,
  refineEstimate,
  trimMeasuredCache,
  getMaxMeasuredCache,
  updateActualHeight,
  minMeasuredBeforeVirtualize,
  getIsEstimateRefined,
  getIsScrolling = () => false,
  anchor,
}) {
  let rowResizeObserver = null;

  let measurementRafId = null;

  let isRafScheduled = false;

  let deferredMeasurementFlush = false;

  /** 推迟冲刷时暂存的窗口回调（如 updateItemsSize 传入） */
  let deferredReapply = null;

  let observedRowSet = new Set();

  let observedScrollEl = null;

  let reapplyWindowFn = null;

  /**
   * 捕获首个可见行的累计偏移
   * @returns {{index: number, top: number, scrollTop: number}|null} 锚点行索引、累计顶距与当前 scrollTop，无法捕获时为 null
   */
  function captureAnchor() {
    const el = getScrollEl();

    const rowFT = getRowFT();

    if (!el || !Number.isFinite(el.scrollTop) || rowFT.n === 0) return null;

    const index = Math.min(rowFT.n - 1, rowFT.find(el.scrollTop + 0.001));

    return { index, top: rowFT.query(index), scrollTop: el.scrollTop };
  }

  /**
   * 合并测量造成的锚点偏移，用户主动移动后丢弃旧补偿
   * @param {{index: number, top: number, scrollTop: number}|null} spot - captureAnchor 捕获的锚点快照
   */
  function recordAnchorDelta(spot) {
    if (!spot) return;

    if (
      anchor.anchorScrollTop !== null &&
      anchor.anchorScrollTop !== spot.scrollTop &&
      !anchor.touchActive &&
      !anchor.touchSettling
    )
      anchor.pendingAnchorDelta = 0;

    anchor.anchorScrollTop = spot.scrollTop;
    anchor.pendingAnchorDelta += getRowFT().query(spot.index) - spot.top;
  }

  /** 在非触摸惯性阶段一次性写入锚点补偿 */
  function applyAnchorDelta() {
    if (anchor.touchActive || anchor.touchSettling) return;

    const el = getScrollEl();

    const rowFT = getRowFT();

    if (
      el &&
      anchor.pendingAnchorDelta &&
      el.scrollTop === anchor.anchorScrollTop
    ) {
      const max = Math.max(0, rowFT.query(rowFT.n) - el.clientHeight);

      el.scrollTop = Math.max(
        0,
        Math.min(max, el.scrollTop + anchor.pendingAnchorDelta),
      );
    }

    anchor.pendingAnchorDelta = 0;
    anchor.anchorScrollTop = null;
  }

  /**
   * 是否应推迟锚点补偿与窗口重算（触摸惯性或虚滚 isScrolling）
   * @returns {boolean} 需要推迟时为 true
   */
  function shouldDeferMeasurementEffects() {
    return anchor.touchActive || anchor.touchSettling || !!getIsScrolling();
  }

  /**
   * 应用测量后的总高刷新；滚动中只记账，结束后再补偿 scrollTop / 重算窗口
   * @param {(() => void)|undefined} [reapplyWindow] - 可选窗口刷新；默认用观察器绑定的回调
   */
  function commitMeasurementEffects(reapplyWindow) {
    updateActualHeight();

    if (shouldDeferMeasurementEffects()) {
      deferredMeasurementFlush = true;

      if (typeof reapplyWindow === 'function') deferredReapply = reapplyWindow;

      return;
    }

    applyAnchorDelta();

    const reapply = reapplyWindow ?? reapplyWindowFn;

    if (reapply) reapply();
  }

  /**
   * 滚动稳定后冲刷滚动中积压的锚点补偿与窗口重算
   */
  function flushDeferredMeasurements() {
    if (!deferredMeasurementFlush || getIsDestroyed()) return;

    if (shouldDeferMeasurementEffects()) return;

    deferredMeasurementFlush = false;

    applyAnchorDelta();

    const reapply = deferredReapply ?? reapplyWindowFn;

    deferredReapply = null;

    if (reapply) reapply();
  }

  /** 标记触摸手势，避免尺寸补偿打断浏览器惯性滚动 */
  function handleTouchStart() {
    anchor.touchActive = true;
    anchor.touchSettling = true;

    if (anchor.anchorTimer !== null) clearTimeout(anchor.anchorTimer);

    anchor.anchorTimer = null;
  }

  /** 延后锚点写入，惯性期间的补偿累计到滚动稳定后应用 */
  function handleTouchScroll() {
    if (!anchor.touchSettling || anchor.touchActive) return;

    if (anchor.anchorTimer !== null) clearTimeout(anchor.anchorTimer);

    anchor.anchorTimer = setTimeout(() => {
      anchor.anchorTimer = null;

      if (getIsDestroyed()) return;

      anchor.touchSettling = false;
      anchor.anchorScrollTop = getScrollEl()?.scrollTop ?? null;

      // 惯性结束后至少冲刷一次窗口；若仍在 isScrolling 则留给滚动结束回调
      deferredMeasurementFlush = true;

      flushDeferredMeasurements();
    }, 150);
  }

  /** 触摸结束后等待惯性滚动稳定 */
  function handleTouchEnd() {
    anchor.touchActive = false;
    handleTouchScroll();
  }

  /** 清空锚点定时器与待补偿状态 */
  function resetAnchorState() {
    if (anchor.anchorTimer !== null) clearTimeout(anchor.anchorTimer);

    anchor.anchorTimer = null;
    anchor.pendingAnchorDelta = 0;
    anchor.anchorScrollTop = null;
    anchor.touchActive = false;
    anchor.touchSettling = false;
  }

  /** 断开尺寸观察和触摸监听，并取消待执行的测量刷新 */
  function disconnectRowObserver() {
    if (rowResizeObserver) {
      rowResizeObserver.disconnect();
      rowResizeObserver = null;
    }

    if (measurementRafId !== null) cancelAnimationFrame(measurementRafId);

    measurementRafId = null;
    isRafScheduled = false;
    deferredMeasurementFlush = false;
    deferredReapply = null;
    observedRowSet.clear();

    if (observedScrollEl) {
      observedScrollEl.removeEventListener('touchstart', handleTouchStart);
      observedScrollEl.removeEventListener('touchend', handleTouchEnd);
      observedScrollEl.removeEventListener('touchcancel', handleTouchEnd);
      observedScrollEl.removeEventListener('scroll', handleTouchScroll);
    }

    observedScrollEl = null;
    resetAnchorState();
  }

  /**
   * 创建行尺寸观察器，合并同帧刷新并重新订阅存活行元素
   * @param {() => void} reapplyWindow - 测量变更后重新应用可见窗口
   * @param {() => void} [onMeasurementsReady] - 达到虚拟化测量阈值时的一次性回调
   * @returns {void}
   */
  function attachRowResizeObserver(reapplyWindow, onMeasurementsReady) {
    if (getIsDestroyed()) return;

    if (
      typeof ResizeObserver === 'undefined' ||
      typeof requestAnimationFrame === 'undefined'
    ) {
      return;
    }

    if (!unref(isVirtualScrollY)) return;

    disconnectRowObserver();

    observedRowSet = new Set();

    reapplyWindowFn = reapplyWindow;

    observedScrollEl = getScrollEl();
    observedScrollEl?.addEventListener('touchstart', handleTouchStart, {
      passive: true,
    });
    observedScrollEl?.addEventListener('touchend', handleTouchEnd, {
      passive: true,
    });
    observedScrollEl?.addEventListener('touchcancel', handleTouchEnd, {
      passive: true,
    });
    observedScrollEl?.addEventListener('scroll', handleTouchScroll, {
      passive: true,
    });

    /**
     * 处理单条 ResizeObserver 记录并尝试更新行高
     * @param {ResizeObserverEntry} entry - 尺寸变化条目
     * @returns {boolean} 行高或估算策略是否发生变化
     */
    function processEntry(entry) {
      const measureEl = resolveVirtualMeasureRow(entry.target) ?? entry.target;

      const index = resolveRowDataIndex(measureEl);

      if (Number.isNaN(index)) return false;

      const box = entry.borderBoxSize?.[0] ?? entry.borderBoxSize;

      const boxHeight = isVirtualExpandRow(entry.target)
        ? undefined
        : (box?.blockSize ?? entry.target.getBoundingClientRect().height);

      const newH = measureVirtualRowHeight(entry.target, boxHeight);

      if (!Number.isFinite(newH) || newH <= 0) return false;

      const wasRefined = getIsEstimateRefined();

      const changed = applyRowHeightUpdate(index, newH);

      if (
        measuredSet.size >= minMeasuredBeforeVirtualize &&
        onMeasurementsReady
      ) {
        refineEstimate();
        onMeasurementsReady();
        onMeasurementsReady = null;
      } else if (
        !onMeasurementsReady &&
        measuredSet.size > 0 &&
        measuredSet.size % 10 === 0
      ) {
        refineEstimate();
      }

      return changed || wasRefined !== getIsEstimateRefined();
    }

    const observer = new ResizeObserver((entries) => {
      if (getIsDestroyed() || rowResizeObserver !== observer) return;

      let changed = false;

      const spot = captureAnchor();

      const maxCache = getRowKey ? getMaxMeasuredCache() : 0;

      for (let i = 0; i < entries.length; i += 1) {
        if (processEntry(entries[i])) changed = true;
      }

      if (getRowKey) trimMeasuredCache(maxCache);

      recordAnchorDelta(spot);

      if (changed && !isRafScheduled) {
        isRafScheduled = true;
        measurementRafId = requestAnimationFrame(() => {
          if (getIsDestroyed()) return;

          isRafScheduled = false;
          measurementRafId = null;

          commitMeasurementEffects();
        });
      }
    });

    rowResizeObserver = observer;

    liveRows.forEach((el) => {
      observedRowSet.add(el);
      rowResizeObserver.observe(el, { box: 'border-box' });
    });
  }

  /**
   * 将行元素加入存活集合并订阅尺寸观察
   * @param {Element|null|undefined} el - 行根元素
   * @returns {void}
   */
  function observeRowElement(el) {
    if (!el || getIsDestroyed()) return;

    liveRows.add(el);

    if (!rowResizeObserver || observedRowSet.has(el)) return;

    observedRowSet.add(el);
    rowResizeObserver.observe(el, { box: 'border-box' });
  }

  /**
   * 从存活集合移除行元素并取消尺寸观察
   * @param {Element|null|undefined} el - 行根元素
   * @returns {void}
   */
  function unobserveRowElement(el) {
    if (!el) return;

    const expandRow = isVirtualExpandRow(el);

    const parentRow = expandRow ? resolveVirtualMeasureRow(el) : null;

    liveRows.delete(el);

    if (rowResizeObserver && observedRowSet.has(el)) {
      rowResizeObserver.unobserve(el);
      observedRowSet.delete(el);
    }

    if (!expandRow || !parentRow || getIsDestroyed()) return;

    const index = resolveRowDataIndex(parentRow);

    if (Number.isNaN(index)) return;

    const nextH = measureVirtualRowHeight(parentRow);

    if (!applyRowHeightUpdate(index, nextH)) return;

    commitMeasurementEffects();
  }

  /** 补充订阅所有尚未被观察的存活行元素 */
  function observeRows() {
    if (!rowResizeObserver) return;

    liveRows.forEach((el) => {
      if (observedRowSet.has(el)) return;

      observedRowSet.add(el);
      rowResizeObserver.observe(el, { box: 'border-box' });
    });
  }

  return {
    captureAnchor,
    recordAnchorDelta,
    applyAnchorDelta,
    commitMeasurementEffects,
    flushDeferredMeasurements,
    attachRowResizeObserver,
    disconnectRowObserver,
    observeRowElement,
    unobserveRowElement,
    observeRows,
  };
}
