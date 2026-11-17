import { test, expect } from '@playwright/test';
import { openDemo, table, switchOn } from './memory-helpers.mjs';

test('基础全部控件更新真实数据、分页、加载与行键', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openDemo(page, '基础');
  const rows = table(page).locator('tr[data-v-row-key]');
  const name = () => rows.first().locator('td[data-v-col-key="name"]');
  const click = (label) =>
    page.getByRole('button', { name: label, exact: true }).click();
  await expect(rows).toHaveCount(50);
  await switchOn(page, '分页');
  await click('resetPageNo');
  await expect(rows).toHaveCount(10);
  await click('跳到第2页');
  await expect(name()).toContainText('产品11');
  await click('resetPageNo');
  await expect(name()).toContainText('产品1');
  await switchOn(page, 'pageNo 初始页码');
  await click('resetPageNo');
  await expect(name()).toContainText('产品11');
  const pageNo = page
    .locator('.control-field-block')
    .filter({ hasText: /^pageNo/ })
    .locator('input');
  await pageNo.fill('3');
  await pageNo.press('Tab');
  await click('resetPageNo');
  await expect(name()).toContainText('产品21');
  await switchOn(page, 'fields 分页字段映射');
  await click('跳到第2页');
  await expect(name()).toContainText('产品11');
  await click('resetPageNo');
  await expect(name()).toContainText('产品21');
  await switchOn(page, '加载状态');
  await expect(
    table(page).locator('.md-loading-mask,.el-loading-mask'),
  ).toBeVisible();
  await switchOn(page, '加载状态', false);
  await expect(
    table(page).locator('.md-loading-mask,.el-loading-mask'),
  ).toHaveCount(0);
  await switchOn(page, 'rowKey 函数形式');
  await expect(page.getByText('首行 key：fn-1', { exact: true })).toBeVisible();
  await switchOn(page, '分页', false);
  await click('setDataSource(10行)');
  await expect(rows).toHaveCount(10);
  await expect(
    page.getByText('首行 key：fn-501', { exact: true }),
  ).toBeVisible();
  await switchOn(page, '分页');
  await page
    .locator('.control-field-block')
    .filter({ hasText: /^pageNo/ })
    .locator('input')
    .fill('1');
  await page
    .locator('.control-field-block')
    .filter({ hasText: /^pageNo/ })
    .locator('input')
    .press('Tab');
  await click('resetPageNo');
  await switchOn(page, '单页时分页器', false);
  await expect(
    page.locator('.playground-table-wrapper .clarity-pager'),
  ).toHaveCount(0);
  await switchOn(page, '单页时分页器');
  await expect(
    page.locator('.playground-table-wrapper .clarity-pager'),
  ).toBeVisible();
  await switchOn(page, '分页', false);
  await click('更新行');
  await expect(name()).toContainText('【已更新】【替换】产品1');
  await expect(
    rows.first().locator('td[data-v-col-key="salesQty"]'),
  ).toHaveText('999');
  await click('删除行');
  await expect(rows).toHaveCount(9);
  await click('插入行');
  await expect(rows).toHaveCount(10);
  await expect(rows.last()).toContainText('【新插入行】');
  await click('insertRow(追加1行)');
  await expect(rows).toHaveCount(11);
  await expect(rows.last()).toContainText('【追加】');
  await click('查看 dataSource');
  await expect(page.getByRole('status')).toContainText('data=11 rows');
  await click('清洗虚拟属性');
  await expect(page.getByRole('status')).toContainText('11 rows cleaned');
  await expect(rows).toHaveCount(11);
  await click('resetDataSource');
  await expect(rows).toHaveCount(0);
  await expect(
    page.getByText('首行 key：无数据', { exact: true }),
  ).toBeVisible();
  await click('删除行');
  await expect(page.getByRole('status')).toHaveText('removeRow: no rows');
  await click('更新行');
  await expect(page.getByRole('status')).toHaveText('updateRow: no rows');
  await click('查看 dataSource');
  await expect(page.getByRole('status')).toHaveText(
    'dataSource: data=0 rows, total=0',
  );
  await click('插入行');
  await click('更新行');
  await expect(rows.first()).toContainText('【已更新】【新插入行】');
  expect(errors).toEqual([]);
});

test('自定义分页插槽按钮改变表格行且遵守首末页边界', async ({ page }) => {
  await openDemo(page, '插槽');
  await switchOn(page, 'pagination 插槽 (自定义分页器)');
  const pager = page.locator('.playground-custom-pager');
  const previous = pager.getByRole('button', { name: '上一页', exact: true });
  const next = pager.getByRole('button', { name: '下一页', exact: true });
  const names = table(page).locator(
    'tr[data-v-row-key] td[data-v-col-key="name"]',
  );
  await expect(names).toHaveCount(10);
  await expect(previous).toBeDisabled();
  await next.click();
  await expect(names.first()).toContainText('产品11');
  await expect(pager).toContainText('第 2 页');
  await previous.click();
  await expect(names.first()).toContainText('产品1');
  for (let index = 0; index < 4; index += 1) await next.click();
  await expect(names.first()).toContainText('产品41');
  await expect(next).toBeDisabled();
});
