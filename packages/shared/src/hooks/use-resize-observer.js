import { unref, watch, onScopeDispose } from 'vue';
import { createSharedComposable } from '@vueuse/core';

/**
 * 复用尺寸观察器并为同一元素分发多个回调，最后一个作用域释放时清理
 * @returns {{
 *   observe: (el: Element, callback: (entry: ResizeObserverEntry) => void) => void,
 *   unobserve: (el: Element, callback: (entry: ResizeObserverEntry) => void) => void
 * }} 共享的观察与取消观察方法
 */
export const useSharedResizeObserver = createSharedComposable(() => {
  const callbackMap = new Map();

  const hasNative = typeof ResizeObserver !== 'undefined';

  const resizeObserver = hasNative
    ? new ResizeObserver((entries) => {
        for (let i = 0, len = entries.length; i < len; i += 1) {
          const entry = entries[i];

          const el = entry.target;

          if (callbackMap.has(el)) {
            callbackMap.get(el).forEach((callback) => callback(entry));
          }
        }
      })
    : null;

  onScopeDispose(() => {
    resizeObserver?.disconnect();
    callbackMap.clear();
  });

  /**
   * 为元素添加尺寸变化回调，首个订阅触发原生观察
   * @param {Element} el - 要观察的元素
   * @param {(entry: ResizeObserverEntry) => void} callback - 接收尺寸观察记录的回调
   */
  const observe = (el, callback) => {
    if (!hasNative) return;

    if (callbackMap.has(el)) {
      callbackMap.get(el).push(callback);
    } else {
      callbackMap.set(el, [callback]);
    }

    if (callbackMap.get(el).length === 1) resizeObserver.observe(el);
  };

  /**
   * 移除元素的指定回调，订阅为空时停止原生观察
   * @param {Element} el - 要取消订阅的元素
   * @param {(entry: ResizeObserverEntry) => void} callback - 已注册的回调
   */
  const unobserve = (el, callback) => {
    if (callbackMap.has(el)) {
      const callbacks = callbackMap.get(el);

      const found = callbacks.findIndex((cb) => cb === callback);

      if (found > -1) {
        callbacks.splice(found, 1);
      }

      if (callbacks.length === 0) {
        resizeObserver.unobserve(el);
        callbackMap.delete(el);
      }
    }
  };

  return {
    observe,
    unobserve,
  };
});

/**
 * 跟随响应式目标切换尺寸观察，并在调用作用域释放时移除当前订阅
 * @param {Element|import('vue').Ref<Element|null|undefined>|null|undefined} target - 元素或元素的响应式引用
 * @param {(entry: ResizeObserverEntry) => void} callback - 接收尺寸观察记录的回调
 */
export const useResizeObserver = (target, callback) => {
  const { observe, unobserve } = useSharedResizeObserver();

  watch(
    () => unref(target),
    (el, _, onCleanup) => {
      if (!el) return;

      observe(el, callback);

      // 清理实际订阅的元素，避免目标已切换但 post watcher 尚未执行时残留旧订阅。
      onCleanup(() => unobserve(el, callback));
    },
    { immediate: true, flush: 'post' },
  );
};
