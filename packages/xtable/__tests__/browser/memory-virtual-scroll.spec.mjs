import { test, expect } from '@playwright/test';
import {
  skipNarrow,
  installMemoryProbes,
  openDemo,
  goHome,
  table,
  switchOn,
  choose,
  readProbe,
  waitProbe,
} from '../../../../playground/__tests__/browser/memory-helpers.mjs';

test.describe('memory virtual scroll', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(skipNarrow(testInfo), 'desktop memory project only');
    test.setTimeout(120_000);
    await installMemoryProbes(page);
  });

  test('virtualized large dataset keeps row DOM bounded across heavy scrolling', async ({
    page,
  }) => {
    await openDemo(page, '虚拟滚动');
    await choose(page, '数据量', '1000 条');
    await switchOn(page, '双向虚拟滚动 (virtualized)');
    await switchOn(page, '纵向虚拟滚动');
    await switchOn(page, '横向虚拟滚动');

    const rows = table(page).locator('tr[data-v-row-key]');
    await expect.poll(() => rows.count()).toBeLessThan(100);
    const before = await readProbe(page);

    const scroller = table(page).locator('.clarity-xtable--body-wrapper');
    await scroller.hover();
    for (let i = 0; i < 12; i += 1) {
      await page.mouse.wheel(0, 2400);
    }
    await expect.poll(() => rows.count()).toBeLessThan(100);

    await page.getByRole('button', { name: '滚到行25', exact: true }).click();
    await expect(table(page).locator('tr[data-v-index="25"]')).toBeVisible();
    await expect.poll(() => rows.count()).toBeLessThan(100);

    const after = await readProbe(page);
    expect(after.rows).toBeLessThan(100);
    expect(after.tableNodes).toBeLessThanOrEqual(before.tableNodes * 2 + 200);
  });

  test('headerVirtualScrollX toggles bound header cells without growing workers', async ({
    page,
  }) => {
    await openDemo(page, '虚拟滚动');
    await choose(page, '数据量', '1000 条');
    await choose(page, '额外列数', '50 列');
    await switchOn(page, '双向虚拟滚动 (virtualized)');
    await switchOn(page, '横向虚拟滚动');
    await switchOn(page, '表头列虚拟化 (headerVirtualScrollX)');

    const headers = table(page).locator('th[data-v-col-key]');
    await expect.poll(() => headers.count()).toBeLessThan(40);
    const virtualizedCount = await headers.count();

    for (let i = 0; i < 6; i += 1) {
      await switchOn(page, '表头列虚拟化 (headerVirtualScrollX)', false);
      await expect
        .poll(() => headers.count())
        .toBeGreaterThan(virtualizedCount);
      await switchOn(page, '表头列虚拟化 (headerVirtualScrollX)', true);
      await expect.poll(() => headers.count()).toBeLessThan(40);
    }

    const probe = await readProbe(page);
    expect(probe.workers).toBeLessThanOrEqual(1);
    expect(probe.tables).toBe(1);
  });

  test('shrinking data size drops visible row and node counts under virtualization', async ({
    page,
  }) => {
    await openDemo(page, '虚拟滚动');
    await choose(page, '数据量', '1000 条');
    await switchOn(page, '双向虚拟滚动 (virtualized)');
    await switchOn(page, '纵向虚拟滚动');

    const rows = table(page).locator('tr[data-v-row-key]');
    await expect.poll(() => rows.count()).toBeLessThan(100);
    const large = await readProbe(page);

    await choose(page, '数据量', '50 条');
    await expect.poll(() => rows.count()).toBeLessThanOrEqual(50);
    const small = await readProbe(page);

    expect(small.rows).toBeLessThanOrEqual(50);
    expect(small.tableNodes).toBeLessThanOrEqual(large.tableNodes);

    await goHome(page);
    await waitProbe(page, (snap) => snap.tables === 0);
  });

  test('infinite scroll load then reset drops loaded rows without interval growth', async ({
    page,
  }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));

    await openDemo(page, '虚拟滚动');
    await switchOn(page, '无限滚动');
    await expect(page.getByText(/已加载 20\//)).toBeVisible();

    const rows = table(page).locator('tr[data-v-row-key]');
    const baseline = await readProbe(page);
    const scroller = table(page).locator('.clarity-xtable--body-wrapper');

    for (let i = 0; i < 8; i += 1) {
      await scroller.hover();
      await page.mouse.wheel(0, 4000);
    }

    await expect
      .poll(async () => {
        const hint = await page.getByText(/已加载 \d+\//).innerText();
        return Number(hint.match(/已加载 (\d+)\//)?.[1] ?? 0);
      })
      .toBeGreaterThan(20);

    const loaded = await readProbe(page);
    expect(loaded.rows).toBeLessThan(100);
    expect(loaded.intervals).toBeLessThanOrEqual(baseline.intervals + 4);

    await page.getByRole('button', { name: '重置数据', exact: true }).click();
    await expect(page.getByText(/已加载 20\//)).toBeVisible();
    await expect.poll(() => rows.count()).toBeLessThan(100);

    const reset = await readProbe(page);
    expect(reset.tableNodes).toBeLessThanOrEqual(loaded.tableNodes + 50);
    expect(reset.intervals).toBeLessThanOrEqual(baseline.intervals + 4);

    await goHome(page);
    await waitProbe(page, (snap) => snap.tables === 0 && snap.workers === 0);
    expect(errors).toEqual([]);
  });
});
