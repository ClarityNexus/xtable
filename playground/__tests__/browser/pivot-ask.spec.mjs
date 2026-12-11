import { test, expect } from '@playwright/test';

test('registered pivot questions preview, apply, drill and roll back', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: '在线体验', exact: true }).click();
  await page
    .getByRole('radio', { name: '制造业场景', exact: true })
    .locator('..')
    .click();
  await page.getByRole('tab', { name: '受控透视问数', exact: true }).click();
  const cells = (field) => page.locator(`td[data-v-col-key="${field}"]`);
  await expect(cells('warehouse').filter({ hasText: '华东仓' })).toHaveCount(1);
  await expect(
    page.getByRole('button', { name: '查看出库数量构成明细', exact: true }),
  ).toHaveCount(3);
  await expect(
    page.locator('.ask-metric').filter({ hasText: /^50$/ }),
  ).toHaveCount(1);
  await expect(
    page.locator('.ask-metric').filter({ hasText: /^6,200.00$/ }),
  ).toHaveCount(1);
  const count = page.getByLabel('问数本地审计记录数', { exact: true });
  await expect(count).toContainText('0 条');
  const question = page.getByRole('textbox', { name: '分析问题', exact: true });
  await question.fill('SELECT * FROM inventory');
  await page.getByRole('button', { name: '预览问数', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('暂不支持');
  await expect(
    page.getByRole('button', { name: '确认应用问数', exact: true }),
  ).toBeDisabled();
  await page
    .getByRole('button', {
      name: '按物料汇总已过账出库数量和金额',
      exact: true,
    })
    .click();
  await page.getByRole('button', { name: '预览问数', exact: true }).click();
  await expect(page.getByLabel('问数配置差异', { exact: true })).toContainText(
    '行维度',
  );
  const diff = page.getByRole('region', { name: '问数配置差异', exact: true });
  await expect(diff).toContainText('仓库');
  await expect(diff).toContainText('物料');
  await expect(diff).toContainText('状态 等于 已过账');
  await expect(diff).toContainText('出库金额（元）：求和');
  await expect(diff).toContainText('未变更');
  await expect(cells('warehouse').filter({ hasText: '华东仓' })).toHaveCount(1);
  await page
    .getByRole('button', { name: '查看出库数量构成明细', exact: true })
    .first()
    .click();
  const detail = page.getByLabel('问数构成明细', { exact: true });
  await expect(detail).toBeVisible();
  await page.evaluate(() => {
    Object.defineProperty(indexedDB, 'open', {
      configurable: true,
      value: () => {
        throw new Error('audit storage unavailable');
      },
    });
  });
  await page.getByRole('button', { name: '确认应用问数', exact: true }).click();
  await expect(page.getByRole('status')).toContainText(
    'audit storage unavailable',
  );
  await expect(cells('warehouse').filter({ hasText: '华东仓' })).toHaveCount(1);
  await expect(detail).toHaveCount(0);
  await expect(count).toContainText('0 条');
  await expect(
    page.getByRole('button', { name: '还原上次问数', exact: true }),
  ).toBeDisabled();
  await page.evaluate(() => {
    delete indexedDB.open;
  });
  await page.getByRole('button', { name: '确认应用问数', exact: true }).click();
  await expect(cells('material').filter({ hasText: '驱动电机' })).toHaveCount(
    1,
  );
  await page
    .getByRole('button', { name: '查看出库数量构成明细', exact: true })
    .first()
    .click();
  await expect(detail).toContainText('OUT-001');
  await expect(detail).toContainText('OUT-004');
  await expect(detail).not.toContainText('OUT-006');
  await page.getByRole('button', { name: '预览问数', exact: true }).click();
  await expect(
    page.getByRole('button', { name: '还原上次问数', exact: true }),
  ).toBeDisabled();
  await page.getByRole('button', { name: '取消预览', exact: true }).click();
  await expect(diff).toHaveCount(0);
  await expect(detail).toContainText('OUT-001');
  await expect(cells('material').filter({ hasText: '驱动电机' })).toHaveCount(
    1,
  );
  await expect(count).toContainText('1 条');
  await page.evaluate(() => {
    Object.defineProperty(indexedDB, 'open', {
      configurable: true,
      value: () => {
        throw new Error('rollback audit unavailable');
      },
    });
  });
  await page.getByRole('button', { name: '还原上次问数', exact: true }).click();
  await expect(page.getByRole('status')).toContainText(
    'rollback audit unavailable',
  );
  await expect(cells('material').filter({ hasText: '驱动电机' })).toHaveCount(
    1,
  );
  await expect(detail).toHaveCount(0);
  await expect(count).toContainText('1 条');
  await page.evaluate(() => {
    delete indexedDB.open;
  });
  await page.getByRole('button', { name: '还原上次问数', exact: true }).click();
  await expect(cells('warehouse').filter({ hasText: '华东仓' })).toHaveCount(1);
  await expect(detail).toHaveCount(0);
  await page
    .getByRole('button', {
      name: '按仓库和月份汇总已过账出库数量和金额',
      exact: true,
    })
    .click();
  await page.getByRole('button', { name: '预览问数', exact: true }).click();
  await page.getByRole('button', { name: '确认应用问数', exact: true }).click();
  await expect(
    page.getByRole('columnheader').filter({ hasText: '2026-10' }).first(),
  ).toBeVisible();
  await page
    .getByRole('radio', { name: '功能示例', exact: true })
    .locator('..')
    .click();
  await page
    .getByRole('radio', { name: '制造业场景', exact: true })
    .locator('..')
    .click();
  await page.getByRole('button', { name: '还原上次问数', exact: true }).click();
  await expect(
    page.getByRole('columnheader').filter({ hasText: '2026-10' }),
  ).toHaveCount(0);
  await expect(count).toContainText('4 条');
  await page.getByRole('tab', { name: '例外看板', exact: true }).click();
  await page.getByRole('button', { name: '预览欠料', exact: true }).click();
  await page.getByRole('button', { name: '应用视图', exact: true }).click();
  await expect(
    page.getByLabel('本地审计记录数', { exact: true }),
  ).toContainText('1');
  await page.getByRole('tab', { name: '受控透视问数', exact: true }).click();
  await expect(count).toContainText('4 条');
  await page.reload();
  await page.getByRole('button', { name: '在线体验', exact: true }).click();
  await page
    .getByRole('radio', { name: '制造业场景', exact: true })
    .locator('..')
    .click();
  await page.getByRole('tab', { name: '受控透视问数', exact: true }).click();
  await expect(count).toContainText('4 条');
  await expect(cells('warehouse').filter({ hasText: '华东仓' })).toHaveCount(1);
  const history = page.getByRole('region', {
    name: '问数本地配置审计详情',
    exact: true,
  });
  await expect(history.locator('details')).toHaveCount(4);
  const latest = history.locator('details').first();
  expect(await latest.evaluate((element) => element.open)).toBe(false);
  await latest.locator('summary').click();
  await expect(latest).toContainText('回滚');
  await expect(latest).toContainText('synthetic-pivot-ask');
  await expect(latest).toContainText('fixture-outbound-v1');
  await expect(latest.locator('pre').first()).toContainText('month');
  await expect(latest.locator('pre').last()).toContainText('"columns": []');
  await expect(history).not.toContainText('synthetic-exception-board');
  await expect(history).not.toContainText('OUT-001');
  await expect(
    page.getByRole('button', { name: '还原上次问数', exact: true }),
  ).toBeDisabled();
  await expect(detail).toHaveCount(0);
  await expect(
    page.locator('.ask-metric').filter({ hasText: /^50$/ }),
  ).toHaveCount(1);
  await expect(
    page.locator('.ask-metric').filter({ hasText: /^6,200.00$/ }),
  ).toHaveCount(1);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});
