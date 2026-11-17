import { onBeforeUnmount } from 'vue';

/**
 * 双向同步表头与表体横向滚动，按 microtask 合并表体滚动通知（paint 前）
 * @param {import('vue').Ref<HTMLElement|null>} headerRef - 表头滚动元素引用
 * @param {import('vue').Ref<HTMLElement|null>} bodyWrapperRef - 表体滚动元素引用
 * @param {(payload: { scrollTop: number, scrollLeft: number, clientHeight: number, clientWidth: number, scrollHeight: number, scrollWidth: number }) => void} emitScroll - 接收滚动位置与尺寸的通知函数
 * @returns {{
 *   onHeaderScroll: (event: Event) => void,
 *   onBodyScroll: (event: Event) => void
 * }} 表头与表体滚动事件处理函数
 */
export function useScrollSync(headerRef, bodyWrapperRef, emitScroll) {
  // --- 状态 ---
  // --- microtask 合并（paint 前，避免虚滚 top 落后 sticky 一帧） ---
  let pendingScroll = null;

  let scrollFlushScheduled = false;

  let scrollSynDestroyed = false;

  let lastProcessedScrollTop = 0;

  let lastProcessedScrollLeft = 0;

  let syncedHeaderScrollLeft = null;

  /**
   * 冲刷合并后的表体滚动通知
   */
  function flushPendingScroll() {
    scrollFlushScheduled = false;

    if (scrollSynDestroyed || !pendingScroll) return;

    const data = pendingScroll;

    pendingScroll = null;

    if (
      data.scrollTop === lastProcessedScrollTop &&
      data.scrollLeft === lastProcessedScrollLeft
    ) {
      return;
    }

    lastProcessedScrollTop = data.scrollTop;
    lastProcessedScrollLeft = data.scrollLeft;

    emitScroll(data);
  }

  /**
   * 将表头横向滚动偏移同步到表体，避免重复赋值
   * @param {Event} evt - 表头滚动事件
   */
  function onHeaderScroll(evt) {
    const { scrollLeft: sl } = evt.target;

    // 忽略表体同步产生的延迟事件，避免旧表头位置回写正在滚动的表体。
    if (sl === syncedHeaderScrollLeft) return;

    syncedHeaderScrollLeft = null;

    if (bodyWrapperRef.value && bodyWrapperRef.value.scrollLeft !== sl)
      bodyWrapperRef.value.scrollLeft = sl;
  }

  /**
   * 立即同步表头位置，当前任务结束后的 microtask 发送合并后的有效滚动变化
   * @param {Event} evt - 表体滚动事件
   */
  function onBodyScroll(evt) {
    const {
      scrollLeft: sl,
      scrollTop,
      scrollWidth,
      scrollHeight,
      clientWidth,
      clientHeight,
    } = evt.target;

    if (headerRef.value && headerRef.value.scrollLeft !== sl) {
      headerRef.value.scrollLeft = sl;
      syncedHeaderScrollLeft = headerRef.value.scrollLeft;
    }

    pendingScroll = {
      scrollTop,
      scrollLeft: sl,
      scrollWidth,
      scrollHeight,
      clientWidth,
      clientHeight,
    };

    if (!scrollFlushScheduled) {
      scrollFlushScheduled = true;
      queueMicrotask(flushPendingScroll);
    }
  }

  onBeforeUnmount(() => {
    scrollSynDestroyed = true;
    scrollFlushScheduled = false;
    pendingScroll = null;
  });

  return { onHeaderScroll, onBodyScroll };
}
