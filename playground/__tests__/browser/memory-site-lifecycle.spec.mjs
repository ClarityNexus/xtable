import { test, expect } from '@playwright/test';
import {
  skipNarrow,
  installMemoryProbes,
  openDemo,
  openExamples,
  goHome,
  selectDemo,
  table,
  chooseUiIntegration,
  readProbe,
  waitProbe,
} from './memory-helpers.mjs';

test.describe('memory lifecycle', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(skipNarrow(testInfo), 'desktop memory project only');
    test.setTimeout(120_000);
    await installMemoryProbes(page);
  });

  test('home ↔ examples mount cycles leave no tables, workers or runaway listeners', async ({
    page,
  }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));

    await page.goto('/');
    const cold = await readProbe(page);

    for (let i = 0; i < 12; i += 1) {
      await openExamples(page, '基础');
      await expect(table(page)).toBeVisible();
      await goHome(page);
      await waitProbe(page, (snap) => snap.tables === 0 && snap.workers === 0);
    }

    const after = await readProbe(page);
    expect(after.tables).toBe(0);
    expect(after.workers).toBe(0);
    expect(after.intervals).toBeLessThanOrEqual(cold.intervals + 2);
    expect(after.windowListeners).toBeLessThanOrEqual(cold.windowListeners + 8);
    expect(after.documentListeners).toBeLessThanOrEqual(
      cold.documentListeners + 8,
    );
    expect(errors).toEqual([]);
  });

  test('KeepAlive demo tab switches keep a single live table and bounded probes', async ({
    page,
  }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));

    await openDemo(page, '基础');
    await selectDemo(page, '虚拟滚动');
    const baseline = await readProbe(page);
    expect(baseline.tables).toBe(1);

    for (let i = 0; i < 10; i += 1) {
      await selectDemo(page, '基础');
      await selectDemo(page, '虚拟滚动');
    }

    const mid = await readProbe(page);
    expect(mid.tables).toBe(1);
    expect(mid.workers).toBeLessThanOrEqual(1);
    expect(mid.windowListeners).toBeLessThanOrEqual(
      baseline.windowListeners + 40,
    );
    expect(mid.documentListeners).toBeLessThanOrEqual(
      baseline.documentListeners + 40,
    );

    await goHome(page);
    await waitProbe(page, (snap) => snap.tables === 0 && snap.workers === 0);
    expect(errors).toEqual([]);
  });

  test('UI integration switches keep table usable without runaway listeners', async ({
    page,
  }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));

    await openDemo(page, '基础');
    const names = table(page).locator(
      'tr[data-v-row-key] td[data-v-col-key="name"]',
    );
    await expect(names).toHaveCount(50);
    const baseline = await readProbe(page);

    for (let i = 0; i < 6; i += 1) {
      await chooseUiIntegration(page, 'element-plus');
      await expect(names).toHaveCount(50);
      await expect(
        page.locator('.clarity-pager, .playground-table-wrapper'),
      ).toBeVisible();
      await chooseUiIntegration(page, 'antdv-next');
      await expect(names).toHaveCount(50);
    }

    const after = await readProbe(page);
    expect(after.tables).toBe(1);
    expect(after.workers).toBeLessThanOrEqual(1);
    expect(after.windowListeners).toBeLessThanOrEqual(
      baseline.windowListeners + 48,
    );
    expect(after.documentListeners).toBeLessThanOrEqual(
      baseline.documentListeners + 48,
    );

    await goHome(page);
    await waitProbe(page, (snap) => snap.tables === 0 && snap.workers === 0);
    expect(errors).toEqual([]);
  });
});
