import { test, expect } from '@playwright/test';
import {
  chooseUiIntegration,
  UI_INTEGRATION_LABELS,
} from './memory-helpers.mjs';

test('UI integrations switch controls, table pagination, filters and loading', async ({
  page,
}) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await page.getByRole('button', { name: '查看示例', exact: true }).click();

  const table = page.locator('.playground-table-wrapper .clarity-xtable');
  const names = table.locator('tr[data-v-row-key] td[data-v-col-key="name"]');

  for (const [id, namespace] of [
    ['element-plus', 'el'],
    ['mdesign3', 'md'],
    ['element-plus', 'el'],
  ]) {
    await chooseUiIntegration(page, id);
    await expect(names).toHaveCount(50);
    const pagination = page.getByRole('switch', { name: '分页', exact: true });
    await pagination.locator('..').click();
    await expect(pagination).toHaveAttribute('aria-checked', 'true');
    await expect(names).toHaveCount(10);
    await page.getByRole('button', { name: '跳到第2页', exact: true }).click();
    await expect(names.first()).toContainText('产品11');
    const pager = page.locator('.playground-table-wrapper .clarity-pager');
    await expect(pager.locator(`.${namespace}-button`).first()).toBeVisible();
    await expect(pager.locator(`.${namespace}-select`)).toBeVisible();
    await pager.getByRole('button', { name: '下一页', exact: true }).click();
    await expect(names.first()).toContainText('产品21');
    await pager.getByRole('button', { name: '上一页', exact: true }).click();
    await expect(names.first()).toContainText('产品11');

    const loading = page.getByRole('switch', { name: '加载状态', exact: true });
    await loading.locator('..').click();
    await expect(table.locator(`.${namespace}-loading-mask`)).toBeVisible();
    await loading.locator('..').click();
    await expect(table.locator(`.${namespace}-loading-mask`)).toHaveCount(0);
    await expect(names.first()).toContainText('产品11');
    await pagination.locator('..').click();
    await expect(pagination).toHaveAttribute('aria-checked', 'false');
    await expect(names).toHaveCount(50);
  }

  await page
    .getByRole('switch', { name: '分页', exact: true })
    .locator('..')
    .click();
  await page.getByRole('button', { name: '跳到第2页', exact: true }).click();
  await chooseUiIntegration(page, 'mdesign3');
  await expect(names.first()).toContainText('产品11');
  await expect(page.locator('.clarity-pager .md-select')).toBeVisible();
  await chooseUiIntegration(page, 'element-plus');
  await expect(names.first()).toContainText('产品11');
  await page
    .getByRole('switch', { name: '分页', exact: true })
    .locator('..')
    .click();

  await page.getByRole('tab', { name: '排序与筛选', exact: true }).click();
  await expect(page.locator('.site-demo-view')).toBeVisible();
  expect(errors).toEqual([]);
  await table
    .locator('th[data-v-col-key="category"] .clarity-xtable--filter-icon')
    .click();
  const filter = page.locator('.clarity-xtable--filter-popover-group:visible');
  await filter
    .getByRole('checkbox', { name: '家具', exact: true })
    .locator('..')
    .click();
  await filter.getByRole('button', { name: '确认', exact: true }).click();
  const categories = table.locator(
    'tr[data-v-row-key] td[data-v-col-key="category"]',
  );
  await expect(categories).toHaveCount(12);
  for (const cell of await categories.all())
    await expect(cell).toContainText('家具');

  await page.reload();
  await page.getByRole('button', { name: '查看示例', exact: true }).click();
  await expect(page.locator('.site-integration')).toContainText(
    UI_INTEGRATION_LABELS['element-plus'],
  );
  await expect
    .poll(() =>
      page
        .locator('.site-header')
        .evaluate((el) => el.scrollWidth <= el.clientWidth),
    )
    .toBe(true);
  expect(errors).toEqual([]);
});

test('both integrations support slot select options and cell editors', async ({
  page,
}) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await page.getByRole('button', { name: '查看示例', exact: true }).click();
  for (const [id, namespace] of [
    ['mdesign3', 'md'],
    ['element-plus', 'el'],
  ]) {
    await chooseUiIntegration(page, id);
    await page.reload();
    await page.getByRole('button', { name: '查看示例', exact: true }).click();
    await page.getByRole('tab', { name: '虚拟滚动', exact: true }).click();
    await page
      .locator('.control-field-block')
      .filter({ hasText: '数据量' })
      .locator(`.${namespace}-select__wrapper`)
      .click();
    await page.getByRole('option', { name: '1000 条', exact: true }).click();
    const rows = page.locator('.playground-table-wrapper tr[data-v-row-key]');
    const virtual = page.getByRole('switch', {
      name: '纵向虚拟滚动',
      exact: true,
    });
    await expect(virtual).toHaveAttribute('aria-checked', 'true');
    await virtual.locator('..').click();
    await expect(rows).toHaveCount(1000);
    await page
      .locator('.control-field-block')
      .filter({ hasText: '数据量' })
      .locator(`.${namespace}-select__wrapper`)
      .click();
    await page.getByRole('option', { name: '50 条', exact: true }).click();
    await expect(rows).toHaveCount(50);
    await page.getByRole('tab', { name: '编辑与拖拽', exact: true }).click();
    const editable = page.getByRole('switch', { name: '可编辑', exact: true });
    await editable.locator('..').click();
    const cell = rows.first().locator('td[data-v-col-key="name"]');
    await cell.dblclick();
    await expect(cell.locator(`.${namespace}-input`)).toBeVisible();
    await cell.locator('input').fill(`${id} edited product`);
    await cell.locator('input').press('Enter');
    await chooseUiIntegration(
      page,
      id === 'mdesign3' ? 'element-plus' : 'mdesign3',
    );
    await expect(
      cell.locator(id === 'mdesign3' ? '.el-input' : '.md-input'),
    ).toBeVisible();
    await expect(cell.locator('input')).toHaveValue(`${id} edited product`);
    await editable.locator('..').click();
    await expect(cell).toHaveText(`${id} edited product`);
  }
  expect(errors).toEqual([]);
});

test('Element Plus controls and teleported selects inherit site CSS variables', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: '查看示例', exact: true }).click();
  await chooseUiIntegration(page, 'element-plus');
  // 合成变量覆盖验证控件继承，不代表已删除的站点主题选择器。
  for (const [background, text] of [
    ['rgb(23, 24, 26)', 'rgb(200, 205, 214)'],
    ['rgb(255, 255, 255)', 'rgb(51, 51, 51)'],
    ['rgb(24, 21, 18)', 'rgb(230, 220, 203)'],
    ['rgb(255, 255, 255)', 'rgb(42, 47, 56)'],
  ]) {
    await page.evaluate(
      (palette) => {
        document.documentElement.style.setProperty(
          '--site-paper',
          palette.background,
        );
        document.documentElement.style.setProperty('--site-body', palette.text);
      },
      { background, text },
    );
    const button = page.getByRole('button', { name: '跳到第2页', exact: true });
    await expect(button).toHaveCSS('background-color', background);
    await expect(button).toHaveCSS('color', text);
    await page.getByRole('tab', { name: '虚拟滚动', exact: true }).click();
    await page
      .locator('.control-field-block')
      .filter({ hasText: '数据量' })
      .locator('.el-select__wrapper')
      .click();
    const popup = page.locator('.el-select__popper:visible');
    await expect(popup).toHaveCSS('background-color', background);
    await expect(
      page.getByRole('option', { name: '1000 条', exact: true }),
    ).toHaveCSS('color', text);
    await page.keyboard.press('Escape');
    await expect(popup).toHaveCount(0);
    await page.getByRole('tab', { name: '基础', exact: true }).click();
  }
});

test('both UI integrations render every demo without runtime errors', async ({
  page,
}) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (
      message.type() === 'warning' &&
      /Failed to resolve|Invalid vnode/.test(message.text())
    )
      errors.push(message.text());
  });
  await page.goto('/');
  await page.getByRole('button', { name: '查看示例', exact: true }).click();
  for (const [id, namespace] of [
    ['mdesign3', 'md'],
    ['element-plus', 'el'],
  ]) {
    await chooseUiIntegration(page, id);
    await page.getByRole('tab', { name: '排序与筛选', exact: true }).click();
    for (const tab of await page.getByRole('tab').all()) {
      await tab.click();
      await expect(tab).toHaveAttribute('aria-selected', 'true');
      await expect(page.locator('.site-demo-view')).toBeVisible();
      await expect(
        page
          .locator(
            `.site-demo-view .${namespace}-button,.site-demo-view .${namespace}-select,.site-demo-view .${namespace}-switch`,
          )
          .first(),
      ).toBeVisible();
    }
    await page.getByRole('tab', { name: '基础', exact: true }).click();
    await expect(
      page.locator(`td[data-v-col-key="status"] .${namespace}-tag`).first(),
    ).toBeVisible();
  }
  expect(errors).toEqual([]);
});
