import { test, expect } from '@playwright/test';

test('exception view previews, applies to real rows and rolls back', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: '查看示例', exact: true }).click();
  await page
    .getByRole('radio', { name: '制造业场景', exact: true })
    .locator('..')
    .click();
  await page.getByRole('tab', { name: '例外看板', exact: true }).click();
  const rows = page.locator('td[data-v-col-key="id"]');
  await expect(rows).toHaveCount(6);
  for (const [name, ids] of [
    ['欠料', ['MO-1003', 'MO-1001']],
    ['超期', ['MO-1001', 'MO-1005']],
    ['超计划', ['MO-1002']],
  ]) {
    await page
      .getByRole('button', { name: `预览${name}`, exact: true })
      .click();
    const diff = page.getByRole('region', {
      name: '例外配置差异',
      exact: true,
    });
    await expect(diff).toContainText('筛选条件');
    await expect(diff).toContainText('不限（无筛选）');
    await expect(diff).toContainText('降序');
    await expect(diff).toContainText('格式规则');
    await expect(diff).toContainText('未启用');
    expect(
      await diff.locator('details').evaluate((element) => element.open),
    ).toBe(false);
    await expect(rows).toHaveCount(6);
    await page.getByRole('button', { name: '应用视图', exact: true }).click();
    await expect(rows).toHaveText(ids);
    await page.getByRole('button', { name: '还原上次', exact: true }).click();
    await expect(rows).toHaveCount(6);
  }
  await expect(page.getByRole('status')).toContainText('已还原');
  await page.getByRole('button', { name: '预览欠料', exact: true }).click();
  await page.getByRole('button', { name: '取消预览', exact: true }).click();
  await expect(
    page.getByRole('region', { name: '例外配置差异', exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: '应用视图', exact: true }),
  ).toBeDisabled();
  await expect(rows).toHaveCount(6);
  const count = page.getByLabel('本地审计记录数', { exact: true });
  const persisted = await count.textContent();
  await page.reload();
  await page.getByRole('button', { name: '查看示例', exact: true }).click();
  await page
    .getByRole('radio', { name: '制造业场景', exact: true })
    .locator('..')
    .click();
  await page.getByRole('tab', { name: '例外看板', exact: true }).click();
  await expect(count).toHaveText(persisted);
  const history = page.getByRole('region', {
    name: '例外本地配置审计详情',
    exact: true,
  });
  await expect(history.locator('details')).toHaveCount(6);
  const latest = history.locator('details').first();
  expect(await latest.evaluate((element) => element.open)).toBe(false);
  await latest.locator('summary').click();
  await expect(latest).toContainText('回滚');
  await expect(latest).toContainText('synthetic-exception-board');
  await expect(latest.locator('pre').first()).toContainText('overPlanQty');
  await expect(latest.locator('pre').last()).toContainText('"filters": {}');
  await expect(rows).toHaveCount(6);
  await expect(
    page.getByText('synthetic-demo-user', { exact: false }).first(),
  ).toBeVisible();
  await page.getByRole('button', { name: '预览全部', exact: true }).click();
  await expect(
    page.getByRole('region', { name: '例外配置差异' }),
  ).toContainText('配置无变化');
  await page.evaluate(() => {
    Object.defineProperty(indexedDB, 'open', {
      configurable: true,
      value: () => {
        throw new Error('audit storage unavailable');
      },
    });
  });
  await page.getByRole('button', { name: '预览欠料', exact: true }).click();
  await page.getByRole('button', { name: '应用视图', exact: true }).click();
  await expect(page.getByRole('status')).toContainText(
    'audit storage unavailable',
  );
  await expect(rows).toHaveCount(6);
  await expect(count).toHaveText(persisted);
  await page.evaluate(() => {
    delete indexedDB.open;
  });
  await page.getByRole('button', { name: '应用视图', exact: true }).click();
  await expect(rows).toHaveText(['MO-1003', 'MO-1001']);
  await page.getByRole('button', { name: '预览全部', exact: true }).click();
  await expect(
    page.getByRole('button', { name: '还原上次', exact: true }),
  ).toBeDisabled();
  await page.getByRole('button', { name: '取消预览', exact: true }).click();
  await expect(rows).toHaveText(['MO-1003', 'MO-1001']);
  await page.getByRole('button', { name: '还原上次', exact: true }).click();
  await expect(rows).toHaveCount(6);
  await expect(history.locator('details')).toHaveCount(8);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});
