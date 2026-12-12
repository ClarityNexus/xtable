import { writeFile } from 'node:fs/promises';
import { test, expect } from '@playwright/test';
import {
  openNativeHost,
  unmountNativeHost,
} from '../../../../devkit/helpers/browser/native-host.mjs';
import { openProductionPerformanceHost } from '../../../../devkit/helpers/browser/production-performance-host.mjs';
import {
  mapProductionFrames,
  summarizeProfile,
} from '../../../../devkit/helpers/browser/mount-profile.mjs';

const enabled = process.env.CLARITY_MOUNT_PROFILE === '1';
const production = process.env.CLARITY_PERFORMANCE_ENTRY === 'production';

if (
  enabled &&
  production &&
  process.env.CLARITY_PERFORMANCE_SELECTION === 'eager'
) {
  throw new Error(
    'Eager selection control is timing-only and has no sourcemaps',
  );
}

for (const scenario of [
  { name: 'tall', rows: 50000, columns: 20 },
  { name: 'wide', rows: 10000, columns: 200 },
]) {
  test(`mount CPU profile: ${scenario.name}`, async ({
    page,
    browser,
  }, testInfo) => {
    test.skip(
      !enabled,
      'Opt-in diagnostic; do not mix profiled timings with baseline',
    );
    if (production) await openProductionPerformanceHost(page);
    else {
      await openNativeHost(page);
      await page.evaluate(async () => {
        await import(`${window.nativeHost.base}xtable/src/index.scss`);
        window.nativeHost.vue = await import('/node_modules/.vite/deps/vue.js');
      });
    }
    const session = await page.context().newCDPSession(page);
    await session.send('Profiler.enable');
    await session.send('Profiler.setSamplingInterval', { interval: 100 });
    try {
      for (let repeat = 0; repeat < 4; repeat += 1) {
        await page.evaluate((scenario) => {
          window.mountProfileProps = {
            rowKey: 'id',
            pager: false,
            height: 480,
            buffer: 100,
            columnBuffer: 2,
            virtualScrollY: true,
            virtualScrollX: true,
            data: Array.from({ length: scenario.rows }, (_, index) => ({
              id: String(index),
              value: `row:${index}`,
            })),
            columns: Array.from({ length: scenario.columns }, (_, index) => ({
              key: `c${index}`,
              label: `c${index}`,
              prop: 'value',
              width: 120,
              resizable: false,
            })),
          };
        }, scenario);
        if (repeat > 0) await session.send('Profiler.start');
        await page.evaluate(async () => {
          window.nativeHost.mount(window.mountProfileProps);
          await window.nativeHost.vue.nextTick();
          await new Promise(requestAnimationFrame);
          await new Promise(requestAnimationFrame);
        });
        if (repeat > 0) {
          const { profile } = await session.send('Profiler.stop');
          const filename = `mount-${scenario.name}-${repeat}.cpuprofile`;
          const path = testInfo.outputPath(filename);
          await writeFile(path, JSON.stringify(profile));
          await testInfo.attach(filename, {
            path,
            contentType: 'application/json',
          });
          const frames = summarizeProfile(profile);
          const summary = {
            scenario,
            repeat,
            browser: browser.version(),
            platform: process.platform,
            arch: process.arch,
            viewport: testInfo.project.use.viewport,
            entry: production ? 'production-bundle' : 'vite-dev-source',
            samplingIntervalUs: 100,
            sampleCount: profile.samples?.length ?? 0,
            caveat:
              'Sampling includes CDP boundaries and RAF idle; inclusive stack times overlap; profiling overhead excludes timing comparisons',
            frames: production ? await mapProductionFrames(frames) : frames,
          };
          const summaryPath = testInfo.outputPath(`${filename}.summary.json`);
          await writeFile(summaryPath, JSON.stringify(summary, null, 2));
          await testInfo.attach(`${filename}.summary.json`, {
            path: summaryPath,
            contentType: 'application/json',
          });
          console.log(
            JSON.stringify({
              scenario: scenario.name,
              repeat,
              entry: summary.entry,
              top: summary.frames.slice(0, 15),
            }),
          );
        }
        await expect(page.locator('td[data-v-col-key]').first()).toHaveText(
          'row:0',
        );
        await unmountNativeHost(page);
        await page.evaluate(() => {
          delete window.mountProfileProps;
        });
      }
    } finally {
      await session.detach();
    }
  });
}
