import { test, expect } from '@playwright/test';
import {
  skipNarrow,
  installMemoryProbes,
  openDemo,
  selectDemo,
  goHome,
  table,
  switchOn,
  readProbe,
  waitProbe,
} from '../../../../playground/__tests__/browser/memory-helpers.mjs';

test.describe('memory core structures', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(skipNarrow(testInfo), 'desktop memory project only');
    test.setTimeout(180_000);
    await installMemoryProbes(page);
  });

  test('tree and group expand/collapse cycles reclaim visible rows', async ({
    page,
  }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));

    await openDemo(page, '树形');
    await switchOn(page, '树形数据');
    const treeRows = table(page).locator('tr[data-v-row-key]');
    const treeInitial = await treeRows.count();
    const treeBaseline = await readProbe(page);

    for (let i = 0; i < 6; i += 1) {
      await treeRows.first().locator('.clarity-xtable--expand-icon').click();
      await expect.poll(() => treeRows.count()).toBeGreaterThan(treeInitial);
      await page.getByRole('button', { name: '收起全部', exact: true }).click();
      await expect(treeRows).toHaveCount(treeInitial);
    }

    const afterTree = await readProbe(page);
    expect(afterTree.rows).toBe(treeInitial);
    expect(afterTree.tableNodes).toBeLessThanOrEqual(
      treeBaseline.tableNodes * 2 + 200,
    );

    await selectDemo(page, '分组');
    await switchOn(page, '按字段分组');
    const groupRows = table(page).locator('tr[data-v-row-key]');
    const nameCells = table(page).locator(
      'tr[data-v-row-key] td[data-v-col-key="name"]',
    );
    await page.getByRole('button', { name: '收起全部', exact: true }).click();
    await expect(nameCells).toHaveCount(0);
    const groupCollapsed = await readProbe(page);

    for (let i = 0; i < 6; i += 1) {
      await page.getByRole('button', { name: '展开全部', exact: true }).click();
      await expect(nameCells).toHaveCount(50);
      await page.getByRole('button', { name: '收起全部', exact: true }).click();
      await expect(nameCells).toHaveCount(0);
    }

    const afterGroup = await readProbe(page);
    expect(afterGroup.tableNodes).toBeLessThanOrEqual(
      groupCollapsed.tableNodes * 2 + 200,
    );
    expect(afterGroup.workers).toBeLessThanOrEqual(1);
    await expect(nameCells).toHaveCount(0);
    await expect(groupRows.first()).toBeVisible();

    await goHome(page);
    await waitProbe(page, (snap) => snap.tables === 0 && snap.workers === 0);
    expect(errors).toEqual([]);
  });
});
