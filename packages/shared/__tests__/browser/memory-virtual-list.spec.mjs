import { fileURLToPath } from 'node:url';
import { test, expect } from '@playwright/test';

const fixtureUrl = `/@fs${fileURLToPath(new URL('./virtual-list-memory-fixture.js', import.meta.url))}`;
const longRun = process.env.CLARITY_MEMORY_LONG_RUN === '1';
const batches = longRun ? 30 : 5;

test('virtual list stress releases observers, frames, nodes and heap after all API scenarios', async ({
  page,
}, testInfo) => {
  test.setTimeout(longRun ? 600000 : 180000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/__virtual-list-memory', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><html><head><style>.clarity-xtable--virtual-list-viewport{overflow:auto}.clarity-xtable--virtual-list-spacer{position:relative}.clarity-xtable--virtual-list-content{position:absolute;top:0;left:0;width:100%}</style></head><body></body></html>',
    }),
  );
  await page.goto('/__virtual-list-memory');
  await page.evaluate(async (url) => {
    const { createApp, ref, nextTick, h, KeepAlive, VirtualList } =
      await import(url);
    const NativeObserver = window.ResizeObserver;
    const targets = new Map();
    window.ResizeObserver = class extends NativeObserver {
      constructor(callback) {
        super(callback);
        targets.set(this, new Set());
      }
      observe(el, options) {
        targets.get(this).add(el);
        return super.observe(el, options);
      }
      unobserve(el) {
        targets.get(this)?.delete(el);
        return super.unobserve(el);
      }
      disconnect() {
        targets.delete(this);
        return super.disconnect();
      }
    };
    const request = window.requestAnimationFrame.bind(window);
    const cancel = window.cancelAnimationFrame.bind(window);
    const frames = new Set();
    window.requestAnimationFrame = (callback) => {
      const id = request((time) => {
        frames.delete(id);
        callback(time);
      });
      frames.add(id);
      return id;
    };
    window.cancelAnimationFrame = (id) => {
      frames.delete(id);
      return cancel(id);
    };
    window.__listStress = {
      snapshot: () => ({
        observers: targets.size,
        targets: [...targets.values()].reduce((sum, set) => sum + set.size, 0),
        frames: frames.size,
      }),
      async cycle(count) {
        for (let cycle = 0; cycle < count; cycle += 1) {
          const root = document.createElement('div');
          document.body.append(root);
          const items = ref(
            Array.from({ length: 50000 }, (_, id) => ({
              id,
              label: `row-${cycle}-${id}`,
            })),
          );
          const size = ref(20);
          const buffer = ref(200);
          const visible = ref(true);
          let list;
          const app = createApp({
            render: () =>
              h(KeepAlive, null, {
                default: () =>
                  visible.value
                    ? h(
                        VirtualList,
                        {
                          data: items.value,
                          itemSize: size.value,
                          buffer: buffer.value,
                          height: 160,
                          itemKey: (item) => item.id,
                          ref: (instance) => {
                            list = instance;
                          },
                        },
                        {
                          default: ({ item, index }) =>
                            h('input', {
                              value: item.label,
                              'data-index': index,
                            }),
                        },
                      )
                    : null,
              }),
          });
          app.mount(root);
          await nextTick();
          await nextTick();
          for (const alignment of ['auto', 'start', 'center', 'end', 'smart']) {
            list.scrollToItem(25000, alignment);
            await nextTick();
          }
          for (let index = 0; index < 30; index += 1) {
            list.scrollTo((index * 12347) % 900000);
            await nextTick();
            if (root.querySelectorAll('[data-v-index]').length > 60)
              throw new Error('unbounded virtual DOM');
          }
          list.scrollTo(1000000);
          size.value = 10;
          await nextTick();
          await nextTick();
          if (!root.querySelector('[data-v-index="49999"]'))
            throw new Error('missing tail after height shrink');
          items.value.push({ id: 50000, label: 'appended' });
          await nextTick();
          items.value = items.value.slice(0, 10);
          await nextTick();
          items.value = [];
          await nextTick();
          list.scrollToItem(NaN);
          list.reset();
          items.value = Array.from({ length: 1000 }, (_, id) => ({
            id,
            label: `restored-${id}`,
          }));
          buffer.value = 0;
          await nextTick();
          await nextTick();
          visible.value = false;
          await nextTick();
          visible.value = true;
          await nextTick();
          list.scrollToItem(500, 'center');
          list.reset();
          await nextTick();
          app.unmount();
          root.remove();
        }
        await new Promise((resolve) => setTimeout(resolve, 400));
        return window.__listStress.snapshot();
      },
    };
  }, fixtureUrl);
  const session = await page.context().newCDPSession(page);
  await session.send('Runtime.enable');
  const heap = async () => {
    await session.send('HeapProfiler.collectGarbage');
    return (await session.send('Runtime.getHeapUsage')).usedSize;
  };
  // Warm the mount/unmount paths before using the GC heap as a retention baseline.
  await page.evaluate(() => window.__listStress.cycle(30));
  // Let Vue's development-tools hook detection finish before measuring retention.
  await page.waitForTimeout(4000);
  const baseline = await heap();
  const samples = [];
  for (let batch = 0; batch < batches; batch += 1) {
    const resources = await page.evaluate(() => window.__listStress.cycle(10));
    expect(resources.observers).toBe(0);
    expect(resources.targets).toBe(0);
    expect(resources.frames).toBe(0);
    expect(await page.locator('.clarity-xtable--virtual-list').count()).toBe(0);
    samples.push(await heap());
  }
  await testInfo.attach('gc-heap-samples', {
    body: JSON.stringify({ baseline, samples, batches, cyclesPerBatch: 10 }),
    contentType: 'application/json',
  });
  if (longRun) {
    console.log(
      '[virtual-list GC heap]',
      JSON.stringify({ baseline, samples }),
    );
  }
  expect(samples.at(-1) - baseline).toBeLessThan(4 * 1024 * 1024);
  expect(samples.at(-1) - samples[0]).toBeLessThan(2 * 1024 * 1024);
  expect(errors).toEqual([]);
  await session.detach();
});
