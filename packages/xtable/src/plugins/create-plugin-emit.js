import { toHandlerKey, camelize } from 'vue';

/**
 * 创建插件事件发送桥，优先调用透传监听器，再发送组件已声明的事件
 * @param {(event: string, ...args: Array<*>) => void} emit - Vue 组件事件发送函数
 * @param {object} [attrs] - 包含原始或驼峰事件监听器的透传属性，默认空对象
 * @param {Array<string>|Record<string, *>|null} [emits] - 组件 `emits` 选项；须由调用方显式传入
 * @returns {(event: string, ...args: Array<*>) => void} 接收事件名与事件参数的发送函数
 */
export function createPluginEmit(emit, attrs = {}, emits = null) {
  const declared = emits ?? [];

  const events = new Set(
    Array.isArray(declared) ? declared : Object.keys(declared),
  );

  return (event, ...args) => {
    // 与 Vue emit 一致：同时匹配 onBanner-ready / onBannerReady
    const handler =
      attrs[toHandlerKey(event)] || attrs[toHandlerKey(camelize(event))];

    if (typeof handler === 'function') {
      handler(...args);

      return;
    }

    if (events.has(event)) emit(event, ...args);
  };
}
