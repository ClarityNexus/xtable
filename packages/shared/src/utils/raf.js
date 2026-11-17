import { isClient } from '@vueuse/core';

/**
 * 调度下一动画帧，非浏览器环境使用十六毫秒定时器
 * @param {(time?: number) => void} fn - 要执行的回调
 * @returns {number|ReturnType<typeof setTimeout>} 动画帧或定时器的取消句柄
 */
export const rAF = (fn) =>
  isClient ? window.requestAnimationFrame(fn) : setTimeout(fn, 16);

/**
 * 取消当前环境下的动画帧或回退定时器
 * @param {number|ReturnType<typeof setTimeout>} fn - 调度时返回的句柄
 */
export const cAF = (fn) => {
  if (isClient) {
    window.cancelAnimationFrame(fn);
  } else {
    clearTimeout(fn);
  }
};
