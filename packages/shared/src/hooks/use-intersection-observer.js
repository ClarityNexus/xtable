import { onBeforeUnmount } from 'vue';

/**
 * 创建按元素分发可见性通知的观察器，组件卸载时统一清理
 * @returns {{
 *   registerObserver: (el: Element, cb: (entry: IntersectionObserverEntry) => void) => void,
 *   unregisterObserver: (el: Element) => void
 * }} 注册和注销元素观察的方法
 */
export function useIntersectionObserver() {
  const intersectionMap = new Map();

  // typeof guard 对压缩器友好：Terser 可对 IntersectionObserver 标识符做 dead-code 消除，
  // 而字符串变量间接访问（window['IntersectionObserver']）会阻碍静态分析与 tree-shaking
  const IntersectionObserverCtor =
    typeof IntersectionObserver !== 'undefined' ? IntersectionObserver : null;

  const intersectionObserver = IntersectionObserverCtor
    ? new IntersectionObserverCtor((entries) => {
        const len = entries.length;

        for (let i = 0; i < len; i += 1) {
          const entry = entries[i];

          const el = entry.target;

          if (intersectionMap.has(el)) {
            intersectionMap.get(el)(entry);
          }
        }
      })
    : null;

  /**
   * 注册元素的可见性回调，不支持原生观察器时不执行操作
   * @param {Element} el - 要观察的元素
   * @param {(entry: IntersectionObserverEntry) => void} cb - 接收交叉观察记录的回调
   */
  function registerObserver(el, cb) {
    if (!intersectionObserver) return;

    intersectionMap.set(el, cb);
    intersectionObserver.observe(el);
  }

  /**
   * 停止观察指定元素并移除其回调
   * @param {Element} el - 要注销的元素
   */
  function unregisterObserver(el) {
    if (!intersectionObserver) return;

    if (intersectionMap.has(el)) {
      intersectionObserver.unobserve(el);
      intersectionMap.delete(el);
    }
  }

  onBeforeUnmount(() => {
    intersectionObserver?.disconnect();
    intersectionMap.clear();
  });

  return {
    registerObserver,
    unregisterObserver,
  };
}
