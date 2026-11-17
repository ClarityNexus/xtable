import { test, expect } from '@playwright/test';

test('document permissions, full-source submission and reversible view', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: '查看示例', exact: true }).click();
  await page
    .getByRole('radio', { name: '制造业场景', exact: true })
    .locator('..')
    .click();
  await page.getByRole('tab', { name: '单据行工作台', exact: true }).click();
  const rows = page.locator('td[data-v-col-key="id"]');
  const status = page.getByRole('status');
  const submit = page.getByRole('button', {
    name: '生成提交快照',
    exact: true,
  });
  await expect(rows).toHaveCount(4);
  await submit.click();
  await expect(status).toContainText('供应商不能为空');
  await page.getByRole('button', { name: '预览待审核', exact: true }).click();
  const diff = page.getByRole('region', { name: '单据配置差异', exact: true });
  await expect(diff).toContainText('状态');
  await expect(diff).toContainText('当前');
  await expect(diff).toContainText('不限（无筛选）');
  await expect(diff).toContainText('应用后');
  await expect(diff).toContainText('属于：待审核');
  await expect(rows).toHaveCount(4);
  await page.getByRole('button', { name: '应用视图', exact: true }).click();
  await expect(rows).toHaveText(['PO-1002-1']);
  await page.getByRole('button', { name: '预览全部', exact: true }).click();
  await expect(
    page.getByRole('button', { name: '还原上次', exact: true }),
  ).toBeDisabled();
  await page.getByRole('button', { name: '取消预览', exact: true }).click();
  await expect(diff).toHaveCount(0);
  await expect(rows).toHaveText(['PO-1002-1']);
  await expect(page.getByLabel('单据本地审计记录数')).toContainText('1 条');
  await submit.click();
  await expect(status).toContainText('PO-1001-1');
  await page.getByRole('button', { name: '还原上次', exact: true }).click();
  await expect(rows).toHaveCount(4);

  const suppliers = page.getByRole('textbox', {
    name: '编辑供应商',
    exact: true,
  });
  const quantities = page.getByRole('spinbutton', {
    name: '编辑数量',
    exact: true,
  });
  await expect(suppliers.nth(0)).toBeEditable();
  await expect(suppliers.nth(2)).toBeDisabled();
  await expect(suppliers.nth(3)).toBeDisabled();
  await expect(quantities.nth(2)).toBeDisabled();
  await expect(quantities.nth(3)).toBeDisabled();
  await page.getByRole('button', { name: '预览待审核', exact: true }).click();
  await expect(diff).toBeVisible();
  const originalVersion = await page.getByLabel('单据源版本').textContent();
  await suppliers.nth(0).fill('Supplier A');
  await quantities.nth(0).fill('101');
  await expect(diff).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: '应用视图', exact: true }),
  ).toBeDisabled();
  await expect(page.getByLabel('单据源版本')).not.toHaveText(originalVersion);
  await submit.click();
  await expect(status).toContainText('数量不能超过计划数量');
  await expect(quantities.nth(0)).toHaveAttribute('aria-invalid', 'true');
  await quantities.nth(0).fill('100');
  await submit.click();
  await expect(status).toContainText('已生成 4 行本地提交快照');
  await expect(page.locator('.doc-preview')).toContainText('Supplier A');
  await page.getByRole('button', { name: '撤销编辑', exact: true }).click();
  await expect(page.locator('.doc-preview')).toHaveCount(0);
  await expect(quantities.nth(0)).toHaveValue('101');
  await submit.click();
  await expect(status).toContainText('数量不能超过计划数量');
  await page.getByRole('button', { name: '重做编辑', exact: true }).click();
  await expect(quantities.nth(0)).toHaveValue('100');
  await submit.click();
  await expect(status).toContainText('未写入 ERP');
  await page.getByRole('button', { name: '预览全部', exact: true }).click();
  await page.getByRole('button', { name: '应用视图', exact: true }).click();
  await expect(
    page.getByRole('button', { name: '还原上次', exact: true }),
  ).toBeEnabled();
  await suppliers.nth(0).fill('Supplier Updated');
  await quantities.nth(0).focus();
  await expect(page.locator('.doc-preview')).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: '还原上次', exact: true }),
  ).toBeDisabled();
  await expect(status).toContainText('源数据已变化');
  const editedVersion = await page.getByLabel('单据源版本').textContent();
  await page.getByRole('button', { name: '撤销编辑', exact: true }).click();
  await expect(page.getByLabel('单据源版本')).not.toHaveText(editedVersion);
  await expect(
    page.getByRole('button', { name: '还原上次', exact: true }),
  ).toBeDisabled();
  const records = await page.getByLabel('单据本地审计记录数').textContent();
  await page.reload();
  await page.getByRole('button', { name: '查看示例', exact: true }).click();
  await page
    .getByRole('radio', { name: '制造业场景', exact: true })
    .locator('..')
    .click();
  await page.getByRole('tab', { name: '单据行工作台', exact: true }).click();
  await expect(page.getByLabel('单据本地审计记录数')).toHaveText(records);
  await expect(page.getByLabel('单据源版本')).toHaveText(
    '源版本：local-revision-0',
  );
  const history = page.getByRole('region', {
    name: '单据本地配置审计详情',
    exact: true,
  });
  await expect(history.locator('details')).toHaveCount(3);
  const firstApply = history.locator('details').last();
  expect(await firstApply.evaluate((element) => element.open)).toBe(false);
  await firstApply.locator('summary').click();
  await expect(firstApply).toContainText('synthetic-doc-line');
  await expect(firstApply).toContainText('local-revision-0');
  await expect(firstApply.locator('pre').last()).toContainText('待审核');
  await expect(firstApply).not.toContainText('Supplier Updated');
  await expect(rows).toHaveCount(4);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});
