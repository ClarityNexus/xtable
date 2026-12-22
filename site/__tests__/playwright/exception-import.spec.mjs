import { test, expect } from '@playwright/test';

/**
 * 打开例外导入场景
 * @param {import('@playwright/test').Page} page - 页面
 */
async function openImport(page) {
  await page.goto('/');
  await page.getByRole('button', { name: '查看示例', exact: true }).click();
  await page
    .getByRole('radio', { name: '制造业场景', exact: true })
    .locator('..')
    .click();
  await page.getByRole('tab', { name: '例外导入', exact: true }).click();
}

test('sample import maps columns, rejects bad rows with reasons and filters exceptions', async ({
  page,
}) => {
  await openImport(page);
  await expect(page.getByRole('status')).toContainText('不会上传');
  // 固定基准日，避免超期统计随运行日期变化
  const asOf = page.getByRole('textbox', { name: '基准日', exact: true });
  await asOf.fill('2026-11-08');
  await asOf.press('Enter');
  await expect(asOf).toHaveValue('2026-11-08');
  await page.getByRole('button', { name: '载入示例', exact: true }).click();

  const rows = page.locator('td[data-v-col-key="id"]');
  await expect(rows).toHaveText(['MO-2001', 'MO-2002', 'MO-2003']);
  await expect(page.getByLabel('导入统计', { exact: true })).toContainText(
    '接受 3',
  );
  await expect(page.getByLabel('导入统计', { exact: true })).toContainText(
    '拒绝 4',
  );

  const rejected = page.getByRole('list', {
    name: '被拒绝的行',
    exact: true,
  });
  await expect(rejected).toContainText('第 5 行：不是有效日期');
  await expect(rejected).toContainText('第 6 行：日月顺序无法判断');
  await expect(rejected).toContainText('第 7 行：状态无法识别');
  await expect(rejected).toContainText('第 8 行：单据号重复');

  await page.getByRole('button', { name: /^欠料 2$/ }).click();
  await expect(rows).toHaveText(['MO-2001', 'MO-2003']);
  await page.getByRole('button', { name: /^超期 1$/ }).click();
  await expect(rows).toHaveText(['MO-2001']);
  await page.getByRole('button', { name: '全部', exact: true }).click();
  await expect(rows).toHaveCount(3);
});

test('missing required columns block the import until the user maps them', async ({
  page,
}) => {
  await openImport(page);
  await page
    .getByRole('textbox', { name: '粘贴 Excel 内容', exact: true })
    .fill(
      '单据号\t状态\t需求数量\t库存\t计划数量\t实绩数量\t日期说明\nMO-1\t已下达\t10\t5\t10\t0\t2026-11-06',
    );
  await page.getByRole('button', { name: '解析', exact: true }).click();

  await expect(page.getByRole('alert')).toContainText('交期');
  await expect(page.locator('td[data-v-col-key="id"]')).toHaveCount(0);

  await page.getByLabel('交期对应列', { exact: true }).click();
  await page
    .getByRole('option', { name: '第 7 列：日期说明', exact: true })
    .click();
  await expect(page.locator('td[data-v-col-key="id"]')).toHaveText(['MO-1']);
  await expect(page.getByLabel('导入统计', { exact: true })).toContainText(
    '接受 1',
  );
});

test('xlsx upload reads the workbook and imports rows including serial dates', async ({
  page,
}) => {
  await openImport(page);
  await page
    .getByLabel('选择文件', { exact: true })
    .setInputFiles('site/__tests__/playwright/fixtures/shortage.xlsx');

  await expect(page.locator('td[data-v-col-key="id"]')).toHaveText(['MO-X1']);
  await expect(page.locator('td[data-v-col-key="dueDate"]')).toHaveText([
    '2026-11-06',
  ]);
  await expect(page.getByLabel('导入统计', { exact: true })).toContainText(
    '接受 1',
  );
});
