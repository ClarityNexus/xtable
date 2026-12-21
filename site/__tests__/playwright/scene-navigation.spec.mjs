import { test, expect } from '@playwright/test';

test('directory selector precedes examples and supports keyboard switching', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: '查看示例', exact: true }).click();

  const group = page.getByRole('radiogroup', { name: '示例目录', exact: true });
  const features = group.getByRole('radio', { name: '功能示例', exact: true });
  const scenes = group.getByRole('radio', { name: '制造业场景', exact: true });

  await expect(features).toBeChecked();
  await expect(scenes).not.toBeChecked();
  const selectorBox = await group.boundingBox();
  const navBox = await page.locator('.site-demo-nav').boundingBox();
  expect(selectorBox.y + selectorBox.height).toBeLessThanOrEqual(navBox.y);
  expect(selectorBox.x).toBeGreaterThanOrEqual(0);
  expect(selectorBox.x + selectorBox.width).toBeLessThanOrEqual(
    page.viewportSize().width,
  );

  await features.focus();
  await page.keyboard.press('ArrowRight');
  await expect(scenes).toBeFocused();
  await expect(scenes).toBeChecked();
  await expect(page.getByRole('tab', { selected: true })).toHaveText(
    '例外看板',
  );
  await page.keyboard.press('ArrowLeft');
  await expect(features).toBeFocused();
  await expect(page.getByRole('tab', { selected: true })).toHaveText('基础');
  await page.keyboard.press('ArrowRight');
  await expect(scenes).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(features).toBeFocused();
  await scenes.locator('..').click();
  await expect(scenes).toBeChecked();
});

test('directories isolate keyboard navigation and preserve workbench state', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: '查看示例', exact: true }).click();
  await expect(
    page.getByRole('tab', { name: '基础', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('tab', { name: '例外看板', exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole('radio', { name: '制造业场景', exact: true })
    .locator('..')
    .click();
  const nav = page.getByRole('navigation', { name: '制造业场景', exact: true });
  await expect(nav.getByRole('tab')).toHaveCount(5);
  await nav.getByRole('tab', { name: '例外看板', exact: true }).focus();
  await page.keyboard.press('End');
  await expect(
    nav.getByRole('tab', { name: '例外导入', exact: true }),
  ).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(
    nav.getByRole('tab', { name: '受控透视问数', exact: true }),
  ).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(
    nav.getByRole('tab', { name: 'BOM 主数据', exact: true }),
  ).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  const doc = nav.getByRole('tab', { name: '单据行工作台', exact: true });
  await expect(doc).toBeFocused();
  await expect(doc).toHaveAttribute('aria-selected', 'true');
  const supplier = page
    .getByRole('textbox', { name: '编辑供应商', exact: true })
    .nth(0);
  await supplier.fill('Preserved Supplier');
  await page.getByRole('button', { name: '预览待审核', exact: true }).click();
  await page.getByRole('button', { name: '应用视图', exact: true }).click();
  await expect(page.locator('td[data-v-col-key="id"]')).toHaveCount(1);
  await page
    .getByRole('radio', { name: '功能示例', exact: true })
    .locator('..')
    .click();
  await expect(
    page.getByRole('tab', { name: '基础', exact: true }),
  ).toHaveAttribute('aria-selected', 'true');
  await page
    .getByRole('radio', { name: '制造业场景', exact: true })
    .locator('..')
    .click();
  await expect(doc).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('td[data-v-col-key="id"]')).toHaveCount(1);
  await page.getByRole('button', { name: '还原上次', exact: true }).click();
  await expect(supplier).toHaveValue('Preserved Supplier');
  await doc.focus();
  await page.keyboard.press('ArrowRight');
  await expect(
    nav.getByRole('tab', { name: 'BOM 主数据', exact: true }),
  ).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(
    nav.getByRole('tab', { name: '受控透视问数', exact: true }),
  ).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(
    nav.getByRole('tab', { name: '例外导入', exact: true }),
  ).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(
    nav.getByRole('tab', { name: '例外看板', exact: true }),
  ).toBeFocused();
  await expect(page.locator('td[data-v-col-key="id"]')).toHaveCount(6);
  await expect(page.locator('.site-demo-bar')).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});
