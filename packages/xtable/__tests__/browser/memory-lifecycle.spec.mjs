import { test, expect } from '@playwright/test';
import {
  skipNarrow,
  installMemoryProbes,
  openDemo,
  goHome,
  selectDemo,
  table,
  choose,
  switchOn,
  readProbe,
  waitProbe,
} from '../../../../playground/__tests__/browser/memory-helpers.mjs';

test.describe('memory data lifecycle', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(skipNarrow(testInfo), 'desktop memory project only');
    test.setTimeout(120_000);
    await installMemoryProbes(page);
  });

  test('setDataSource / resetDataSource large↔small drops visible rows', async ({
    page,
  }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));

    await openDemo(page, '虚拟滚动');
    await choose(page, '数据量', '1000 条');
    await switchOn(page, '双向虚拟滚动 (virtualized)', false);
    await switchOn(page, '纵向虚拟滚动', false);
    await selectDemo(page, '基础');

    const rows = table(page).locator('tr[data-v-row-key]');
    await expect.poll(() => rows.count()).toBe(1000);
    const large = await readProbe(page);

    await page
      .getByRole('button', { name: 'setDataSource(10行)', exact: true })
      .click();
    await expect(rows).toHaveCount(10);
    const small = await readProbe(page);
    expect(small.rows).toBe(10);
    expect(small.tableNodes).toBeLessThan(large.tableNodes);

    await page
      .getByRole('button', { name: 'resetDataSource', exact: true })
      .click();
    await expect(rows).toHaveCount(0);
    await page
      .getByRole('button', { name: 'setDataSource(10行)', exact: true })
      .click();
    await expect(rows).toHaveCount(10);
    await page
      .getByRole('button', { name: 'resetDataSource', exact: true })
      .click();
    await expect(rows).toHaveCount(0);

    await goHome(page);
    await waitProbe(page, (snap) => snap.tables === 0 && snap.workers === 0);
    expect(errors).toEqual([]);
  });
});
