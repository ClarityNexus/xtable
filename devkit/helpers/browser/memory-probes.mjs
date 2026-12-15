import { expect } from '@playwright/test';

/**
 * 仅在宽屏桌面项目运行内存用例，避免窄屏双跑拖慢 CI
 * @param {import('@playwright/test').TestInfo} testInfo - Playwright 用例信息
 * @returns {boolean} 是否应跳过
 */
export function skipNarrow(testInfo) {
  return testInfo.project.name === 'chrome-narrow';
}

/**
 * 在文档加载前注入 Worker / 定时器 / 监听代理探针
 * @param {import('@playwright/test').Page} page - 浏览器页面
 * @param {object} [options] - 选择器覆盖
 * @param {string} [options.tableSelector] - 表格根选择器；缺省 `.clarity-xtable`
 * @param {string} [options.homeTableSelector] - 首页表格选择器；缺省带 `data-memory-home`
 * @returns {Promise<void>} 注入完成后结束
 */
export async function installMemoryProbes(
  page,
  {
    tableSelector = '.clarity-xtable',
    homeTableSelector = '[data-memory-home] .clarity-xtable',
  } = {},
) {
  await page.addInitScript(
    ({ tableSelector, homeTableSelector }) => {
      if (window.__xtableMemoryProbe) return;

      const liveWorkers = new Set();
      const liveIntervals = new Set();
      let windowNet = 0;
      let documentNet = 0;

      const OrigWorker = window.Worker;
      if (typeof OrigWorker === 'function') {
        window.Worker = class extends OrigWorker {
          /**
           * @param {...*} args - Worker 构造参数
           */
          constructor(...args) {
            super(...args);
            liveWorkers.add(this);
            const terminate = this.terminate.bind(this);
            this.terminate = (...terminateArgs) => {
              liveWorkers.delete(this);
              return terminate(...terminateArgs);
            };
          }
        };
      }

      const origSetInterval = window.setInterval.bind(window);
      const origClearInterval = window.clearInterval.bind(window);
      window.setInterval = (...args) => {
        const id = origSetInterval(...args);
        liveIntervals.add(id);
        return id;
      };
      window.clearInterval = (id) => {
        liveIntervals.delete(id);
        return origClearInterval(id);
      };

      /**
       * 包装目标上的事件监听以维护净增计数
       * @param {EventTarget} target - 监听目标
       * @param {'window'|'document'} key - 计数键
       */
      function wrapListeners(target, key) {
        const add = target.addEventListener.bind(target);
        const remove = target.removeEventListener.bind(target);
        target.addEventListener = (...args) => {
          if (key === 'window') windowNet += 1;
          else documentNet += 1;
          return add(...args);
        };
        target.removeEventListener = (...args) => {
          if (key === 'window') windowNet = Math.max(0, windowNet - 1);
          else documentNet = Math.max(0, documentNet - 1);
          return remove(...args);
        };
      }

      wrapListeners(window, 'window');
      wrapListeners(document, 'document');

      window.__xtableMemoryProbe = {
        /**
         * 读取当前探针快照
         * @returns {{
         *   workers: number,
         *   intervals: number,
         *   windowListeners: number,
         *   documentListeners: number,
         *   tables: number,
         *   rows: number,
         *   headers: number,
         *   tableNodes: number
         * }} 内存代理指标
         */
        snapshot() {
          const root = document.querySelector(tableSelector);
          return {
            workers: liveWorkers.size,
            intervals: liveIntervals.size,
            windowListeners: windowNet,
            documentListeners: documentNet,
            tables: document.querySelectorAll(tableSelector).length,
            homeTables: document.querySelectorAll(homeTableSelector).length,
            rows: document.querySelectorAll(
              `${tableSelector} tr[data-v-row-key]`,
            ).length,
            headers: document.querySelectorAll(
              `${tableSelector} th[data-v-col-key]`,
            ).length,
            tableNodes: root ? root.querySelectorAll('*').length : 0,
          };
        },
      };
    },
    { tableSelector, homeTableSelector },
  );
}

/**
 * 读取页面内存探针快照
 * @param {import('@playwright/test').Page} page - 浏览器页面
 * @returns {Promise<{
 *   workers: number,
 *   intervals: number,
 *   windowListeners: number,
 *   documentListeners: number,
 *   tables: number,
 *   homeTables: number,
 *   rows: number,
 *   headers: number,
 *   tableNodes: number
 * }>} 探针快照
 */
export async function readProbe(page) {
  return page.evaluate(() => window.__xtableMemoryProbe.snapshot());
}

/**
 * 等待探针满足断言，用于卸载后的微任务 terminate
 * @param {import('@playwright/test').Page} page - 浏览器页面
 * @param {(snapshot: object) => boolean} predicate - 快照谓词
 * @param {object} [options] - 轮询选项
 * @param {number} [options.timeout] - 超时毫秒；缺省 `5000`
 * @returns {Promise<object>} 最终快照
 */
export async function waitProbe(page, predicate, { timeout = 5000 } = {}) {
  let last;
  await expect
    .poll(
      async () => {
        last = await readProbe(page);
        return predicate(last);
      },
      { timeout },
    )
    .toBe(true);
  return last;
}

/**
 * 采样页面堆用量；优先 UA memory，其次 Chrome performance.memory
 * @param {import('@playwright/test').Page} page - 浏览器页面
 * @returns {Promise<{bytes: number, source: string}|null>} 堆采样或不可用
 */
export async function sampleHeap(page) {
  return page.evaluate(async () => {
    try {
      if (
        typeof performance.measureUserAgentSpecificMemory === 'function' &&
        globalThis.crossOriginIsolated
      ) {
        const sample = await performance.measureUserAgentSpecificMemory();
        return { bytes: sample.bytes, source: 'ua' };
      }
    } catch {
      // ignore and fall through
    }
    const memory = performance.memory;
    if (memory && typeof memory.usedJSHeapSize === 'number') {
      return { bytes: memory.usedJSHeapSize, source: 'chrome-memory' };
    }
    return null;
  });
}
