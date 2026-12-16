import { test, expect } from '@playwright/test';

test('BOM lazy hierarchy, failure retry and permission-filtered cascade', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: '在线体验', exact: true }).click();
  await page
    .getByRole('radio', { name: '制造业场景', exact: true })
    .locator('..')
    .click();
  await page.getByRole('tab', { name: 'BOM 主数据', exact: true }).click();
  const rows = page.locator('tr[data-v-row-key]');
  const row = (id) => page.locator(`tr[data-v-row-key="${id}"]`);
  const selected = page.getByLabel('已选节点', { exact: true });
  const toggle = (id) =>
    row(id).locator('.clarity-xtable--expand-icon').click();
  const check = (id) => row(id).locator('input[type="checkbox"]');

  await expect(rows).toHaveCount(3);
  await expect(check('BOM-200')).toBeDisabled();
  await expect(check('BOM-300')).toBeDisabled();
  await row('BOM-100').locator('label').click();
  await expect(selected).toContainText('BOM-100');
  await page
    .getByRole('button', { name: '模拟下次加载失败', exact: true })
    .click();
  await toggle('BOM-100');
  await expect(page.getByRole('status')).toContainText('加载失败');
  await expect(rows).toHaveCount(3);
  await toggle('BOM-100');
  await toggle('BOM-100');
  await expect(rows).toHaveCount(6);
  await expect(row('BOM-110')).toHaveAttribute('aria-level', '2');
  await expect(check('BOM-110')).not.toBeChecked();
  await expect(check('BOM-120')).toBeDisabled();
  await expect(check('BOM-130')).toBeDisabled();
  await row('BOM-100').locator('label').click();
  await row('BOM-100').locator('label').click();
  await expect(check('BOM-110')).toBeChecked();
  await expect(selected).not.toContainText('BOM-120');
  await expect(selected).not.toContainText('BOM-130');
  await toggle('BOM-110');
  await expect(rows).toHaveCount(8);
  await expect(row('BOM-111')).toHaveAttribute('aria-level', '3');
  await expect(check('BOM-111')).not.toBeChecked();
  await expect(check('BOM-112')).toBeDisabled();
  await row('BOM-110').locator('label').click();
  await row('BOM-110').locator('label').click();
  await expect(check('BOM-111')).toBeChecked();
  await page.getByRole('button', { name: '收起全部', exact: true }).click();
  await expect(rows).toHaveCount(3);
  await expect(selected).toContainText('BOM-111');
  await toggle('BOM-100');
  await toggle('BOM-110');
  await expect(rows).toHaveCount(8);
  await expect(check('BOM-111')).toBeChecked();
  await page.getByRole('button', { name: '清空选择', exact: true }).click();
  await expect(selected).toHaveText('[]');
  await page.locator('thead label').click();
  await expect(selected).toContainText('BOM-111');
  await expect(selected).not.toContainText('BOM-112');
  await page
    .getByRole('radio', { name: '功能示例', exact: true })
    .locator('..')
    .click();
  await page
    .getByRole('radio', { name: '制造业场景', exact: true })
    .locator('..')
    .click();
  await expect(check('BOM-111')).toBeChecked();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});
