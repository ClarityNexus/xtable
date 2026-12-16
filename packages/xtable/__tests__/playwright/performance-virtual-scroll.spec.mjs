import { writeFile } from 'node:fs/promises';
import { test, expect } from '@playwright/test';
import {
  openNativeHost,
  unmountNativeHost,
} from '../../../../devkit/helpers/browser/native-host.mjs';
import { openProductionPerformanceHost } from '../../../../devkit/helpers/browser/production-performance-host.mjs';

const production = process.env.CLARITY_PERFORMANCE_ENTRY === 'production';
const comparison = process.env.CLARITY_PERFORMANCE_COMPARE === '1';
const engines = comparison ? ['xtable', 'tanstack', 'ag-grid'] : ['xtable'];

if (comparison && !production)
  throw new Error('Comparison requires the production entry');

const scenarios = [
  { name: 'tall', rows: 50000, columns: 20, dynamic: false },
  { name: 'wide', rows: 10000, columns: 200, dynamic: false },
  { name: 'dynamic', rows: 10000, columns: 20, dynamic: true },
];

/** 读取 Chrome 堆采样，不在滚动采样期间触发 GC。 */
async function heapSample(session) {
  const { metrics } = await session.send('Performance.getMetrics');
  return metrics.find(({ name }) => name === 'JSHeapUsedSize')?.value ?? null;
}

for (const engine of engines) {
  for (const scenario of scenarios) {
    test(`virtual scrolling performance baseline: ${engine}:${scenario.name}`, async ({
      page,
      browser,
    }, testInfo) => {
      test.setTimeout(120000);
      if (production) {
        await openProductionPerformanceHost(page, engine);
      } else {
        await openNativeHost(page);
        await page.evaluate(async () => {
          await import(`${window.nativeHost.base}xtable/src/index.scss`);
          window.nativeHost.vue = await import(
            '/node_modules/.vite/deps/vue.js'
          );
        });
      }
      const session = await page.context().newCDPSession(page);
      await session.send('Performance.enable');
      const samples = [];
      try {
        // 首轮预热不计入报告，每轮重新挂载，避免前一轮测量缓存污染。
        for (let repeat = 0; repeat < 4; repeat += 1) {
          const heapBefore = await heapSample(session);
          const sample = await page.evaluate(
            async (scenario) => {
              const { h, nextTick } = window.nativeHost.vue;
              const frame = () => new Promise(requestAnimationFrame);
              const data = Array.from(
                { length: scenario.rows },
                (_, index) => ({
                  id: String(index),
                  value: `row:${index}`,
                }),
              );
              const columns = Array.from(
                { length: scenario.columns },
                (_, index) => ({
                  key: `c${index}`,
                  label: `c${index}`,
                  resizable: false,
                  prop: 'value',
                  width: 120,
                  fixed:
                    !scenario.comparison && index === 0
                      ? 'left'
                      : !scenario.comparison && index === scenario.columns - 1
                        ? 'right'
                        : undefined,
                  ...(scenario.dynamic && (scenario.comparison || index === 1)
                    ? {
                        formatter: (row) =>
                          h(
                            'div',
                            {
                              style: {
                                height: `${32 + (Number(row.id) % 5) * 16}px`,
                              },
                            },
                            row.value,
                          ),
                      }
                    : {}),
                }),
              );
              const tasks = [];
              const observer = new PerformanceObserver((list) => {
                tasks.push(
                  ...list.getEntries().map(({ duration }) => duration),
                );
              });
              observer.observe({ type: 'longtask' });
              const started = performance.now();
              try {
                window.nativeHost.mount({
                  data,
                  columns,
                  height: 480,
                  buffer: 100,
                  columnBuffer: 2,
                  virtualScrollY: true,
                  virtualScrollX: true,
                  dynamic: scenario.dynamic,
                });
                const mounted = performance.now();
                await nextTick();
                const flushed = performance.now();
                await frame();
                const firstFrame = performance.now();
                await frame();
                const secondFrame = performance.now();
                const mountMs = secondFrame - started;
                // 墙钟分段含调度和该阶段触发的工作，不代表纯 CPU 或 paint 耗时。
                const mountPhasesMs = {
                  sync: mounted - started,
                  vueFlush: flushed - mounted,
                  firstRaf: firstFrame - flushed,
                  secondRaf: secondFrame - firstFrame,
                };
                const selectors = window.nativeHost.selectors ?? {
                  root: '.clarity-xtable',
                  scroller: '.clarity-xtable--body-wrapper',
                  rows: 'tr[data-v-row-key]',
                  headers: 'th[data-v-col-key]',
                  cells: 'td[data-v-col-key]',
                };
                const scroller = document.querySelector(selectors.scroller);
                const horizontal = document.querySelector(
                  selectors.horizontal ?? selectors.scroller,
                );
                const root = document.querySelector(selectors.root);
                if (!scroller || !horizontal || !root) {
                  throw new Error(
                    `Missing performance host elements: ${JSON.stringify(selectors)}`,
                  );
                }
                const initialRowHeights = Array.from(
                  root.querySelectorAll(selectors.rows),
                  (row) => row.getBoundingClientRect().height,
                );
                const frames = [];
                const dom = [];
                let previous = await frame();
                for (let step = 0; step < 120; step += 1) {
                  const progress = (step % 60) / 59;
                  scroller.scrollTop =
                    (scroller.scrollHeight - scroller.clientHeight) * progress;
                  horizontal.scrollLeft =
                    (horizontal.scrollWidth - horizontal.clientWidth) *
                    progress;
                  const timestamp = await frame();
                  frames.push(timestamp - previous);
                  previous = timestamp;
                  // DOM 枚举仅在四个检查点执行，避免每帧探针对结果造成明显干扰。
                  if (step % 30 === 29) {
                    dom.push({
                      rows: root.querySelectorAll(selectors.rows).length,
                      headers: root.querySelectorAll(selectors.headers).length,
                      cells: root.querySelectorAll(selectors.cells).length,
                      nodes: root.querySelectorAll('*').length,
                    });
                  }
                }
                await frame();
                await frame();
                tasks.push(
                  ...observer.takeRecords().map(({ duration }) => duration),
                );
                observer.disconnect();
                // 未知行高会改变总高度；底部收敛检查不计入性能采样。
                let endpointIterations = 0;
                for (let attempt = 0; attempt < 30; attempt += 1) {
                  endpointIterations += 1;
                  scroller.scrollTop = scroller.scrollHeight;
                  horizontal.scrollLeft = horizontal.scrollWidth;
                  await frame();
                  await frame();
                  if (
                    scroller.scrollHeight -
                      scroller.clientHeight -
                      scroller.scrollTop <
                      1 &&
                    Array.from(root.querySelectorAll(selectors.cells)).some(
                      (cell) =>
                        cell.textContent.trim() === `row:${scenario.rows - 1}`,
                    )
                  )
                    break;
                }
                // 测量结束后确认真实末行、末列，不能仅凭滚动偏移认定虚拟器有效。
                const finalRowRendered = Array.from(
                  root.querySelectorAll(selectors.cells),
                ).some(
                  (cell) =>
                    cell.textContent.trim() === `row:${scenario.rows - 1}`,
                );
                const finalColumnRendered = Array.from(
                  root.querySelectorAll(selectors.headers),
                ).some(
                  (header) =>
                    header.textContent.trim() === `c${scenario.columns - 1}`,
                );
                frames.sort((a, b) => a - b);
                return {
                  mountMs,
                  mountPhasesMs,
                  endpointIterations,
                  finalRowRendered,
                  finalColumnRendered,
                  initialRowHeights,
                  frameIntervalMs: {
                    median: frames[Math.floor(frames.length * 0.5)],
                    p95: frames[Math.ceil(frames.length * 0.95) - 1],
                    max: frames[frames.length - 1],
                    count: frames.length,
                  },
                  longTasks: {
                    count: tasks.length,
                    totalMs: tasks.reduce((sum, value) => sum + value, 0),
                    maxMs: Math.max(0, ...tasks),
                  },
                  dom,
                  scrollTop: scroller.scrollTop,
                  scrollLeft: horizontal.scrollLeft,
                };
              } finally {
                observer.disconnect();
              }
            },
            { ...scenario, comparison },
          );
          expect(sample.scrollTop).toBeGreaterThan(0);
          expect(sample.scrollLeft).toBeGreaterThan(0);
          expect(sample.finalRowRendered).toBe(true);
          expect(sample.finalColumnRendered).toBe(true);
          const phases = Object.values(sample.mountPhasesMs);
          for (const duration of phases) {
            expect(Number.isFinite(duration)).toBe(true);
            expect(duration).toBeGreaterThanOrEqual(0);
          }
          expect(
            phases.reduce((sum, duration) => sum + duration, 0),
          ).toBeCloseTo(sample.mountMs, 5);
          if (scenario.dynamic) {
            expect(new Set(sample.initialRowHeights).size).toBeGreaterThan(1);
          }
          for (const dom of sample.dom) {
            expect(dom.rows).toBeGreaterThan(0);
            expect(dom.rows).toBeLessThan(100);
            expect(dom.headers).toBeGreaterThan(0);
            expect(dom.headers).toBeLessThan(40);
            expect(dom.cells).toBeGreaterThan(0);
          }
          const heapMounted = await heapSample(session);
          if (engine === 'xtable') await unmountNativeHost(page);
          else {
            await page.evaluate(() => window.nativeHost.app.unmount());
            await expect(page.locator('.comparison-root')).toHaveCount(0);
          }
          const heapUnmounted = await heapSample(session);
          if (repeat > 0)
            samples.push({ ...sample, heapBefore, heapMounted, heapUnmounted });
        }
        const report = {
          schemaVersion: 3,
          scenario,
          engine,
          version:
            engine === 'xtable'
              ? production
                ? 'workspace-built'
                : 'workspace-source'
              : await page.evaluate(
                  (engine) => window.nativeHost.versions[engine],
                  engine,
                ),
          comparison: comparison
            ? 'unpinned, 120px columns, 45px fixed rows; unequal feature sets, viewport heights and overscan semantics'
            : null,
          heightStrategy: scenario.dynamic
            ? engine === 'xtable'
              ? 'content measurement with initially unknown heights; not comparable to known-size callbacks'
              : engine === 'tanstack'
                ? 'known per-index estimates, 53/69/85/101/117px; no content measurement'
                : 'per-index height callback, 53/69/85/101/117px; grid may resolve heights lazily'
            : 'fixed 45px rows',
          environment: {
            browser: browser.version(),
            platform: process.platform,
            arch: process.arch,
            viewport: testInfo.project.use.viewport,
            entry: production ? 'production-bundle' : 'vite-dev-source',
            rootSelection:
              production && engine === 'xtable'
                ? process.env.CLARITY_PERFORMANCE_SELECTION === 'eager'
                  ? 'eager'
                  : 'lazy'
                : null,
            scroll: 'scripted offsets once per RAF, two full two-axis sweeps',
            warmups: 1,
            repeats: 3,
            heap: 'CDP JSHeapUsedSize without forced GC; not retained-memory evidence',
          },
          samples,
        };
        const reportName = `virtual-scroll-${engine}-${scenario.name}.json`;
        const reportPath = testInfo.outputPath(reportName);
        await writeFile(reportPath, JSON.stringify(report, null, 2));
        await testInfo.attach(reportName, {
          path: reportPath,
          contentType: 'application/json',
        });
        console.log(JSON.stringify(report));
      } finally {
        await session.detach();
      }
    });
  }
}
