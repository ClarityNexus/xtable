/**
 * 同步虚拟视窗与固定列滚动状态，并对外派发滚动通知
 * @param {object} options - 事件发送、列滚动更新和虚拟滚动处理能力
 * @param {(event: string, ...args: Array<*>) => void} options.emit - 对外发送滚动事件
 * @param {() => void} options.updateScrollPosition - 更新固定列的横向滚动状态
 * @param {(event?: Event) => void} options.onVirtualScroll - 更新虚拟滚动视窗
 * @returns {{
 *   onScroll: (event?: Event) => void,
 *   disposeScroll: () => void,
 *   readScrollPosition: () => { top?: number, left?: number }
 * }} 滚动处理、资源清理与最近位置读取接口
 */
export function createScrollDispatch({
  emit,
  updateScrollPosition,
  onVirtualScroll,
}) {
  let lastScrollTop = 0;

  let lastScrollLeft = 0;

  let disposed = false;

  /**
   * 处理有效视窗的滚动位置，立即更新布局并派发通知
   * @param {{
   *   scrollTop: number,
   *   scrollLeft: number,
   *   scrollWidth: number,
   *   scrollHeight: number,
   *   clientWidth: number,
   *   clientHeight: number
   * }} position - 滚动偏移、内容尺寸与视窗尺寸
   */
  function onScroll(position) {
    if (disposed) return;

    const {
      scrollTop,
      scrollLeft,
      scrollWidth,
      scrollHeight,
      clientWidth,
      clientHeight,
    } = position;

    if (clientWidth <= 0 && clientHeight <= 0) return;

    lastScrollTop = scrollTop;
    lastScrollLeft = scrollLeft;
    updateScrollPosition({ scrollLeft, scrollWidth, clientWidth });
    onVirtualScroll({
      scrollTop,
      scrollLeft,
      clientHeight,
      clientWidth,
      scrollHeight,
    });
    // 对外 scroll 与虚滚同帧发出：useScrollSync 已按 microtask 合并入口，此处不再套第二层调度
    emit('scroll', { scrollLeft, scrollTop });
  }

  /**
   * 停止滚动处理
   */
  function disposeScroll() {
    disposed = true;
  }

  return {
    onScroll,
    disposeScroll,
    /**
     * 读取最近一次有效滚动的纵向与横向偏移
     * @returns {{
     *   top: number,
     *   left: number
     * }} 包含 top 和 left 的滚动位置
     */
    readScrollPosition: () => ({ top: lastScrollTop, left: lastScrollLeft }),
  };
}
