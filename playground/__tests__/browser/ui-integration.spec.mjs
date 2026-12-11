import { test, expect } from '@playwright/test';
import {
  choose,
  chooseUiIntegration,
  switchOn,
  UI_INTEGRATION_LABELS,
} from './memory-helpers.mjs';

const integrations = [
  ['antdv-next', 'ant'],
  ['element-plus', 'el'],
];

test('UI integrations switch controls, table pagination, filters and loading', async ({
  page,
}) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await page.getByRole('button', { name: '在线体验', exact: true }).click();

  const table = page.locator('.playground-table-wrapper .clarity-xtable');
  const names = table.locator('tr[data-v-row-key] td[data-v-col-key="name"]');

  for (const [id, namespace] of integrations) {
    await chooseUiIntegration(page, id);
    await expect(names).toHaveCount(50);
    await switchOn(page, '分页');
    await expect(names).toHaveCount(10);
    await page.getByRole('button', { name: '跳到第2页', exact: true }).click();
    await expect(names.first()).toContainText('产品11');
    const pager = page.locator('.playground-table-wrapper .clarity-pager');
    await expect(
      pager.locator(id === 'antdv-next' ? '.ant-btn' : '.el-button').first(),
    ).toBeVisible();
    await expect(pager.locator(`.${namespace}-select`)).toBeVisible();
    await pager.getByRole('button', { name: '下一页', exact: true }).click();
    await expect(names.first()).toContainText('产品21');
    await pager.getByRole('button', { name: '上一页', exact: true }).click();
    await expect(names.first()).toContainText('产品11');

    // Both adapters use Element Plus's loading directive.
    const loading = table.locator('.el-loading-mask');
    await switchOn(page, '加载状态');
    await expect(loading).toBeVisible();
    await switchOn(page, '加载状态', false);
    await expect(loading).toHaveCount(0);
    await expect(names.first()).toContainText('产品11');
    await switchOn(page, '分页', false);
    await expect(names).toHaveCount(50);
  }

  await chooseUiIntegration(page, 'antdv-next');
  await page.getByRole('tab', { name: '排序与筛选', exact: true }).click();
  await expectFilteredCategories();
  await page.getByRole('tab', { name: '基础', exact: true }).click();
  await chooseUiIntegration(page, 'element-plus');
  await switchOn(page, '分页');
  await page.getByRole('button', { name: '跳到第2页', exact: true }).click();
  await chooseUiIntegration(page, 'antdv-next');
  await expect(names.first()).toContainText('产品11');
  await expect(page.locator('.clarity-pager .ant-select')).toBeVisible();
  await chooseUiIntegration(page, 'element-plus');
  await expect(names.first()).toContainText('产品11');
  await switchOn(page, '分页', false);

  await page.getByRole('tab', { name: '排序与筛选', exact: true }).click();
  await expect(page.locator('.site-demo-view')).toBeVisible();
  expect(errors).toEqual([]);
  await expectFilteredCategories();

  await page.reload();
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

  async function expectFilteredCategories() {
    await table
      .locator('th[data-v-col-key="category"] .clarity-xtable--filter-icon')
      .click();
    const filter = page.locator(
      '.clarity-xtable--filter-popover-group:visible',
    );
    const actions = filter.locator('.clarity-xtable--filter-popover-actions');
    await expect(actions).toHaveCSS('column-gap', '8px');
    await expect(actions).toHaveCSS('padding-top', '12px');
    await expect(actions).toHaveCSS('border-top-width', '1px');
    await expect(actions.getByRole('button', { name: '重置' })).toHaveCSS(
      'margin-inline-start',
      '0px',
    );
    const furniture = filter.getByRole('checkbox', {
      name: '家具',
      exact: true,
    });
    await expect(furniture).not.toBeChecked();
    await furniture.press('Space');
    await expect(furniture).toBeChecked();
    await filter.getByRole('button', { name: '确认', exact: true }).click();
    const categories = table.locator(
      'tr[data-v-row-key] td[data-v-col-key="category"]',
    );
    await expect(categories).toHaveCount(12);
    for (const cell of await categories.all())
      await expect(cell).toContainText('家具');
    await table
      .locator('th[data-v-col-key="category"] .clarity-xtable--filter-icon')
      .click();
    await filter.getByRole('button', { name: '重置', exact: true }).click();
    await expect(categories).toHaveCount(50);
  }
});

test('the retired stored integration falls back to Antdv Next', async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem('clarity-ui-integration', 'mdesign3'),
  );
  await page.goto('/');
  await page.getByRole('button', { name: '在线体验', exact: true }).click();
  await expect(page.locator('.site-integration')).toContainText(
    UI_INTEGRATION_LABELS['antdv-next'],
  );
  await expect(
    page.getByRole('switch', { name: '分页', exact: true }),
  ).toHaveClass(/\bant-switch\b/);
});

test('both integrations support slot select options and cell editors', async ({
  page,
}) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await page.getByRole('button', { name: '在线体验', exact: true }).click();
  for (const [id, namespace] of [...integrations].reverse()) {
    await chooseUiIntegration(page, id);
    expect(
      await page.evaluate(() => localStorage.getItem('clarity-ui-integration')),
    ).toBe(id);
    await page.reload();
    await expect(page.locator('.site-integration')).toContainText(
      UI_INTEGRATION_LABELS[id],
    );
    await page.getByRole('tab', { name: '虚拟滚动', exact: true }).click();
    await choose(page, '数据量', '1000 条');
    const rows = page.locator('.playground-table-wrapper tr[data-v-row-key]');
    const virtual = page.getByRole('switch', {
      name: '纵向虚拟滚动',
      exact: true,
    });
    await expect(virtual).toHaveAttribute('aria-checked', 'true');
    await switchOn(page, '纵向虚拟滚动', false);
    await expect(rows).toHaveCount(1000);
    await choose(page, '数据量', '50 条');
    await expect(rows).toHaveCount(50);
    await page.getByRole('tab', { name: '编辑与拖拽', exact: true }).click();
    await switchOn(page, '可编辑');
    const cell = rows.first().locator('td[data-v-col-key="name"]');
    await cell.dblclick();
    await expect(cell.locator(`.${namespace}-input`)).toBeVisible();
    await cell.locator('input').fill(`${id} edited product`);
    await cell.locator('input').press('Enter');
    await chooseUiIntegration(
      page,
      id === 'antdv-next' ? 'element-plus' : 'antdv-next',
    );
    await expect(
      cell.locator(id === 'antdv-next' ? '.el-input' : '.ant-input'),
    ).toBeVisible();
    await expect(cell.locator('input')).toHaveValue(`${id} edited product`);
    await switchOn(page, '可编辑', false);
    await expect(cell).toHaveText(`${id} edited product`);
  }
  expect(errors).toEqual([]);
});

test('Element Plus controls and teleported selects inherit site CSS variables', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: '在线体验', exact: true }).click();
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
  await page.getByRole('button', { name: '在线体验', exact: true }).click();
  for (const [id, namespace] of integrations) {
    const button = id === 'antdv-next' ? '.ant-btn' : '.el-button';
    await chooseUiIntegration(page, id);
    await page.getByRole('tab', { name: '排序与筛选', exact: true }).click();
    for (const tab of await page.getByRole('tab').all()) {
      await tab.click();
      await expect(tab).toHaveAttribute('aria-selected', 'true');
      await expect(page.locator('.site-demo-view')).toBeVisible();
      await expect(
        page
          .locator(
            `.site-demo-view :is(${button}, .${namespace}-select, .${namespace}-switch):visible`,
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
