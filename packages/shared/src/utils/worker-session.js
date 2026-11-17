/**
 * 一次性结算 Worker 任务：清理定时器、断开事件并 terminate
 * @param {object} options - 会话句柄
 * @param {{ settled: boolean }} options.gate - 结算门闩（调用方持有）
 * @param {number|ReturnType<typeof setTimeout>|undefined|null} options.timer - 超时句柄
 * @param {Worker|null|undefined} options.worker - Worker 实例
 * @returns {boolean} 是否首次结算（已结算过则返回 false）
 */
export function beginWorkerSettle({ gate, timer, worker }) {
  if (gate.settled) return false;

  gate.settled = true;
  clearTimeout(timer);

  if (worker) {
    worker.onmessage = null;
    worker.onerror = null;
    worker.onmessageerror = null;

    try {
      worker.terminate();
    } catch {
      /* 清理故障不覆盖原始结果 */
    }
  }

  return true;
}

/**
 * 为 Worker 任务安装超时拒绝
 * @param {(error: Error) => void} finishError - 以错误结算的回调
 * @param {number} timeoutMs - 超时毫秒
 * @param {string} message - 超时错误文案
 * @returns {ReturnType<typeof setTimeout>} 定时器句柄
 */
export function scheduleWorkerTimeout(finishError, timeoutMs, message) {
  return setTimeout(
    () => finishError(new DOMException(message, 'TimeoutError')),
    timeoutMs,
  );
}
