import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { analyzeHeapSnapshot, HEAP_TARGET_PROPERTY } from './heap-graph.mjs';
import {
  skipNarrow,
  installMemoryProbes,
  openDemo,
  openExamples,
  selectDemo,
  goHome,
  table,
  switchOn,
  readProbe,
  waitProbe,
} from './memory-helpers.mjs';

test.describe('memory plugin workflows', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(skipNarrow(testInfo), 'desktop memory project only');
    test.setTimeout(180_000);
    await installMemoryProbes(page);
  });

  test('mixed plugin mount and unmount batches stabilize GC heap retention', async ({
    page,
  }, testInfo) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('/');
    const session = await page.context().newCDPSession(page);
    await session.send('Runtime.enable');
    await page.evaluate(() => {
      window.__unmountedTableRefs = [];
    });
    const inspectSnapshots = process.env.CLARITY_MEMORY_SNAPSHOTS === '1';
    if (inspectSnapshots) test.setTimeout(600_000);
    async function trackTables() {
      await page
        .locator('.playground-table-wrapper .clarity-xtable')
        .evaluateAll(
          (nodes, marker) => {
            for (const node of nodes) {
              let instance = node.__vueParentComponent;
              while (instance && !instance.props.columns)
                instance = instance.parent;
              if (instance) {
                for (const [kind, target] of Object.entries({
                  instance,
                  element: node,
                  api: instance.exposed,
                  bodyElement: node.querySelector(
                    '.clarity-xtable--body-wrapper',
                  ),
                  bodyInstance: node.querySelector(
                    '.clarity-xtable--body-wrapper',
                  )?.__vueParentComponent,
                })) {
                  if (target && typeof target === 'object') {
                    if (marker)
                      Object.defineProperty(target, marker, {
                        value: `${kind}:${window.__unmountedTableRefs.length}`,
                        configurable: true,
                      });
                    window.__unmountedTableRefs.push({
                      kind,
                      reference: new WeakRef(target),
                    });
                  }
                }
              }
            }
          },
          inspectSnapshots ? HEAP_TARGET_PROPERTY : null,
        );
    }
    async function cycle() {
      await openExamples(page, '透视分析');
      await trackTables();
      await selectDemo(page, '远程透视');
      await trackTables();
      const pager = page.getByRole('navigation', {
        name: '远程分页',
        exact: true,
      });
      await pager.getByRole('button', { name: '下一页', exact: true }).click();
      await expect(pager).toContainText('2 / 3');
      await selectDemo(page, '条件格式');
      await trackTables();
      await switchOn(page, '启用数据条');
      await page.getByRole('button', { name: '应用格式', exact: true }).click();
      await expect(
        table(page).locator('.clarity-xtable--data-bar').first(),
      ).toBeVisible();
      await selectDemo(page, '迷你图');
      await trackTables();
      await expect(
        table(page).locator('.clarity-xtable--sparkline').first(),
      ).toBeVisible();
      await goHome(page);
      await waitProbe(page, (snap) => snap.tables === 0 && snap.workers === 0);
    }
    async function heap() {
      // Wait for delayed UI cleanup and release objects retained only by DevTools logs.
      await page.waitForTimeout(1000);
      await session.send('Runtime.discardConsoleEntries');
      await session.send('HeapProfiler.collectGarbage');
      return (await session.send('Runtime.getHeapUsage')).usedSize;
    }
    let baselineIds;
    async function snapshot(name) {
      const chunks = [];
      const collect = ({ chunk }) => chunks.push(chunk);
      session.on('HeapProfiler.addHeapSnapshotChunk', collect);
      try {
        await session.send('HeapProfiler.takeHeapSnapshot', {
          reportProgress: false,
        });
      } finally {
        session.off('HeapProfiler.addHeapSnapshotChunk', collect);
      }
      const body = chunks.join('');
      const snapshotPath = testInfo.outputPath(`${name}.heapsnapshot`);
      mkdirSync(dirname(snapshotPath), { recursive: true });
      writeFileSync(snapshotPath, body);
      await testInfo.attach(`${name}.heapsnapshot`, {
        path: snapshotPath,
        contentType: 'application/json',
      });
      const data = JSON.parse(body);
      const report = analyzeHeapSnapshot(data, baselineIds);
      if (!baselineIds) {
        const fields = data.snapshot.meta.node_fields;
        const idIndex = fields.indexOf('id');
        baselineIds = new Set();
        for (
          let offset = idIndex;
          offset < data.nodes.length;
          offset += fields.length
        )
          baselineIds.add(data.nodes[offset]);
      }
      const reportPath = testInfo.outputPath(`${name}-graph.json`);
      writeFileSync(reportPath, JSON.stringify(report));
      await testInfo.attach(`${name}-graph`, {
        path: reportPath,
        contentType: 'application/json',
      });
      console.log(
        '[plugin heap graph]',
        JSON.stringify({
          name,
          reachableNodes: report.reachableNodes,
          targets: report.targets.map(({ retainingPath, ...node }) => ({
            ...node,
            path: retainingPath.map(
              ({ edge, to }) => `${edge.name} -> ${to.name}#${to.id}`,
            ),
          })),
          largestDominators: report.largestDominators
            .slice(0, 5)
            .map(({ retainingPath, ...node }) => node),
        }),
      );
      return report;
    }
    async function markLiveHome() {
      if (!inspectSnapshots) return;
      await page
        .locator('.site-home .clarity-xtable')
        .evaluateAll((nodes, marker) => {
          for (const node of nodes) {
            for (const [kind, target] of Object.entries({
              element: node,
              instance: node.__vueParentComponent,
              bodyElement: node.querySelector('.clarity-xtable--body-wrapper'),
              bodyInstance: node.querySelector('.clarity-xtable--body-wrapper')
                ?.__vueParentComponent,
            })) {
              if (target)
                Object.defineProperty(target, marker, {
                  value: `live-home:${kind}`,
                  configurable: true,
                });
            }
          }
        }, HEAP_TARGET_PROPERTY);
    }
    try {
      for (let warmup = 0; warmup < 10; warmup += 1) await cycle();
      await page.waitForTimeout(4000);
      const baseline = await heap();
      await markLiveHome();
      const before = inspectSnapshots ? await snapshot('plugin-before') : null;
      const samples = [];
      for (let batch = 0; batch < 10; batch += 1) {
        await cycle();
        await cycle();
        samples.push(await heap());
      }
      const result = { baseline, samples };
      if (before) {
        await markLiveHome();
        const after = await snapshot('plugin-after');
        const beforeTotals = new Map(
          before.totals.map((total) => [total.name, total]),
        );
        const growth = after.totals
          .map((total) => ({
            name: total.name,
            count: total.count - (beforeTotals.get(total.name)?.count ?? 0),
            bytes: total.bytes - (beforeTotals.get(total.name)?.bytes ?? 0),
          }))
          .filter(({ bytes }) => bytes > 0)
          .sort((a, b) => b.bytes - a.bytes)
          .slice(0, 30);
        console.log('[plugin heap growth]', JSON.stringify(growth));
        await testInfo.attach('plugin-heap-growth', {
          body: JSON.stringify(growth),
          contentType: 'application/json',
        });
        expect(
          after.targets.filter(
            ({ kind, reachable }) =>
              reachable && !kind.startsWith('live-home:'),
          ),
        ).toEqual([]);
        expect(
          after.targets.filter(
            ({ kind, reachable }) => reachable && kind.startsWith('live-home:'),
          ),
        ).toHaveLength(4);
        // 等待额外绘制和 GC，区分卸载残留与当前首页的原生布局对象。
        await page.waitForTimeout(5000);
        await heap();
        const settled = await snapshot('plugin-settled');
        expect(
          settled.targets.filter(
            ({ kind, reachable }) =>
              reachable && !kind.startsWith('live-home:'),
          ),
        ).toEqual([]);
      }
      const instances = await page.evaluate(() => ({
        tracked: window.__unmountedTableRefs.length,
        retained: window.__unmountedTableRefs
          .filter(({ reference }) => reference.deref())
          .map(({ kind }) => kind),
      }));
      result.instances = instances;
      console.log('[plugin GC heap]', JSON.stringify(result));
      await testInfo.attach('plugin-gc-heap-samples', {
        body: JSON.stringify(result),
        contentType: 'application/json',
      });
      expect(samples.at(-1) - baseline).toBeLessThan(4 * 1024 * 1024);
      expect(samples.at(-1) - samples[0]).toBeLessThan(2 * 1024 * 1024);
      expect(instances.tracked).toBeGreaterThan(0);
      expect(instances.retained).toEqual([]);
      expect(errors).toEqual([]);
    } finally {
      await session.detach();
    }
  });

  test('Pivot enter/leave and apply cycles keep workers and tables bounded', async ({
    page,
  }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));

    await openDemo(page, '透视分析');
    const baseline = await readProbe(page);

    for (let i = 0; i < 6; i += 1) {
      await selectDemo(page, '基础');
      await selectDemo(page, '透视分析');
    }

    const mid = await readProbe(page);
    expect(mid.workers).toBeLessThanOrEqual(2);
    expect(mid.windowListeners).toBeLessThanOrEqual(
      baseline.windowListeners + 48,
    );

    await goHome(page);
    await waitProbe(page, (snap) => snap.tables === 0 && snap.workers === 0, {
      timeout: 15_000,
    });
    expect(errors).toEqual([]);
  });

  test('remote pivot enter/leave and pagination keep workers bounded', async ({
    page,
  }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));

    await openDemo(page, '远程透视');
    const result = page.getByRole('region', {
      name: '远程透视结果',
      exact: true,
    });
    const baseline = await readProbe(page);

    for (let i = 0; i < 5; i += 1) {
      await selectDemo(page, '基础');
      await selectDemo(page, '远程透视');
      await expect(result.getByRole('status')).toContainText('demo-v1');
    }

    const pager = page.getByRole('navigation', {
      name: '远程分页',
      exact: true,
    });
    await expect(pager).toContainText('1 / 3');
    await pager.getByRole('button', { name: '下一页', exact: true }).click();
    await expect(pager).toContainText('2 / 3');
    await pager.getByRole('button', { name: '上一页', exact: true }).click();
    await expect(pager).toContainText('1 / 3');

    const after = await readProbe(page);
    expect(after.workers).toBeLessThanOrEqual(2);
    expect(after.windowListeners).toBeLessThanOrEqual(
      baseline.windowListeners + 48,
    );

    await goHome(page);
    await waitProbe(page, (snap) => snap.tables === 0 && snap.workers === 0, {
      timeout: 15_000,
    });
    expect(errors).toEqual([]);
  });

  test('format and sparkline enter/leave cycles keep DOM probes bounded', async ({
    page,
  }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));

    await openDemo(page, '条件格式');
    const baseline = await readProbe(page);

    for (let i = 0; i < 4; i += 1) {
      await switchOn(page, '启用数据条');
      await page.getByRole('button', { name: '应用格式', exact: true }).click();
      await expect(
        table(page).locator('.clarity-xtable--data-bar').first(),
      ).toBeVisible();
      await page.getByRole('button', { name: '清除格式', exact: true }).click();
      await expect(
        table(page).locator('.clarity-xtable--data-bar'),
      ).toHaveCount(0);
      await selectDemo(page, '迷你图');
      await expect(
        table(page).locator('.clarity-xtable--sparkline').first(),
      ).toBeVisible();
      await switchOn(page, '显示迷你图', false);
      await expect(
        table(page).locator('.clarity-xtable--sparkline'),
      ).toHaveCount(0);
      await switchOn(page, '显示迷你图', true);
      await selectDemo(page, '条件格式');
    }

    const after = await readProbe(page);
    expect(after.tables).toBe(1);
    expect(after.workers).toBeLessThanOrEqual(1);
    expect(after.windowListeners).toBeLessThanOrEqual(
      baseline.windowListeners + 48,
    );
    expect(after.tableNodes).toBeLessThanOrEqual(baseline.tableNodes * 2 + 400);

    await goHome(page);
    await waitProbe(page, (snap) => snap.tables === 0 && snap.workers === 0);
    expect(errors).toEqual([]);
  });
});
