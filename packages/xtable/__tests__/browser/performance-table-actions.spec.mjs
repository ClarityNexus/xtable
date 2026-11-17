import { writeFile } from 'node:fs/promises';
import { test, expect } from '@playwright/test';
import { unmountNativeHost } from '../../../../devkit/helpers/browser/native-host.mjs';
import { openProductionPerformanceHost } from '../../../../devkit/helpers/browser/production-performance-host.mjs';

test('100k controlled filter/sort action production baseline', async ({
  page,
  browser,
}, testInfo) => {
  test.setTimeout(120000);
  await openProductionPerformanceHost(page);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const samples = [];
  await page.evaluate(() => window.nativeHost.enableActionAudit());
  for (const runMode of ['direct', 'runtime', 'runtime-audit']) {
    for (let repeat = 0; repeat < 4; repeat += 1) {
      const sample = await page.evaluate(async (mode) => {
        const host = window.nativeHost;
        const { shallowRef, nextTick } = host.vue;
        const frame = () => new Promise(requestAnimationFrame);
        const initial = { filters: {}, sorts: {}, rules: [] };
        const target = {
          filters: { status: ['shortage'] },
          sorts: { quantity: 'descending' },
          rules: [],
        };
        const state = shallowRef(initial);
        const data = Array.from({ length: 100000 }, (_, index) => ({
          id: String(index),
          status: index % 4 === 0 ? 'shortage' : 'ready',
          quantity: index,
        }));
        host.mount(
          {
            data,
            columns: [
              { prop: 'id', width: 160 },
              { prop: 'status', width: 160 },
              { prop: 'quantity', width: 160, sorter: true },
            ],
            height: 480,
            buffer: 200,
            virtualScrollY: true,
            virtualScrollX: true,
          },
          state,
        );
        await nextTick();
        await frame();
        await frame();
        const auditWrites = [];
        const runtime = host.createTableActionRuntime(
          host.createTableActionHost(host.table, {
            state,
            getContext: () => ({
              actorId: 'synthetic-benchmark',
              resourceId: '100k-filter-sort',
              dataVersion: 'fixture-v1',
            }),
            authorize: (plan) =>
              JSON.stringify(plan.actions) ===
              JSON.stringify([
                { type: 'setFilters', filters: target.filters },
                { type: 'setSorts', sorts: target.sorts },
              ]),
            ...(mode === 'runtime-audit'
              ? {
                  audit: async (event) => {
                    const auditStart = performance.now();
                    await host.accessSceneAudit(event);
                    auditWrites.push(performance.now() - auditStart);
                  },
                }
              : {}),
          }),
        );
        const readRows = () => host.table.value.getFilteredAndSortedData();
        const tasks = [];
        const observer = new PerformanceObserver((list) => {
          tasks.push(...list.getEntries().map(({ duration }) => duration));
        });
        observer.observe({ type: 'longtask' });
        try {
          const previewStart = performance.now();
          const token = runtime.preview({
            id: 'benchmark-filter-sort',
            source: 'template',
            intent: 'Show shortages by descending quantity',
            confidence: 1,
            actions: [
              { type: 'setFilters', filters: target.filters },
              { type: 'setSorts', sorts: target.sorts },
            ],
          });
          const previewMs = performance.now() - previewStart;
          const previewUnchanged =
            state.value === initial && readRows().length === 100000;
          const start = performance.now();
          let receipt;
          if (mode !== 'direct')
            receipt = await runtime.apply(token, { confirmed: true });
          else {
            state.value = target;
            await nextTick();
          }
          const commitMs = performance.now() - start;
          const deadline = performance.now() + 10000;
          let resultReady = false;
          while (!resultReady) {
            const rows = readRows();
            if (
              rows.length === 25000 &&
              rows[0]?.id === '99996' &&
              rows.at(-1)?.id === '0'
            ) {
              resultReady = true;
              break;
            }
            if (performance.now() > deadline)
              throw new Error('Filter/sort result did not settle within 10s');
            await frame();
          }
          const resultReadyMs = performance.now() - start;
          await frame();
          await frame();
          const settledMs = performance.now() - start;
          tasks.push(...observer.takeRecords().map(({ duration }) => duration));
          observer.disconnect();
          // 完整结果核对在计时外执行，防止探针扫描计入动作耗时。
          const rows = readRows();
          const exactResult =
            rows.length === 25000 &&
            rows.every((row, index) => row.id === String(99996 - index * 4));
          const root = document.querySelector('.clarity-xtable');
          const renderedRows =
            root.querySelectorAll('tr[data-v-row-key]').length;
          const firstRowRendered = root.textContent.includes('99996');
          const rollbackStart = performance.now();
          if (mode !== 'direct') await runtime.rollback(receipt);
          else {
            state.value = initial;
            await nextTick();
          }
          const rollbackCommitMs = performance.now() - rollbackStart;
          await frame();
          await frame();
          const rollbackSettledMs = performance.now() - rollbackStart;
          const restored = readRows();
          const auditReadStart = performance.now();
          const records =
            mode === 'runtime-audit' ? await host.accessSceneAudit() : [];
          const auditReadMs = performance.now() - auditReadStart;
          return {
            previewMs,
            commitMs,
            resultReadyMs,
            settledMs,
            rollbackCommitMs,
            rollbackSettledMs,
            auditWritesMs: auditWrites,
            auditReadMs,
            auditCount: records.length,
            auditVerified:
              mode !== 'runtime-audit' ||
              (records.length === (window.actionAuditRuns || 0) * 2 + 2 &&
                records.at(-2)?.operation === 'apply' &&
                records.at(-1)?.operation === 'rollback' &&
                records
                  .slice(-2)
                  .every(
                    (event) => event.context?.resourceId === '100k-filter-sort',
                  )),
            longTasks: {
              count: tasks.length,
              totalMs: tasks.reduce((sum, value) => sum + value, 0),
              maxMs: Math.max(0, ...tasks),
            },
            previewUnchanged,
            exactResult,
            restored:
              restored.length === 100000 &&
              restored.every((row, index) => row.id === String(index)) &&
              JSON.stringify(state.value) === JSON.stringify(initial),
            sourceUnchanged: data.every(
              (row, index) =>
                row.id === String(index) &&
                row.quantity === index &&
                row.status === (index % 4 === 0 ? 'shortage' : 'ready'),
            ),
            renderedRows,
            firstRowRendered,
          };
        } finally {
          observer.disconnect();
        }
      }, runMode);
      expect(sample.previewUnchanged).toBe(true);
      expect(sample.exactResult).toBe(true);
      expect(sample.restored).toBe(true);
      expect(sample.sourceUnchanged).toBe(true);
      expect(sample.firstRowRendered).toBe(true);
      expect(sample.auditVerified).toBe(true);
      expect(sample.auditWritesMs).toHaveLength(
        runMode === 'runtime-audit' ? 2 : 0,
      );
      expect(sample.renderedRows).toBeGreaterThan(0);
      expect(sample.renderedRows).toBeLessThan(100);
      for (const key of [
        'previewMs',
        'commitMs',
        'resultReadyMs',
        'settledMs',
        'rollbackCommitMs',
        'rollbackSettledMs',
      ]) {
        expect(Number.isFinite(sample[key])).toBe(true);
        expect(sample[key]).toBeGreaterThanOrEqual(0);
      }
      if (repeat > 0) samples.push({ mode: runMode, repeat, ...sample });
      if (runMode === 'runtime-audit')
        await page.evaluate(() => {
          window.actionAuditRuns = (window.actionAuditRuns || 0) + 1;
        });
      await unmountNativeHost(page);
    }
  }
  expect(errors).toEqual([]);
  await openProductionPerformanceHost(page);
  await page.evaluate(() => window.nativeHost.enableActionAudit());
  expect(
    await page.evaluate(
      async () => (await window.nativeHost.accessSceneAudit()).length,
    ),
  ).toBe(8);
  const report = {
    schemaVersion: 2,
    scenario: { rows: 100000, columns: 3, matchingRows: 25000 },
    environment: {
      browser: browser.version(),
      platform: process.platform,
      arch: process.arch,
      viewport: testInfo.project.use.viewport,
      entry: 'production-bundle',
      warmupsPerMode: 1,
      repeatsPerMode: 3,
    },
    caveat:
      'Commit through Vue flush, plus transaction-complete IndexedDB audit in runtime-audit mode. Audit callback open/write/close and read timings reported separately; fresh Playwright storage, history grows by two events per run and survives reload. resultReady polls length/endpoints once per RAF then settled waits two RAFs. Full validation outside timing. Not paint/CPU, trustworthy audit, remote source or FPS acceptance. Modes sequential, not randomized. No timing threshold until repeated environment baselines exist.',
    samples,
  };
  const name = 'table-actions-100k.json';
  const path = testInfo.outputPath(name);
  await writeFile(path, JSON.stringify(report, null, 2));
  await testInfo.attach(name, { path, contentType: 'application/json' });
  console.log(JSON.stringify(report));
});
