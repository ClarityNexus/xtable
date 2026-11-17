import { test, expect } from '@playwright/test';
import {
  skipNarrow,
  installMemoryProbes,
  openDemo,
  openExamples,
  goHome,
  selectDemo,
  switchOn,
  choose,
  table,
  waitProbe,
  readProbe,
} from './memory-helpers.mjs';

test.describe('playground memory heap', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(skipNarrow(testInfo), 'desktop memory project only');
    test.setTimeout(180_000);
    await installMemoryProbes(page);
  });

  test('mount/unmount cycles release tables, workers and intervals', async ({
    page,
  }) => {
    await page.goto('/');
    const cold = await readProbe(page);

    for (let i = 0; i < 8; i += 1) {
      await openExamples(page, '基础');
      await expect(table(page)).toBeVisible();
      await goHome(page);
      await waitProbe(page, (snap) => snap.tables === 0 && snap.workers === 0);
    }

    const after = await waitProbe(
      page,
      (snap) =>
        snap.tables === 0 &&
        snap.workers === 0 &&
        snap.intervals <= cold.intervals + 2,
    );
    // tables 仅计示例区；首页 .site-home 可保留展示表，与 cold 对齐即可
    expect(after.tables).toBe(0);
    expect(after.workers).toBe(0);
    expect(after.homeTables).toBe(cold.homeTables);
    expect(after.intervals).toBeLessThanOrEqual(cold.intervals + 2);
  });

  test('virtual scroll session does not retain intervals or table nodes after leave', async ({
    page,
  }) => {
    await openDemo(page, '虚拟滚动');
    const baseline = await readProbe(page);

    await choose(page, '数据量', '1000 条');
    await switchOn(page, '双向虚拟滚动 (virtualized)');
    await switchOn(page, '纵向虚拟滚动');
    await switchOn(page, '横向虚拟滚动');

    const scroller = table(page).locator('.clarity-xtable--body-wrapper');
    await scroller.hover();
    for (let i = 0; i < 20; i += 1) {
      await page.mouse.wheel(0, 1800);
    }
    await selectDemo(page, '基础');
    await selectDemo(page, '虚拟滚动');
    await goHome(page);
    const after = await waitProbe(
      page,
      (snap) => snap.tables === 0 && snap.workers === 0,
    );

    expect(after.tables).toBe(0);
    expect(after.workers).toBe(0);
    expect(after.intervals).toBeLessThanOrEqual(baseline.intervals + 4);
    expect(after.tableNodes).toBe(0);
  });
});
