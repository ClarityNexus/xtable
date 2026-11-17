import { test, expect } from '@playwright/test';
import {
  skipNarrow,
  installMemoryProbes,
  openDemo,
  selectDemo,
  goHome,
  table,
  switchOn,
  choose,
  readProbe,
  waitProbe,
} from '../../../../playground/__tests__/browser/memory-helpers.mjs';

/**
 * 在虚拟滚动示例把共享数据量调到可触发 Worker 的规模
 * @param {import('@playwright/test').Page} page - 浏览器页面
 * @param {string} [sizeLabel='5000 条'] - 数据量选项文案
 * @returns {Promise<void>} 数据量切换完成后结束
 */
async function primeLargeDataset(page, sizeLabel = '5000 条') {
  await openDemo(page, '虚拟滚动');
  await choose(page, '数据量', sizeLabel);
}

test.describe('memory workers', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(skipNarrow(testInfo), 'desktop memory project only');
    test.setTimeout(120_000);
    await installMemoryProbes(page);
  });

  test('sort offload creates at most one shared Worker and releases it on home', async ({
    page,
  }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));

    await primeLargeDataset(page);
    await selectDemo(page, '排序与筛选');
    await expect(table(page)).toBeVisible();

    await page
      .getByRole('button', { name: '编程排序(salesQty desc)', exact: true })
      .click();
    await expect
      .poll(async () => {
        const values = await table(page)
          .locator('tr[data-v-row-key] td[data-v-col-key="salesQty"]')
          .evaluateAll((nodes) =>
            nodes.slice(0, 20).map((node) => Number(node.textContent)),
          );
        return (
          values.length > 1 &&
          values.every((value, i) => !i || values[i - 1] >= value)
        );
      })
      .toBe(true);

    const busy = await readProbe(page);
    expect(busy.workers).toBeLessThanOrEqual(1);

    await page
      .getByRole('button', { name: '编程筛选(category=数码)', exact: true })
      .click();
    await expect
      .poll(async () => {
        const categories = await table(page)
          .locator('tr[data-v-row-key] td[data-v-col-key="category"]')
          .allTextContents();
        return (
          categories.length > 0 &&
          categories.every((text) => text.includes('数码'))
        );
      })
      .toBe(true);

    const afterFilter = await readProbe(page);
    expect(afterFilter.workers).toBeLessThanOrEqual(1);

    await goHome(page);
    await waitProbe(page, (snap) => snap.tables === 0 && snap.workers === 0, {
      timeout: 10_000,
    });
    expect(errors).toEqual([]);
  });

  test('repeated sort cycles reuse the shared Worker without stacking instances', async ({
    page,
  }) => {
    await primeLargeDataset(page);
    await selectDemo(page, '排序与筛选');

    for (let i = 0; i < 8; i += 1) {
      await page
        .getByRole('button', { name: '编程排序(salesQty desc)', exact: true })
        .click();
      await page.getByRole('button', { name: '清除排序', exact: true }).click();
      const snap = await readProbe(page);
      expect(snap.workers).toBeLessThanOrEqual(1);
    }

    await goHome(page);
    await waitProbe(page, (snap) => snap.workers === 0, { timeout: 10_000 });
  });

  test('function filter blocks Worker path without leaking instances after unmount', async ({
    page,
  }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));

    // 先启用函数式过滤，再抬大数据量，避免挂载时大表空管道抢占 Worker。
    await openDemo(page, '排序与筛选');
    await switchOn(page, '函数式过滤列 (阻断 Worker)');
    await selectDemo(page, '虚拟滚动');
    await choose(page, '数据量', '5000 条');
    await selectDemo(page, '排序与筛选');

    await page
      .getByRole('button', { name: '编程筛选(category=数码)', exact: true })
      .click();
    await expect(
      table(page).locator('tr[data-v-row-key]').first(),
    ).toBeVisible();

    const blocked = await readProbe(page);
    expect(blocked.workers).toBe(0);

    await goHome(page);
    await waitProbe(page, (snap) => snap.tables === 0 && snap.workers === 0);
    expect(errors).toEqual([]);
  });
});
