import { test, expect } from '@playwright/test';
import { openPivot, selectPreset, selectOption } from './pivot-helpers.mjs';

test('chart single-series metric and column selectors respond to changes', async ({
  page,
}) => {
  await openPivot(page);
  const result = page.getByRole('region', { name: '分析结果' });
  await expect(result.locator('tbody')).not.toBeEmpty();
  const chartToggle = page.getByRole('switch', { name: '显示条形图' });
  await chartToggle.scrollIntoViewIfNeeded();
  await chartToggle.focus();
  await page.keyboard.press('Space');
  await expect(chartToggle).toHaveAttribute('aria-checked', 'true');
  const metricSelect = page.getByLabel('图表指标');
  await expect(metricSelect).toBeVisible();
  const columnSelect = page.getByLabel('图表列分组');
  await expect(columnSelect).toBeVisible();
  const initial = await result.locator('tbody').textContent();
  await expect(page.locator('.pivot-chart-point').first()).toContainText(
    '18,412.00',
  );
  await selectOption(page, '图表列分组', 'Q2');
  await expect(page.locator('.pivot-chart-point').first()).toContainText(
    '22,796.00',
  );
  await selectPreset(page, '多维多指标');
  await selectOption(page, '图表指标', '销量 · 聚合值');
  await expect(page.locator('.pivot-chart-point').first()).toContainText('46');
  await selectOption(page, '图表列分组', 'Q2');
  await expect(page.locator('.pivot-chart-point').first()).toContainText('68');
  const accepted = await result.locator('tbody').textContent();
  await chartToggle.focus();
  await page.keyboard.press('Space');
  await expect(chartToggle).toHaveAttribute('aria-checked', 'false');
  await expect(result.locator('tbody')).toHaveText(accepted);
  expect(accepted).not.toBe(initial);
});

test('numeric and named grouping edit drafts, block invalid input and aggregate real members', async ({
  page,
}) => {
  await openPivot(page);
  await selectPreset(page, '地区命名分组');
  const result = page.getByRole('region', { name: '分析结果' });
  const initial = await result.locator('tbody').textContent();
  await expect(result.locator('tbody')).toContainText('东南区域');
  await page.getByLabel('地区组 1 名称', { exact: true }).fill('沿海地区');
  await selectOption(page, '地区组 1 成员', '华南 · string');
  await expect(result.locator('tbody')).toHaveText(initial);
  await page.getByRole('button', { name: '应用配置', exact: true }).click();
  await expect(result.locator('tbody')).toContainText('沿海地区');
  await expect(result.locator('tbody')).not.toContainText('东南区域');
  await expect(
    result
      .locator('tbody tr')
      .filter({ hasText: '沿海地区' })
      .filter({ hasText: '空调' })
      .locator('td')
      .nth(2),
  ).toHaveText('4,822.00');
  await expect(result.locator('.pivot-total-row td').last()).toHaveText(
    '450,720.00',
  );
  await selectPreset(page, '销售额区间');
  const grouped = await result.locator('tbody').textContent();
  const interval = page.getByLabel('销售额区间步长', { exact: true });
  await interval.fill('0');
  await interval.press('Tab');
  await expect(
    page.getByRole('button', { name: '应用配置', exact: true }),
  ).toBeDisabled();
  await expect(result.locator('tbody')).toHaveText(grouped);
  await interval.fill('5000');
  await interval.press('Tab');
  await page.getByRole('button', { name: '应用配置', exact: true }).click();
  await expect(result.locator('tbody tr:not(.pivot-total-row)')).toHaveCount(5);
  await expect(result.locator('tbody')).toContainText(/\[0,\s+5000\)/);
  await expect(result.locator('tbody')).toContainText(/\[5000,\s+10000\)/);
  await expect(result.locator('.pivot-total-row td').last()).toHaveText(
    '450,720.00',
  );
});
