import { test, expect } from '@playwright/test';
import { openPivot, enableSwitch } from './pivot-helpers.mjs';

test('draft does not alter accepted rows and cancel restores controls', async ({
  page,
}) => {
  await openPivot(page);
  const result = page.getByRole('region', { name: '分析结果' });
  const initial = await result.locator('tbody').textContent();
  const rowTotals = page.getByRole('switch', {
    name: '显示右侧行合计',
    exact: true,
  });
  await rowTotals.scrollIntoViewIfNeeded();
  await rowTotals.focus();
  await page.keyboard.press('Space');
  await expect(
    page.getByRole('button', { name: '应用配置', exact: true }),
  ).toBeEnabled();
  await expect(result.locator('tbody')).toHaveText(initial);
  await page.getByRole('button', { name: '撤销修改', exact: true }).click();
  await expect(rowTotals).toHaveAttribute('aria-checked', 'true');
  await expect(
    page.getByRole('button', { name: '应用配置', exact: true }),
  ).toBeDisabled();
  await expect(result.locator('tbody')).toHaveText(initial);
});

test('showAs change enables apply and cancel restores previous mode', async ({
  page,
}) => {
  await openPivot(page);
  const result = page.getByRole('region', { name: '分析结果' });
  const initial = await result.locator('tbody').textContent();
  const showAs = page.getByLabel('指标 1 显示方式', { exact: true });
  await showAs.scrollIntoViewIfNeeded();
  await showAs.focus();
  await page.keyboard.press('Enter');
  await page
    .getByRole('tooltip')
    .getByText('占行合计', { exact: true })
    .click();
  await expect(
    page.getByRole('button', { name: '应用配置', exact: true }),
  ).toBeEnabled();
  await expect(result.locator('tbody')).toHaveText(initial);
  await page.getByRole('button', { name: '撤销修改', exact: true }).click();
  await expect(
    page.getByRole('button', { name: '应用配置', exact: true }),
  ).toBeDisabled();
  await expect(result.locator('tbody')).toHaveText(initial);
});

test('viewport has no page-level horizontal overflow', async ({ page }) => {
  await openPivot(page);
  const widths = await page.evaluate(() => ({
    viewport: window.innerWidth,
    document: document.documentElement.scrollWidth,
  }));
  expect(widths.document).toBeLessThanOrEqual(widths.viewport + 1);
});

test('ranking preset applies via keyboard and shows rank values in tbody', async ({
  page,
}) => {
  await openPivot(page);
  const result = page.getByRole('region', { name: '分析结果' });
  const ranking = page.getByRole('radio', { name: '地区排名', exact: true });
  await ranking.scrollIntoViewIfNeeded();
  await ranking.focus();
  await page.keyboard.press('Space');
  await expect(ranking).toBeChecked();
  await expect(
    page.getByRole('button', { name: '应用配置', exact: true }),
  ).toBeDisabled();
  await expect(
    result.locator('tbody tr').first().locator('td').nth(3),
  ).toHaveText('3');
});

test('running preset applies and shows cumulative values', async ({ page }) => {
  await openPivot(page);
  const result = page.getByRole('region', { name: '分析结果' });
  const running = page.getByRole('radio', { name: '季度累计', exact: true });
  await running.scrollIntoViewIfNeeded();
  await running.focus();
  await page.keyboard.press('Space');
  await expect(running).toBeChecked();
  await expect(
    result.locator('tbody tr').first().locator('td').nth(6),
  ).toHaveText('11,836.00');
});

test('comparison preset shows difference values and baseItem control is accessible', async ({
  page,
}) => {
  await openPivot(page);
  const comparison = page.getByRole('radio', { name: '基准比较', exact: true });
  await comparison.scrollIntoViewIfNeeded();
  await comparison.focus();
  await page.keyboard.press('Space');
  await expect(comparison).toBeChecked();
  const showAs = page.getByLabel('指标 1 显示方式', { exact: true });
  await showAs.scrollIntoViewIfNeeded();
  await expect(showAs).toBeVisible();
  const result = page.getByRole('region', { name: '分析结果' });
  await expect(
    result.locator('tbody tr').first().locator('td').nth(5),
  ).toHaveText('45.46%');
});

test('analysis controls have no horizontal overflow at 375px viewport', async ({
  page,
}) => {
  await openPivot(page);
  const topRegions = page.getByRole('radio', {
    name: '地区 Top 2',
    exact: true,
  });
  await topRegions.scrollIntoViewIfNeeded();
  await topRegions.focus();
  await page.keyboard.press('Space');
  await expect(topRegions).toBeChecked();
  const widths = await page.evaluate(() => ({
    viewport: window.innerWidth,
    document: document.documentElement.scrollWidth,
    config: document.querySelector('.pivot-config')?.scrollWidth ?? 0,
  }));
  expect(widths.document).toBeLessThanOrEqual(widths.viewport + 1);
  expect(widths.config).toBeLessThanOrEqual(widths.viewport + 1);
});

test('large source renders accepted rows and analysis controls remain responsive', async ({
  page,
}) => {
  await openPivot(page);
  const sizeSelect = page.getByLabel('明细规模', { exact: true });
  await sizeSelect.scrollIntoViewIfNeeded();
  await sizeSelect.focus();
  await page.keyboard.press('Enter');
  await page.getByText('10,000 条 · 聚合演示', { exact: true }).click();
  await page.getByRole('button', { name: '应用配置', exact: true }).click();
  const result = page.getByRole('region', { name: '分析结果' });
  await expect(result.locator('tbody tr')).not.toHaveCount(0);
  const ranking = page.getByRole('radio', { name: '地区排名', exact: true });
  await ranking.scrollIntoViewIfNeeded();
  await ranking.focus();
  await page.keyboard.press('Space');
  await expect(ranking).toBeChecked();
  await expect(
    page.getByRole('button', { name: '应用配置', exact: true }),
  ).toBeDisabled();
  await expect(
    result
      .locator('tbody tr')
      .first()
      .getByRole('button', { name: /行排名/ })
      .first(),
  ).toHaveText(/^[1-3]$/);
});

test('chart controls at narrow viewport render without overflow', async ({
  page,
}) => {
  await openPivot(page);
  const result = page.getByRole('region', { name: '分析结果' });
  await expect(result.locator('tbody')).not.toBeEmpty();
  await enableSwitch(page, '显示条形图');
  await enableSwitch(page, '多系列对比');
  for (const name of ['堆叠', '百分比堆叠', '趋势折线', '分组条形']) {
    const control = page.getByRole('button', { name, exact: true });
    await control.scrollIntoViewIfNeeded();
    await control.focus();
    await page.keyboard.press('Enter');
    await expect(control).toHaveAttribute('aria-pressed', 'true');
  }
  const widths = await page.evaluate(() => ({
    viewport: window.innerWidth,
    document: document.documentElement.scrollWidth,
  }));
  expect(widths.document).toBeLessThanOrEqual(widths.viewport + 1);
});
