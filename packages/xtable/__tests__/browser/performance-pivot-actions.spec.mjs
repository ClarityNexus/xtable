import { writeFile } from 'node:fs/promises';
import { test, expect } from '@playwright/test';
import { unmountNativeHost } from '../../../../devkit/helpers/browser/native-host.mjs';
import { openProductionPerformanceHost } from '../../../../devkit/helpers/browser/production-performance-host.mjs';

test('production host measures consecutive preparation task waits', async ({
  page,
}, testInfo) => {
  await openProductionPerformanceHost(page);
  const report = await page.evaluate(async () => {
    const supported = typeof globalThis.scheduler?.yield === 'function';
    const samples = [];
    for (let repeat = 0; repeat < 4; repeat += 1) {
      const modes =
        repeat % 2 ? ['scheduler', 'timer'] : ['timer', 'scheduler'];
      for (const mode of modes) {
        if (mode === 'scheduler' && !supported) continue;
        const durations = [];
        const start = performance.now();
        for (let index = 0; index < 39; index += 1) {
          const before = performance.now();
          if (mode === 'scheduler') await globalThis.scheduler.yield();
          else
            await new Promise((resolve) => {
              setTimeout(resolve, 0);
            });
          durations.push(performance.now() - before);
        }
        if (repeat > 0)
          samples.push({
            mode,
            repeat,
            elapsedMs: performance.now() - start,
            durations,
          });
      }
    }
    return {
      schedulerYieldSupported: supported,
      waits: 39,
      warmups: 1,
      samples,
      caveat:
        'Scheduling-only waits with alternating mode order, not projection, Worker CPU, paint, cancellation or end-to-end latency acceptance.',
    };
  });
  expect(report.samples).toHaveLength(report.schedulerYieldSupported ? 6 : 3);
  for (const sample of report.samples) {
    expect(sample.durations).toHaveLength(39);
    expect(Number.isFinite(sample.elapsedMs)).toBe(true);
    expect(sample.elapsedMs).toBeGreaterThanOrEqual(0);
  }
  const path = testInfo.outputPath('pivot-prepare-task-waits.json');
  await writeFile(path, JSON.stringify(report, null, 2));
  await testInfo.attach('pivot-prepare-task-waits.json', {
    path,
    contentType: 'application/json',
  });
});

test('production Worker recomputes reactive source edits without fallback', async ({
  page,
}) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openProductionPerformanceHost(page);
  await page.evaluate(async () => {
    const host = window.nativeHost;
    await host.enablePivot();
    const records = host.vue.reactive([
      { id: 'a', region: 'East', amount: 10, note: 'old', unused: () => 1 },
      { id: 'b', region: 'West', amount: 20, note: 'old', unused: () => 1 },
    ]);
    host.reactivePivot = { records, states: [], errors: [] };
    host.mount({
      data: records,
      columns: ['region', 'amount'].map((prop) => ({ prop })),
      pivot: {
        rows: ['region'],
        values: [{ id: 'amount', field: 'amount' }],
        worker: true,
        workerThreshold: 0,
      },
      onPivotStateChange: (state) =>
        host.reactivePivot.states.push(state.status),
      onPivotError: (error) => host.reactivePivot.errors.push(error.message),
      onPivotWorkerFallback: (error) =>
        host.reactivePivot.errors.push(`fallback: ${error.message}`),
    });
  });
  await expect
    .poll(() => page.evaluate(() => window.nativeHost.reactivePivot.states))
    .toEqual(['pending', 'ready']);
  await page.evaluate(async () => {
    const host = window.nativeHost;
    host.reactivePivot.records[0].note = 'new';
    await host.vue.nextTick();
  });
  expect(
    await page.evaluate(() => window.nativeHost.reactivePivot.states),
  ).toEqual(['pending', 'ready']);
  await page.evaluate(() => {
    window.nativeHost.reactivePivot.records[0].amount = 15;
  });
  await expect
    .poll(() => page.evaluate(() => window.nativeHost.reactivePivot.states))
    .toEqual(['pending', 'ready', 'pending', 'ready']);
  await expect(page.locator('tbody')).toContainText('15');
  expect(
    await page.evaluate(() => {
      const host = window.nativeHost;
      const chart = host.table.value.getPivotChartData({ valueId: 'amount' });
      const point = chart.points.find((item) => item.row.region === 'East');
      return {
        amount: point.value,
        originalReference:
          host.table.value.getPivotDrilldown(point.row, point.column)[0] ===
          host.reactivePivot.records[0],
        errors: host.reactivePivot.errors,
      };
    }),
  ).toEqual({ amount: 15, originalReference: true, errors: [] });
  expect(errors).toEqual([]);
  await unmountNativeHost(page);
});

for (const mode of ['edit', 'append', 'remove', 'config']) {
  test(`production Worker supersedes a partially projected reactive source on ${mode}`, async ({
    page,
  }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await openProductionPerformanceHost(page);
    const result = await page.evaluate(async (operation) => {
      const host = window.nativeHost;
      await host.enablePivot();
      const { shallowRef, reactive, nextTick } = host.vue;
      const source = Array.from({ length: 2501 }, (_, index) => ({
        id: String(index),
        region: index % 2 ? 'West' : 'East',
        amount: 1,
        bonus: 2,
      }));
      const reads = [0, 0];
      const data = reactive(source);
      let armed = false;
      let boundary;
      let removed;
      const originals = [...data];
      const initialPivot = {
        rows: ['region'],
        values: [{ id: 'amount', field: 'amount' }],
        totals: false,
        worker: true,
        workerThreshold: 0,
      };
      const state = shallowRef({ pivot: initialPivot });
      [2499, 2500].forEach((index, slot) => {
        Object.defineProperty(source[index], 'amount', {
          enumerable: true,
          get() {
            reads[slot] += 1;
            // 第一次读取来自依赖追踪，第二次来自首片投影。
            if (slot === 0 && armed && reads[0] === 2) {
              armed = false;
              queueMicrotask(() => {
                boundary = [...reads];
                if (operation === 'append')
                  data.push({ id: 'appended', region: 'West', amount: 5 });
                else if (operation === 'remove') [removed] = data.splice(0, 1);
                else if (operation === 'config')
                  state.value = {
                    pivot: {
                      ...initialPivot,
                      values: [{ id: 'amount', field: 'bonus' }],
                    },
                  };
                else data[0].amount = 9;
              });
            }
            return 1;
          },
        });
      });
      const states = [];
      const pivotErrors = [];
      host.mount(
        {
          data,
          columns: ['region', 'amount'].map((prop) => ({ prop })),
          pivot: initialPivot,
          onPivotStateChange: (event) =>
            states.push({ status: event.status, generation: event.generation }),
          onPivotError: (error) => pivotErrors.push(error.message),
          onPivotWorkerFallback: (error) =>
            pivotErrors.push(`fallback: ${error.message}`),
        },
        state,
      );
      const chart = () =>
        host.table.value.getPivotChartData({ valueId: 'amount' });
      const matches = (east, west) => {
        const current = chart();
        const rows = [...document.querySelectorAll('tr[data-v-row-key]')];
        return (
          states.at(-1)?.status === 'ready' &&
          current.points.length === 2 &&
          current.points.every(
            (point) =>
              point.value === (point.row.region === 'East' ? east : west),
          ) &&
          rows.length === 2 &&
          rows.every((row) => {
            const region = row
              .querySelector('td[data-v-col-key="region"]')
              ?.textContent.trim();
            const value = Number(
              row
                .querySelector(`td[data-v-col-key="${current.column.prop}"]`)
                ?.textContent.replaceAll(',', '')
                .trim(),
            );
            return (
              ['East', 'West'].includes(region) &&
              value === (region === 'East' ? east : west)
            );
          })
        );
      };
      const waitFor = async (east, west = 1250) => {
        const deadline = performance.now() + 10000;
        while (!matches(east, west)) {
          if (pivotErrors.length) throw new Error(pivotErrors.join('; '));
          if (performance.now() > deadline)
            throw new Error('Cross-slice pivot did not settle within 10s');
          await new Promise(requestAnimationFrame);
        }
      };
      const exactDrilldown = () =>
        chart().points.every((point) => {
          const expected = data.filter(
            (row) => row.region === point.row.region,
          );
          const drill = host.table.value.getPivotDrilldown(
            point.row,
            point.column,
          );
          return (
            drill.length === expected.length &&
            drill.every((row, index) => row === expected[index])
          );
        });
      try {
        await waitFor(1251);
        states.length = 0;
        reads.fill(0);
        armed = true;
        data[0].amount = 7;
        await nextTick();
        await waitFor(
          { edit: 1259, remove: 1250, append: 1257, config: 2502 }[operation],
          { edit: 1250, remove: 1250, append: 1255, config: 2500 }[operation],
        );
        const editStates = [...states];
        const editDrilldown = exactDrilldown();
        const editLength = data.length;
        const retainedReferences = data.every(
          (row) => row.id === 'appended' || originals.includes(row),
        );
        let configEditStates;
        if (operation === 'config') {
          states.length = 0;
          const unchangedRows = host.table.value.getFilteredAndSortedData();
          data[0].amount = 8;
          await nextTick();
          await new Promise(requestAnimationFrame);
          if (
            states.length ||
            host.table.value.getFilteredAndSortedData() !== unchangedRows
          )
            throw new Error('Old metric still invalidates replacement config');
          data[0].bonus = 5;
          await nextTick();
          await waitFor(2505, 2500);
          configEditStates = [...states];
          if (!exactDrilldown())
            throw new Error('Replacement metric drilldown mismatch');
        }
        states.length = 0;
        if (operation === 'append') data.pop();
        else if (operation === 'remove') data.unshift(removed);
        else if (operation === 'config') {
          state.value = { pivot: initialPivot };
          data[0].bonus = 2;
        }
        data[0].amount = 1;
        await nextTick();
        await waitFor(1251);
        return {
          boundary,
          editStates,
          editDrilldown,
          editLength,
          retainedReferences,
          configEditStates,
          configRestored: state.value.pivot === initialPivot,
          restoreStates: [...states],
          restoredDrilldown: exactDrilldown(),
          sourceRestored:
            data.length === originals.length &&
            data.every(
              (row, index) =>
                row === originals[index] &&
                row.id === String(index) &&
                row.region === (index % 2 ? 'West' : 'East') &&
                row.amount === 1 &&
                row.bonus === 2,
            ),
          pivotErrors,
        };
      } finally {
        armed = false;
        host.app.unmount();
      }
    }, mode);
    expect(result.boundary).toEqual([2, 1]);
    expect(result.editStates.map((event) => event.status)).toEqual([
      'pending',
      'pending',
      'ready',
    ]);
    expect(result.editStates[1].generation).toBeGreaterThan(
      result.editStates[0].generation,
    );
    expect(result.editStates[2].generation).toBe(
      result.editStates[1].generation,
    );
    expect(result.restoreStates.map((event) => event.status)).toEqual([
      'pending',
      'ready',
    ]);
    expect(result.editDrilldown).toBe(true);
    expect(result.editLength).toBe(
      { append: 2502, remove: 2500, edit: 2501, config: 2501 }[mode],
    );
    expect(result.retainedReferences).toBe(true);
    expect(result.restoredDrilldown).toBe(true);
    expect(result.sourceRestored).toBe(true);
    expect(result.configRestored).toBe(true);
    if (mode === 'config')
      expect(result.configEditStates.map((event) => event.status)).toEqual([
        'pending',
        'ready',
      ]);
    expect(result.pivotErrors).toEqual([]);
    expect(errors).toEqual([]);
    await expect(page.locator('#native-host .clarity-xtable')).toHaveCount(0);
  });
}

for (const { mode, lifecycle } of ['native', 'timer'].flatMap((schedulerMode) =>
  ['unmount', 'hidden-resume'].map((operation) => ({
    mode: schedulerMode,
    lifecycle: operation,
  })),
)) {
  test(`production Worker cancels a ${mode} cross-slice wait on ${lifecycle}`, async ({
    page,
  }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await openProductionPerformanceHost(page);
    const result = await page.evaluate(
      async ({ schedulerMode, operation }) => {
        const host = window.nativeHost;
        await host.enablePivot();
        const { reactive, nextTick } = host.vue;
        const reads = [0, 0];
        let enter;
        const source = Array.from({ length: 2501 }, (_, index) => ({
          id: String(index),
          region: index % 2 ? 'West' : 'East',
          amount: 1,
        }));
        [2499, 2500].forEach((index, slot) => {
          Object.defineProperty(source[index], 'amount', {
            enumerable: true,
            get() {
              reads[slot] += 1;
              if (schedulerMode === 'timer' && slot === 0 && reads[0] === 2)
                queueMicrotask(enter);
              return 1;
            },
          });
        });
        const data = reactive(source);
        const states = [];
        const generations = [];
        const pivotErrors = [];
        const workerDescriptor = Object.getOwnPropertyDescriptor(
          globalThis,
          'Worker',
        );
        const schedulerDescriptor = Object.getOwnPropertyDescriptor(
          globalThis,
          'scheduler',
        );
        const NativeWorker = globalThis.Worker;
        let workerStarts = 0;
        let release;
        const entered = new Promise((resolve) => {
          enter = resolve;
        });
        const pending = new Promise((resolve) => {
          release = resolve;
        });
        const nativeYield = Reflect.get(globalThis, 'scheduler');
        if (
          schedulerMode === 'native' &&
          typeof nativeYield?.yield !== 'function'
        )
          throw new Error('Native scheduler.yield unavailable');
        Object.defineProperty(globalThis, 'Worker', {
          configurable: true,
          value: new Proxy(NativeWorker, {
            construct(target, args) {
              workerStarts += 1;
              return Reflect.construct(target, args);
            },
          }),
        });
        Object.defineProperty(globalThis, 'scheduler', {
          configurable: true,
          value:
            schedulerMode === 'native'
              ? {
                  yield() {
                    enter();
                    return pending;
                  },
                }
              : undefined,
        });
        let unmounted = false;
        const restoreGlobal = (name, descriptor) => {
          if (descriptor) Object.defineProperty(globalThis, name, descriptor);
          else Reflect.deleteProperty(globalThis, name);
        };
        try {
          host.mount({
            data,
            columns: ['region', 'amount'].map((prop) => ({ prop })),
            pivot: {
              rows: ['region'],
              values: ['amount'],
              totals: false,
              worker: true,
              workerThreshold: 0,
            },
            onPivotStateChange: (event) => {
              states.push(event.status);
              generations.push(event.generation);
            },
            onPivotError: (error) => pivotErrors.push(error.message),
            onPivotWorkerFallback: (error) =>
              pivotErrors.push(`fallback: ${error.message}`),
          });
          await entered;
          const boundary = [...reads];
          if (operation === 'unmount') {
            host.app.unmount();
            unmounted = true;
          } else
            window.dispatchEvent(
              new CustomEvent('appstate-change', {
                detail: { appState: 'afterhidden' },
              }),
            );
          await nextTick();
          data[0].amount = 9;
          release();
          await nextTick();
          // 原生底层 task 实际完成后再观察，等待不代表取消了它本身。
          if (schedulerMode === 'native') await nativeYield.yield();
          else
            await new Promise((resolve) => {
              setTimeout(resolve, 0);
            });
          await new Promise(requestAnimationFrame);
          await new Promise(requestAnimationFrame);
          let resumed;
          if (operation === 'hidden-resume') {
            if (
              reads[0] !== 2 ||
              reads[1] !== 1 ||
              workerStarts !== 0 ||
              states.join('/') !== 'pending/idle'
            )
              throw new Error(
                'Hidden preparation continued or source edit scheduled work',
              );
            // 恢复时使用真实原生能力；timer 模式保留真实回退等待。
            if (schedulerMode === 'native') {
              restoreGlobal('scheduler', schedulerDescriptor);
            }
            window.dispatchEvent(
              new CustomEvent('appstate-change', {
                detail: { appState: 'beforeshow' },
              }),
            );
            window.dispatchEvent(
              new CustomEvent('appstate-change', {
                detail: { appState: 'aftershow' },
              }),
            );
            const deadline = performance.now() + 10000;
            const matchesResumed = () => {
              const current = host.table.value.getPivotChartData();
              const rows = [...document.querySelectorAll('tr[data-v-row-key]')];
              return (
                states.at(-1) === 'ready' &&
                current.points.length === 2 &&
                current.points.every(
                  (point) =>
                    point.value === (point.row.region === 'East' ? 1259 : 1250),
                ) &&
                rows.length === 2 &&
                rows.every((row) => {
                  const region = row
                    .querySelector('td[data-v-col-key="region"]')
                    ?.textContent.trim();
                  const value = Number(
                    row
                      .querySelector(
                        `td[data-v-col-key="${current.column.prop}"]`,
                      )
                      ?.textContent.replaceAll(',', '')
                      .trim(),
                  );
                  return (
                    ['East', 'West'].includes(region) &&
                    value === (region === 'East' ? 1259 : 1250)
                  );
                })
              );
            };
            while (!matchesResumed()) {
              if (pivotErrors.length) throw new Error(pivotErrors.join('; '));
              if (performance.now() > deadline)
                throw new Error('Resumed pivot did not settle within 10s');
              await new Promise(requestAnimationFrame);
            }
            const current = host.table.value.getPivotChartData();
            resumed = {
              exactDrilldown: current.points.every((point) => {
                const expected = data.filter(
                  (row) => row.region === point.row.region,
                );
                const drill = host.table.value.getPivotDrilldown(
                  point.row,
                  point.column,
                );
                return (
                  drill.length === expected.length &&
                  drill.every((row, index) => row === expected[index])
                );
              }),
              latestGeneration:
                generations[3] === generations[2] &&
                generations[2] > generations[1] &&
                generations[1] > generations[0],
              sourceUnchanged: data.every(
                (row, index) =>
                  row.id === String(index) &&
                  row.region === (index % 2 ? 'West' : 'East') &&
                  row.amount === (index === 0 ? 9 : 1),
              ),
            };
            host.app.unmount();
            unmounted = true;
            const eventCount = states.length;
            data[0].amount = 1;
            window.dispatchEvent(
              new CustomEvent('appstate-change', {
                detail: { appState: 'aftershow' },
              }),
            );
            await nextTick();
            await new Promise(requestAnimationFrame);
            if (states.length !== eventCount)
              throw new Error('Unmounted lifecycle listener scheduled work');
          }
          return {
            boundary,
            finalReads: [...reads],
            states,
            workerStarts,
            pivotErrors,
            resumed,
          };
        } finally {
          if (!unmounted) host.app.unmount();
          release();
          restoreGlobal('Worker', workerDescriptor);
          restoreGlobal('scheduler', schedulerDescriptor);
        }
      },
      { schedulerMode: mode, operation: lifecycle },
    );
    if (lifecycle === 'unmount')
      expect(result).toEqual({
        boundary: [2, 1],
        finalReads: [2, 1],
        states: ['pending'],
        workerStarts: 0,
        pivotErrors: [],
        resumed: undefined,
      });
    else {
      expect(result.boundary).toEqual([2, 1]);
      expect(result.states).toEqual(['pending', 'idle', 'pending', 'ready']);
      expect(result.workerStarts).toBe(1);
      expect(result.pivotErrors).toEqual([]);
      expect(result.resumed).toEqual({
        exactDrilldown: true,
        latestGeneration: true,
        sourceUnchanged: true,
      });
    }
    expect(errors).toEqual([]);
    await expect(page.locator('#native-host .clarity-xtable')).toHaveCount(0);
  });
}

test('100k reactive Worker pivot source edit production baseline', async ({
  page,
  browser,
}, testInfo) => {
  test.setTimeout(120000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openProductionPerformanceHost(page);
  await page.evaluate(() => window.nativeHost.enablePivot());
  const timerOnly = process.env.CLARITY_PIVOT_TIMER_YIELD === '1';
  if (timerOnly)
    await page.evaluate(() => {
      Object.defineProperty(globalThis, 'scheduler', { value: undefined });
    });
  const profiling = process.env.CLARITY_PIVOT_CPU_PROFILE === '1';
  const profiler = profiling ? await page.context().newCDPSession(page) : null;
  let cpuProfile;
  if (profiler) {
    await profiler.send('Profiler.enable');
    await page.exposeFunction('__startPivotCpuProfile', () =>
      profiler.send('Profiler.start'),
    );
    await page.exposeFunction('__stopPivotCpuProfile', async () => {
      const { profile } = await profiler.send('Profiler.stop');
      cpuProfile = profile;
    });
  }
  const samples = [];
  for (let repeat = 0; repeat < 4; repeat += 1) {
    const sample = await page.evaluate(
      async (profileEdit) => {
        const host = window.nativeHost;
        const { reactive, nextTick } = host.vue;
        const frame = () => new Promise(requestAnimationFrame);
        const data = reactive(
          Array.from({ length: 100000 }, (_, index) => ({
            id: String(index),
            region: `R${index % 4}`,
            amount: index % 11,
            note: 'old',
          })),
        );
        const expected = [0, 0, 0, 0];
        data.forEach((row, index) => {
          expected[index % 4] += row.amount;
        });
        const states = [];
        const pivotErrors = [];
        host.mount({
          data,
          columns: ['region', 'amount'].map((prop) => ({ prop })),
          height: 480,
          virtualScrollY: true,
          pivot: {
            rows: ['region'],
            values: [{ id: 'amount', field: 'amount' }],
            totals: false,
            worker: true,
            workerThreshold: 0,
          },
          onPivotStateChange: (event) => states.push(event.status),
          onPivotError: (error) => pivotErrors.push(error.message),
          onPivotWorkerFallback: (error) =>
            pivotErrors.push(`fallback: ${error.message}`),
        });
        const chart = () =>
          host.table.value.getPivotChartData({ valueId: 'amount' });
        const resultMatches = (delta) => {
          const { points } = chart();
          return (
            points.length === 4 &&
            points.every(
              (point) =>
                point.value ===
                expected[Number(point.row.region.slice(1))] +
                  (point.row.region === 'R0' ? delta : 0),
            )
          );
        };
        const domMatches = (delta) => {
          const result = chart();
          const rows = [...document.querySelectorAll('tr[data-v-row-key]')];
          return (
            rows.length === 4 &&
            rows.every((row) => {
              const region = row
                .querySelector('td[data-v-col-key="region"]')
                ?.textContent.trim();
              const value = Number(
                row
                  .querySelector(`td[data-v-col-key="${result.column.prop}"]`)
                  ?.textContent.replaceAll(',', '')
                  .trim(),
              );
              return (
                /^R[0-3]$/.test(region) &&
                value ===
                  expected[Number(region.slice(1))] +
                    (region === 'R0' ? delta : 0)
              );
            })
          );
        };
        const waitFor = async (check) => {
          const deadline = performance.now() + 10000;
          while (!check()) {
            if (pivotErrors.length) throw new Error(pivotErrors.join('; '));
            if (performance.now() > deadline)
              throw new Error('Reactive pivot did not settle within 10s');
            await frame();
          }
        };
        await nextTick();
        await waitFor(
          () => states.at(-1) === 'ready' && resultMatches(0) && domMatches(0),
        );
        await frame();
        await frame();
        states.length = 0;
        const snapshot = host.table.value.getFilteredAndSortedData();
        data[0].note = 'new';
        await nextTick();
        await frame();
        await frame();
        const unrelatedUnchanged =
          states.length === 0 &&
          host.table.value.getFilteredAndSortedData() === snapshot;
        if (profileEdit) await window.__startPivotCpuProfile();
        const tasks = [];
        const observer = new PerformanceObserver((list) =>
          tasks.push(...list.getEntries().map(({ duration }) => duration)),
        );
        observer.observe({ type: 'longtask' });
        try {
          const start = performance.now();
          data[0].amount = 7;
          await nextTick();
          const flushMs = performance.now() - start;
          await waitFor(() => states.at(-1) === 'ready' && resultMatches(7));
          const resultReadyMs = performance.now() - start;
          await waitFor(() => domMatches(7));
          const renderedReadyMs = performance.now() - start;
          await frame();
          await frame();
          const settledMs = performance.now() - start;
          tasks.push(...observer.takeRecords().map(({ duration }) => duration));
          observer.disconnect();
          if (profileEdit) await window.__stopPivotCpuProfile();
          // 完整下钻与源核对放在计时外，保留原响应式记录身份。
          const exactDrilldown = chart().points.every((point) => {
            const group = Number(point.row.region.slice(1));
            const drill = host.table.value.getPivotDrilldown(
              point.row,
              point.column,
            );
            return (
              drill.length === 25000 &&
              drill.every((row, index) => row === data[index * 4 + group])
            );
          });
          const editStates = [...states];
          states.length = 0;
          const restoreStart = performance.now();
          data[0].amount = 0;
          await nextTick();
          await waitFor(() => states.at(-1) === 'ready' && resultMatches(0));
          const restoreResultReadyMs = performance.now() - restoreStart;
          await waitFor(() => domMatches(0));
          const restoreRenderedReadyMs = performance.now() - restoreStart;
          return {
            flushMs,
            resultReadyMs,
            renderedReadyMs,
            settledMs,
            restoreResultReadyMs,
            restoreRenderedReadyMs,
            unrelatedUnchanged,
            exactDrilldown,
            editStates,
            restoreStates: [...states],
            pivotErrors,
            sourceRestored: data.every(
              (row, index) =>
                row.id === String(index) &&
                row.region === `R${index % 4}` &&
                row.amount === index % 11 &&
                row.note === (index === 0 ? 'new' : 'old'),
            ),
            longTasks: {
              count: tasks.length,
              totalMs: tasks.reduce((sum, value) => sum + value, 0),
              maxMs: Math.max(0, ...tasks),
            },
          };
        } finally {
          observer.disconnect();
        }
      },
      profiling && repeat > 0,
    );
    for (const key of [
      'unrelatedUnchanged',
      'exactDrilldown',
      'sourceRestored',
    ])
      expect(sample[key], key).toBe(true);
    expect(sample.pivotErrors).toEqual([]);
    expect(sample.editStates).toEqual(['pending', 'ready']);
    expect(sample.restoreStates).toEqual(['pending', 'ready']);
    for (const key of [
      'flushMs',
      'resultReadyMs',
      'renderedReadyMs',
      'settledMs',
      'restoreResultReadyMs',
      'restoreRenderedReadyMs',
    ]) {
      expect(Number.isFinite(sample[key])).toBe(true);
      expect(sample[key]).toBeGreaterThanOrEqual(0);
    }
    expect(sample.resultReadyMs).toBeGreaterThanOrEqual(sample.flushMs);
    expect(sample.renderedReadyMs).toBeGreaterThanOrEqual(sample.resultReadyMs);
    expect(sample.settledMs).toBeGreaterThanOrEqual(sample.renderedReadyMs);
    if (repeat > 0) {
      samples.push({ mode: 'worker', repeat, ...sample });
      if (profiling) {
        const profileName = `pivot-reactive-edit-${repeat}.cpuprofile`;
        const profilePath = testInfo.outputPath(profileName);
        await writeFile(profilePath, JSON.stringify(cpuProfile));
        await testInfo.attach(profileName, {
          path: profilePath,
          contentType: 'application/json',
        });
      }
    }
    await unmountNativeHost(page);
  }
  await profiler?.detach();
  expect(errors).toEqual([]);
  const report = {
    schemaVersion: 1,
    scenario: { rows: 100000, sourceFields: 4, groups: 4, editedRows: 1 },
    environment: {
      browser: browser.version(),
      platform: process.platform,
      arch: process.arch,
      viewport: testInfo.project.use.viewport,
      entry: 'production-bundle',
      warmupsPerMode: 1,
      repeatsPerMode: 3,
      mainThreadCpuProfiling: profiling,
      timerYieldForced: timerOnly,
    },
    caveat:
      'Programmatic required-field edit on a reactive synthetic source in Worker mode only, not UI editing or a configuration action. No runtime audit or sync comparison: sync requires source-reference replacement. Fresh mounts, small sample, no timing threshold. Flush includes reactive dependency tracking; Worker reactive projection still runs on host. Result checks actual sums, DOM checks cell values, then two RAF callbacks, not proof of paint. Full original-reference drilldown and source restoration outside timing. LongTasks cover edit through two RAF callbacks only, not mount or restore. Optional CDP CPU profiles sample the main-thread edit window only, not Worker CPU; profiled timings include instrumentation overhead and are not comparable to unprofiled baselines. Not CPU/FPS, financial precision, customer or production acceptance.',
    samples,
  };
  const name = 'pivot-reactive-edit-100k.json';
  const path = testInfo.outputPath(name);
  await writeFile(path, JSON.stringify(report, null, 2));
  await testInfo.attach(name, { path, contentType: 'application/json' });
  console.log(JSON.stringify(report));
});

test('100k production Worker coalesces batches and supersedes deferred source edits', async ({
  page,
}) => {
  test.setTimeout(120000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openProductionPerformanceHost(page);
  const result = await page.evaluate(async () => {
    const host = window.nativeHost;
    await host.enablePivot();
    const { reactive, nextTick } = host.vue;
    const data = reactive(
      Array.from({ length: 100000 }, (_, index) => ({
        id: String(index),
        region: `R${index % 4}`,
        amount: index % 11,
      })),
    );
    const expected = [0, 0, 0, 0];
    data.forEach((row, index) => {
      expected[index % 4] += row.amount;
    });
    const states = [];
    const pivotErrors = [];
    let supersede = false;
    host.mount({
      data,
      columns: ['region', 'amount'].map((prop) => ({ prop })),
      pivot: {
        rows: ['region'],
        values: [{ id: 'amount', field: 'amount' }],
        totals: false,
        worker: true,
        workerThreshold: 0,
      },
      onPivotStateChange: (event) => {
        states.push({ status: event.status, generation: event.generation });
        if (event.status === 'pending' && supersede) {
          supersede = false;
          // 在延后 prepare 之前产生新代次，不以耗时猜测 Worker 是否启动。
          queueMicrotask(() => {
            data[0].amount += 3;
          });
        }
      },
      onPivotError: (error) => pivotErrors.push(error.message),
      onPivotWorkerFallback: (error) =>
        pivotErrors.push(`fallback: ${error.message}`),
    });
    const chart = () =>
      host.table.value.getPivotChartData({ valueId: 'amount' });
    const matches = (deltas) => {
      const current = chart();
      const rows = [...document.querySelectorAll('tr[data-v-row-key]')];
      return (
        states.at(-1)?.status === 'ready' &&
        current.points.length === 4 &&
        current.points.every((point) => {
          const group = Number(point.row.region.slice(1));
          return point.value === expected[group] + deltas[group];
        }) &&
        rows.length === 4 &&
        rows.every((row) => {
          const region = row
            .querySelector('td[data-v-col-key="region"]')
            ?.textContent.trim();
          const value = Number(
            row
              .querySelector(`td[data-v-col-key="${current.column.prop}"]`)
              ?.textContent.replaceAll(',', '')
              .trim(),
          );
          const group = Number(region?.slice(1));
          return (
            /^R[0-3]$/.test(region) && value === expected[group] + deltas[group]
          );
        })
      );
    };
    const waitFor = async (deltas) => {
      const deadline = performance.now() + 10000;
      while (!matches(deltas)) {
        if (pivotErrors.length) throw new Error(pivotErrors.join('; '));
        if (performance.now() > deadline)
          throw new Error('Batch pivot did not settle within 10s');
        await new Promise(requestAnimationFrame);
      }
    };
    const exactDrilldown = () =>
      chart().points.every((point) => {
        const group = Number(point.row.region.slice(1));
        const drill = host.table.value.getPivotDrilldown(
          point.row,
          point.column,
        );
        return (
          drill.length === 25000 &&
          drill.every((row, index) => row === data[index * 4 + group])
        );
      });
    await waitFor([0, 0, 0, 0]);
    states.length = 0;
    // 同一调用栈内修改 200 行，并重复修改首行。
    for (let index = 0; index < 200; index += 1) data[index].amount += 1;
    data[0].amount += 2;
    await nextTick();
    await waitFor([52, 50, 50, 50]);
    const batchStates = [...states];
    const batchDrilldown = exactDrilldown();
    states.length = 0;
    supersede = true;
    data[0].amount += 1;
    await nextTick();
    await waitFor([56, 50, 50, 50]);
    const supersededStates = [...states];
    const supersededDrilldown = exactDrilldown();
    states.length = 0;
    for (let index = 0; index < 200; index += 1)
      data[index].amount = index % 11;
    await nextTick();
    await waitFor([0, 0, 0, 0]);
    return {
      batchStates,
      supersededStates,
      restoreStates: [...states],
      batchDrilldown,
      supersededDrilldown,
      restoredDrilldown: exactDrilldown(),
      sourceRestored: data.every(
        (row, index) =>
          row.id === String(index) &&
          row.region === `R${index % 4}` &&
          row.amount === index % 11,
      ),
      pivotErrors,
    };
  });
  expect(result.batchStates.map((event) => event.status)).toEqual([
    'pending',
    'ready',
  ]);
  expect(result.supersededStates.map((event) => event.status)).toEqual([
    'pending',
    'pending',
    'ready',
  ]);
  expect(result.restoreStates.map((event) => event.status)).toEqual([
    'pending',
    'ready',
  ]);
  expect(result.batchStates[1].generation).toBe(
    result.batchStates[0].generation,
  );
  expect(result.supersededStates[1].generation).toBeGreaterThan(
    result.supersededStates[0].generation,
  );
  expect(result.supersededStates[2].generation).toBe(
    result.supersededStates[1].generation,
  );
  expect(result.restoreStates[0].generation).toBeGreaterThan(
    result.supersededStates[2].generation,
  );
  expect(result.restoreStates[1].generation).toBe(
    result.restoreStates[0].generation,
  );
  for (const key of [
    'batchDrilldown',
    'supersededDrilldown',
    'restoredDrilldown',
    'sourceRestored',
  ])
    expect(result[key], key).toBe(true);
  expect(result.pivotErrors).toEqual([]);
  expect(errors).toEqual([]);
  await unmountNativeHost(page);
});

test('100k audited pivot action production baseline', async ({
  page,
  browser,
}, testInfo) => {
  test.setTimeout(120000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openProductionPerformanceHost(page);
  await page.evaluate(async () => {
    await window.nativeHost.enableActionAudit();
    await window.nativeHost.enablePivot();
  });
  const samples = [];
  for (const mode of ['sync', 'worker']) {
    for (let repeat = 0; repeat < 4; repeat += 1) {
      const sample = await page.evaluate(async (runMode) => {
        const host = window.nativeHost;
        const { shallowRef, nextTick } = host.vue;
        const frame = () => new Promise(requestAnimationFrame);
        const initialPivot =
          host.createPivotQuestionConfig('按仓库汇总已过账出库数量和金额');
        const targetPivot =
          host.createPivotQuestionConfig('按物料汇总已过账出库数量和金额');
        // Worker 变体仅用于基准，不改变场景登记模板或其授权白名单。
        if (runMode === 'worker') {
          initialPivot.worker = true;
          targetPivot.worker = true;
        }
        const initial = {
          filters: {},
          sorts: {},
          rules: [],
          pivot: initialPivot,
        };
        const state = shallowRef(initial);
        const data = Array.from({ length: 100000 }, (_, index) => ({
          id: String(index),
          warehouse: `W${index % 4}`,
          material: `M${index % 8}`,
          month: '2026-11',
          quantity: index % 11,
          amount: (index % 11) * 100,
          status: index % 5 === 0 ? '草稿' : '已过账',
        }));
        const expected = (field) => {
          const groups = new Map();
          for (const row of data) {
            if (row.status !== '已过账') continue;
            const group = groups.get(row[field]) || {
              quantity: 0,
              amount: 0,
              ids: [],
            };
            group.quantity += row.quantity;
            group.amount += row.amount;
            group.ids.push(row.id);
            groups.set(row[field], group);
          }
          return groups;
        };
        const warehouses = expected('warehouse');
        const materials = expected('material');
        const statuses = [];
        const pivotErrors = [];
        host.mount(
          {
            data,
            columns: [
              'id',
              'warehouse',
              'material',
              'month',
              'quantity',
              'amount',
              'status',
            ].map((prop) => ({ prop, width: 140 })),
            height: 480,
            virtualScrollY: true,
            onPivotStateChange: (event) => statuses.push(event),
            onPivotError: (error) => pivotErrors.push(error.message),
            onPivotWorkerFallback: (error) =>
              pivotErrors.push(`fallback: ${error.message}`),
          },
          state,
        );
        const chart = (valueId) =>
          host.table.value.getPivotChartData({ valueId });
        const waitResult = async (count) => {
          const deadline = performance.now() + 10000;
          while (true) {
            if (pivotErrors.length) throw new Error(pivotErrors.join('; '));
            if (
              chart('quantity').points.length === count &&
              (runMode === 'sync' || statuses.at(-1)?.status === 'ready')
            )
              return;
            if (performance.now() > deadline)
              throw new Error('Pivot did not settle within 10s');
            await frame();
          }
        };
        const verify = (field, groups) => {
          const quantity = chart('quantity');
          const amount = chart('amount');
          const rawRows = host.table.value.getFilteredAndSortedData();
          // 合计属于补充行，不在公开筛排明细数组中；核对真实渲染值。
          const total = [
            ...document.querySelectorAll('tr[data-v-row-key]'),
          ].find(
            (row) =>
              row
                .querySelector(`td[data-v-col-key="${field}"]`)
                ?.textContent.trim() === '合计',
          );
          const totalValue = (column) =>
            Number(
              total
                ?.querySelector(`td[data-v-col-key="${column.prop}"]`)
                ?.textContent.replaceAll(',', '')
                .trim(),
            );
          return (
            quantity.points.length === groups.size &&
            amount.points.length === groups.size &&
            rawRows.length === groups.size &&
            totalValue(quantity.column) ===
              [...groups.values()].reduce(
                (sum, group) => sum + group.quantity,
                0,
              ) &&
            totalValue(amount.column) ===
              [...groups.values()].reduce(
                (sum, group) => sum + group.amount,
                0,
              ) &&
            quantity.points.every((point) => {
              const group = groups.get(point.row[field]);
              const amountPoint = amount.points.find(
                (item) => item.row[field] === point.row[field],
              );
              const drill = host.table.value.getPivotDrilldown(
                point.row,
                point.column,
              );
              return (
                group &&
                point.value === group.quantity &&
                amountPoint?.value === group.amount &&
                drill.length === group.ids.length &&
                drill.every(
                  (row, index) =>
                    row.id === group.ids[index] && row.status === '已过账',
                )
              );
            })
          );
        };
        const waitRendered = async (field, count) => {
          const deadline = performance.now() + 10000;
          while (
            document.querySelectorAll(
              `tr[data-v-row-key] td[data-v-col-key="${field}"]`,
            ).length !==
            count + 1
          ) {
            if (pivotErrors.length) throw new Error(pivotErrors.join('; '));
            if (performance.now() > deadline)
              throw new Error('Pivot DOM did not settle within 10s');
            await frame();
          }
        };
        await nextTick();
        await waitResult(4);
        await waitRendered('warehouse', 4);
        await frame();
        await frame();
        const initialVerified = verify('warehouse', warehouses);
        const auditWritesMs = [];
        const runtime = host.createTableActionRuntime(
          host.createTableActionHost(host.table, {
            state,
            getContext: () => ({
              actorId: 'synthetic-benchmark',
              resourceId: `100k-pivot-${runMode}`,
              dataVersion: 'fixture-v1',
            }),
            authorize: (plan) =>
              JSON.stringify(plan.actions) ===
              JSON.stringify([{ type: 'setPivot', pivot: targetPivot }]),
            audit: async (event) => {
              const start = performance.now();
              await host.accessSceneAudit(event);
              auditWritesMs.push(performance.now() - start);
            },
          }),
        );
        const tasks = [];
        const observer = new PerformanceObserver((list) =>
          tasks.push(...list.getEntries().map(({ duration }) => duration)),
        );
        observer.observe({ type: 'longtask' });
        try {
          const previewStart = performance.now();
          const token = runtime.preview({
            id: 'benchmark-pivot',
            source: 'template',
            intent: 'Material totals for posted records',
            confidence: 1,
            actions: [{ type: 'setPivot', pivot: targetPivot }],
          });
          const previewMs = performance.now() - previewStart;
          const previewUnchanged =
            state.value === initial && chart('quantity').points.length === 4;
          statuses.length = 0;
          const start = performance.now();
          const receipt = await runtime.apply(token, { confirmed: true });
          const commitMs = performance.now() - start;
          await waitResult(8);
          const resultReadyMs = performance.now() - start;
          await waitRendered('material', 8);
          const renderedReadyMs = performance.now() - start;
          await frame();
          await frame();
          const settledMs = performance.now() - start;
          tasks.push(...observer.takeRecords().map(({ duration }) => duration));
          observer.disconnect();
          const exactResult = verify('material', materials);
          const appliedStatuses = statuses.map(({ status }) => status);
          const rendered = document.querySelector('.clarity-xtable');
          const firstRowRendered = rendered.textContent.includes('M0');
          const renderedRows =
            rendered.querySelectorAll('tr[data-v-row-key]').length;
          statuses.length = 0;
          const rollbackStart = performance.now();
          await runtime.rollback(receipt);
          const rollbackCommitMs = performance.now() - rollbackStart;
          await waitResult(4);
          const rollbackResultReadyMs = performance.now() - rollbackStart;
          await waitRendered('warehouse', 4);
          const rollbackRenderedReadyMs = performance.now() - rollbackStart;
          await frame();
          await frame();
          const rollbackSettledMs = performance.now() - rollbackStart;
          const restored =
            verify('warehouse', warehouses) &&
            JSON.stringify(state.value) === JSON.stringify(initial);
          const auditReadStart = performance.now();
          const audits = await host.accessSceneAudit();
          const auditReadMs = performance.now() - auditReadStart;
          const last = audits.slice(-2);
          return {
            previewMs,
            commitMs,
            resultReadyMs,
            renderedReadyMs,
            settledMs,
            rollbackCommitMs,
            rollbackResultReadyMs,
            rollbackRenderedReadyMs,
            rollbackSettledMs,
            auditWritesMs,
            auditReadMs,
            auditCount: audits.length,
            auditVerified:
              last[0]?.operation === 'apply' &&
              last[1]?.operation === 'rollback' &&
              last.every(
                (event) =>
                  event.context?.resourceId === `100k-pivot-${runMode}`,
              ) &&
              JSON.stringify(last[0]?.after.pivot) ===
                JSON.stringify(targetPivot) &&
              JSON.stringify(last[1]?.after.pivot) ===
                JSON.stringify(initialPivot),
            initialVerified,
            previewUnchanged,
            exactResult,
            restored,
            firstRowRendered,
            renderedRows,
            appliedStatuses,
            rollbackStatuses: statuses.map(({ status }) => status),
            pivotErrors,
            sourceUnchanged: data.every(
              (row, index) =>
                row.id === String(index) &&
                row.warehouse === `W${index % 4}` &&
                row.material === `M${index % 8}` &&
                row.month === '2026-11' &&
                row.quantity === index % 11 &&
                row.amount === (index % 11) * 100 &&
                row.status === (index % 5 === 0 ? '草稿' : '已过账'),
            ),
            longTasks: {
              count: tasks.length,
              totalMs: tasks.reduce((sum, value) => sum + value, 0),
              maxMs: Math.max(0, ...tasks),
            },
          };
        } finally {
          observer.disconnect();
        }
      }, mode);
      for (const key of [
        'initialVerified',
        'previewUnchanged',
        'exactResult',
        'restored',
        'sourceUnchanged',
        'firstRowRendered',
        'auditVerified',
      ])
        expect(sample[key], key).toBe(true);
      expect(sample.auditWritesMs).toHaveLength(2);
      expect(sample.auditCount).toBe(
        (mode === 'sync' ? 0 : 8) + (repeat + 1) * 2,
      );
      expect(sample.pivotErrors).toEqual([]);
      expect(sample.renderedRows).toBeGreaterThan(0);
      expect(sample.renderedRows).toBeLessThan(100);
      if (mode === 'worker') {
        expect(sample.appliedStatuses).toEqual(['pending', 'ready']);
        expect(sample.rollbackStatuses).toEqual(['pending', 'ready']);
      }
      for (const key of [
        'previewMs',
        'commitMs',
        'resultReadyMs',
        'renderedReadyMs',
        'settledMs',
        'rollbackCommitMs',
        'rollbackResultReadyMs',
        'rollbackRenderedReadyMs',
        'rollbackSettledMs',
        'auditReadMs',
      ]) {
        expect(Number.isFinite(sample[key])).toBe(true);
        expect(sample[key]).toBeGreaterThanOrEqual(0);
      }
      if (repeat > 0) samples.push({ mode, repeat, ...sample });
      await unmountNativeHost(page);
    }
  }
  await openProductionPerformanceHost(page);
  await page.evaluate(() => window.nativeHost.enableActionAudit());
  expect(
    await page.evaluate(
      async () => (await window.nativeHost.accessSceneAudit()).length,
    ),
  ).toBe(16);
  expect(errors).toEqual([]);
  const report = {
    schemaVersion: 1,
    scenario: {
      rows: 100000,
      columns: 7,
      postedRows: 80000,
      initialGroups: 4,
      targetGroups: 8,
      metrics: ['quantity', 'amount'],
    },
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
      'Both modes use actual runtime, fixed-payload authorization and transaction-complete local IndexedDB audit. Sync uses registered scene configs; worker is a benchmark-only variant, not scene authorization. Commit includes Vue flush and audit, not a computation receipt. Result readiness requires chart group count and Worker ready event; rendered readiness separately waits for all ordinary group rows plus total in DOM, then settled waits two RAF callbacks, not proof of paint. Full sums, totals, ordered posted-only drilldown and source/restoration checks outside timing. Fresh browser storage, two events added per run, reload checked. No trustworthy audit, financial precision, CPU/FPS or customer acceptance. Sequential modes, small sample, no timing threshold. Apply-window LongTasks only.',
    samples,
  };
  const name = 'pivot-actions-100k.json';
  const path = testInfo.outputPath(name);
  await writeFile(path, JSON.stringify(report, null, 2));
  await testInfo.attach(name, { path, contentType: 'application/json' });
  console.log(JSON.stringify(report));
});
