import { test, expect } from '@playwright/test';
import {
  openPivot,
  openRemote,
  selectOption,
  readDownload,
} from './pivot-helpers.mjs';

test('view JSON exports configuration only and import, rename, overwrite and delete preserve accepted rows', async ({
  page,
}) => {
  await openPivot(page);
  const result = page.getByRole('region', { name: '分析结果' });
  const initial = await result.locator('tbody').textContent();
  const name = page.getByLabel('视图名称', { exact: true });
  const json = page.getByLabel('共享视图 JSON', { exact: true });
  await name.fill('Browser view');
  await selectOption(page, '指标 1 聚合方式', '平均值');
  await page.getByRole('button', { name: '保存草稿', exact: true }).click();
  await page.getByRole('button', { name: '生成 JSON', exact: true }).click();
  const document = JSON.parse(await json.inputValue());
  expect(document.version).toBe(1);
  expect(document.pivot.values[0].aggregate).toBe('avg');
  expect(document).not.toHaveProperty('data');
  expect(document.pivot.values[0]).not.toHaveProperty('renderCell');
  await expect(result.locator('tbody')).toHaveText(initial);
  await page.getByRole('button', { name: '撤销修改', exact: true }).click();
  await page.getByRole('button', { name: '导入草稿', exact: true }).click();
  await expect(
    page.getByRole('button', { name: '应用配置', exact: true }),
  ).toBeEnabled();
  await expect(result.locator('tbody')).toHaveText(initial);
  await page.getByRole('button', { name: '应用配置', exact: true }).click();
  await expect(
    result.locator('tbody tr').first().locator('td').nth(1),
  ).toHaveText('2,301.50');
  const accepted = await result.locator('tbody').textContent();
  await name.fill('Renamed view');
  await page.getByRole('button', { name: '重命名', exact: true }).click();
  await page.getByRole('button', { name: '保存草稿', exact: true }).click();
  await page.getByRole('button', { name: '取消', exact: true }).click();
  await json.fill('{"version":999}');
  await page.getByRole('button', { name: '导入草稿', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('载入失败');
  await expect(result.locator('tbody')).toHaveText(accepted);
  await page.getByRole('button', { name: '删除', exact: true }).click();
  await page.getByRole('button', { name: '继续', exact: true }).click();
  await expect(
    page.getByRole('button', { name: '载入草稿', exact: true }),
  ).toBeDisabled();
  await expect(result.locator('tbody')).toHaveText(accepted);
});

test('remote group pagination and independent drilldown pages preserve global totals and full CSV', async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.showSaveFilePicker = undefined;
  });
  const result = await openRemote(page);
  const reportRows = result.locator('.remote-surface').first().locator('tbody');
  const pager = page.getByRole('navigation', { name: '远程分页', exact: true });
  await expect(pager).toContainText('1 / 3');
  await expect(reportRows).toContainText('华东');
  await expect(reportRows).not.toContainText('华南');
  await expect(reportRows).toContainText('450,720.00');
  await reportRows.locator('tr').last().locator('td').last().click();
  const details = page.getByRole('region', { name: '服务端明细', exact: true });
  const detailPager = page.getByRole('navigation', {
    name: '明细分页',
    exact: true,
  });
  await expect(details).toContainText('共 96 条，显示 1–10');
  await detailPager
    .getByRole('button', { name: '下一页', exact: true })
    .click();
  await expect(details).toContainText('显示 11–20');
  await expect(pager).toContainText('1 / 3');
  await selectOption(page, '明细每页', '25 / 页');
  await expect(details).toContainText('显示 1–25');
  await pager.getByRole('button', { name: '下一页', exact: true }).click();
  await expect(pager).toContainText('2 / 3');
  await expect(details).toHaveCount(0);
  await expect(reportRows).toContainText('华南');
  await expect(reportRows).not.toContainText('华东');
  await expect(reportRows).toContainText('450,720.00');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    result.getByRole('button', { name: '导出 CSV', exact: true }).click(),
  ]);
  const csv = await readDownload(download);
  for (const region of ['华东', '华南', '华北']) expect(csv).toContain(region);
  expect(csv).toContain('"450720"');
  await expect(pager).toContainText('2 / 3');
  await selectOption(page, '结果地区', '华北');
  await expect(pager).toContainText('1 / 1');
  await expect(
    pager.getByRole('button', { name: '下一页', exact: true }),
  ).toBeDisabled();
  await expect(reportRows).toContainText('华北');
  await expect(reportRows).not.toContainText('华南');
  await expect(reportRows).toContainText('450,720.00');
});

test('remote HTTP error does not fall back and explicit reconnect restores reference results', async ({
  page,
}) => {
  const result = await openRemote(page);
  await page.route('**/api/pivot', (route) =>
    route.fulfill({
      status: 503,
      contentType: 'application/json',
      body: '{"error":"unavailable"}',
    }),
  );
  await selectOption(page, '传输模式', 'HTTP 服务');
  await page.getByRole('button', { name: '连接并查询', exact: true }).click();
  await expect(result.getByRole('alert')).toContainText('503');
  await expect(result.getByRole('status')).toContainText('无已接受版本');
  await expect(result.locator('tbody')).not.toContainText('450,720.00');
  await expect(
    result.getByRole('button', { name: '导出 CSV', exact: true }),
  ).toBeDisabled();
  await selectOption(page, '传输模式', '本地参考服务');
  await page.getByRole('button', { name: '连接并查询', exact: true }).click();
  await expect(result.getByRole('alert')).toHaveCount(0);
  await expect(result.getByRole('status')).toContainText('demo-v1');
  await expect(result.locator('tbody')).toContainText('450,720.00');
});
