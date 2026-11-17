import { useEventListener } from '@vueuse/core';

/**
 * 订阅窗口应用状态事件，转发隐藏后、显示前与显示后的状态
 * 监听由当前作用域自动清理
 * @param {(state: 'afterhidden'|'beforeshow'|'aftershow') => void} callback - 接收应用状态字符串的回调
 */
export function onAppStateChange(callback) {
  useEventListener(window, 'appstate-change', (e) => {
    if (e.detail.appState === 'afterhidden') {
      callback('afterhidden');
    } else if (e.detail.appState === 'beforeshow') {
      callback('beforeshow');
    } else if (e.detail.appState === 'aftershow') {
      callback('aftershow');
    }
  });
}
