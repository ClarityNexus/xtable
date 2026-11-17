import { test, expect } from '@playwright/test';

/**
 * 按标签定位条件格式配置字段
 * @param {import('@playwright/test').Page} page - 浏览器页面
 * @param {string} label - 配置字段标签
 * @returns {import('@playwright/test').Locator} 配置字段定位器
 */
const field = (page, label) =>
  page
    .locator('.control-field-block')
    .filter({ has: page.locator('.control-field-label', { hasText: label }) });

/**
 * 通过键盘打开配置下拉框并选择选项
 * @param {import('@playwright/test').Page} page - 浏览器页面
 * @param {string} label - 配置字段标签
 * @param {string} option - 选项文本
 * @returns {Promise<void>} 选项点击完成后结束
 */
async function select(page, label, option) {
  await field(page, label).getByRole('combobox').focus();
  await page.keyboard.press('Enter');
  await page.getByRole('tooltip').getByText(option, { exact: true }).click();
}

/**
 * 通过空格键切换指定配置开关
 * @param {import('@playwright/test').Page} page - 浏览器页面
 * @param {string} name - 开关名称
 * @returns {Promise<void>} 键盘操作完成后结束
 */
async function toggle(page, name) {
  const control = page.getByRole('switch', { name, exact: true });
  await control.scrollIntoViewIfNeeded();
  await control.focus();
  await page.keyboard.press('Space');
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '查看示例', exact: true }).click();
  await page.getByRole('tab', { name: '条件格式', exact: true }).click();
});

test('draft controls leave cells unchanged until apply, stack rules on target column and clear', async ({
  page,
}) => {
  const sales = page.locator('td[data-v-col-key="salesQty"]').first();
  const original = await sales.getAttribute('style');
  const raw = await sales.textContent();
  await toggle(page, '启用数据条');
  await toggle(page, '启用图标集');
  await select(page, '条形颜色', '红色');
  await select(page, '图标类型', '圆形');
  await expect(page.getByRole('status')).toHaveText(
    '设置已修改，请点击应用格式',
  );
  await expect(sales).toHaveAttribute('style', original);
  await expect(sales.locator('.clarity-xtable--data-bar')).toHaveCount(0);
  await page.getByRole('button', { name: '应用格式', exact: true }).click();
  await expect(sales.locator('.clarity-xtable--data-bar-fill')).toHaveCSS(
    'background-color',
    'rgb(245, 108, 108)',
  );
  await expect(sales.locator('[aria-hidden="true"]')).toHaveText(/[●◐○]/);
  await expect(sales).toContainText(raw);
  await select(page, '应用列', '评分');
  await page.getByRole('button', { name: '应用格式', exact: true }).click();
  await expect(sales.locator('.clarity-xtable--data-bar')).toHaveCount(0);
  const rating = page.locator('td[data-v-col-key="rating"]').first();
  await expect(rating.locator('.clarity-xtable--data-bar')).toHaveCount(1);
  await page.getByRole('button', { name: '清除格式', exact: true }).click();
  await expect(page.locator('.clarity-xtable--data-bar')).toHaveCount(0);
  await expect(rating.locator('[aria-hidden="true"]')).toHaveCount(0);
  await expect(rating).not.toHaveAttribute('style', /background-color/);
  for (const name of ['启用色阶', '启用数据条', '启用图标集']) {
    await expect(
      page.getByRole('switch', { name, exact: true }),
    ).toHaveAttribute('aria-checked', 'false');
  }
  await expect(sales).toHaveText(raw);
});

test('all color schemes, presets, bar range and icon choices alter real cells', async ({
  page,
}) => {
  const sales = page.locator('td[data-v-col-key="salesQty"]').first();
  const backgrounds = new Set();
  for (const scheme of [
    '红-黄-绿 (三色)',
    '蓝-白-红 (三色)',
    '白-绿 (双色)',
    '白-红 (双色)',
    '绿-黄-红 (三色)',
  ]) {
    await select(page, '配色方案', scheme);
    await page.getByRole('button', { name: '应用格式', exact: true }).click();
    backgrounds.add(await sales.evaluate((cell) => cell.style.backgroundColor));
  }
  expect(backgrounds.size).toBeGreaterThan(2);
  await page.getByRole('button', { name: '数据条对比', exact: true }).click();
  await expect(sales.locator('.clarity-xtable--data-bar-fill')).toHaveCSS(
    'background-color',
    'rgb(103, 194, 58)',
  );
  const bars = page.locator(
    'td[data-v-col-key="salesQty"] .clarity-xtable--data-bar-fill',
  );
  const widths = await bars.evaluateAll((elements) =>
    elements.map((el) => Number.parseFloat(el.style.width)),
  );
  expect(widths.every((width) => width >= 0 && width <= 100)).toBe(true);
  expect(new Set(widths).size).toBeGreaterThan(1);
  await toggle(page, '启用图标集');
  for (const [name, symbols] of [
    ['箭头', /[↑→↓]/],
    ['旗帜', /[⚑⚐]/],
    ['圆形', /[●◐○]/],
    ['符号', /[−!+]/],
  ]) {
    await select(page, '图标类型', name);
    await page.getByRole('button', { name: '应用格式', exact: true }).click();
    await expect(sales.locator('[aria-hidden="true"]')).toHaveText(symbols);
  }
  await page
    .getByRole('button', { name: '高亮低值 (红-绿)', exact: true })
    .click();
  await expect(page.locator('.clarity-xtable--data-bar')).toHaveCount(0);
  await expect(sales).toHaveAttribute('style', /background-color/);
  await page.getByRole('button', { name: '清除格式', exact: true }).click();
  await expect(sales).not.toHaveAttribute('style', /background-color/);
});
