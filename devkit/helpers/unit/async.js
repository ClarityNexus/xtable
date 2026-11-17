import { nextTick } from 'vue';

export const flush = async () => {
  await nextTick();
  await nextTick();
};

export const drainTimers = async () => {
  await new Promise((resolve) => setTimeout(resolve, 0));
};

/**
 * 等待 MockWorker 微任务回包与 Vue 刷新。
 * 依赖 mock 使用 queueMicrotask，避免固定 wall-clock sleep。
 */
export const drainWorker = async () => {
  await Promise.resolve();
  await flush();
  await Promise.resolve();
  await flush();
};
