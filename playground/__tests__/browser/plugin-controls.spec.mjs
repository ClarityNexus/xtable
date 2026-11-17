import { readFile } from 'node:fs/promises';
import { test, expect } from '@playwright/test';

const field = (page, label) =>
  page.locator('.control-field-block').filter({
    has: page.locator('.control-field-label').filter({
      hasText: new RegExp(`^\\s*${label.replace(/[()]/g, '\\$&')}\\s*$`),
    }),
  });

async function select(page, label, option) {
  await field(page, label).getByRole('combobox').focus();
  await page.keyboard.press('Enter');
  await page.getByRole('tooltip').getByText(option, { exact: true }).click();
}

async function toggle(page, name) {
  await page.getByRole('switch', { name, exact: true }).focus();
  await page.keyboard.press('Space');
}

async function open(page, name) {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: '查看示例', exact: true }).click();
  await page.getByRole('tab', { name, exact: true }).click();
}

async function captureApi(page) {
  await page.evaluate(() => {
    let instance = document.querySelector(
      '.playground-table-wrapper .clarity-xtable',
    ).__vueParentComponent;
    while (instance && !instance.exposed?.getFilteredAndSortedData)
      instance = instance.parent;
    if (!instance) throw new Error('Real table API not found');
    window.pluginApi = instance.exposed;
  });
}

test('find example API buttons navigate actual hits and replace current and all cells', async ({
  page,
}) => {
  await open(page, '查找替换');
  await page
    .getByRole('button', { name: '打开查找 (Ctrl/Cmd+F)', exact: true })
    .click();
  const query = page.locator('.clarity-xtable--find-input').first();
  const active = page.locator('.clarity-xtable--body-cell-find-active');
  await query.fill('产品');
  await expect(page.locator('.clarity-xtable--find-count')).toHaveText(
    '1 / 50',
  );
  await page.getByRole('button', { name: '下一个', exact: true }).click();
  await expect(active).toHaveText('产品2');
  await page.getByRole('button', { name: '上一个', exact: true }).click();
  const originalName = await page
    .locator('td[data-v-col-key="name"]')
    .first()
    .textContent();
  await expect(active).toHaveText(originalName);
  await page
    .getByRole('button', { name: '打开替换 (Ctrl/Cmd+H)', exact: true })
    .click();
  const replacement = page.locator('.clarity-xtable--find-input').nth(1);
  await replacement.fill('Audit$1');
  await page.getByRole('button', { name: '替换', exact: true }).click();
  await expect(page.locator('td[data-v-col-key="name"]').first()).toHaveText(
    originalName.replace('产品', 'Audit$1'),
  );
  await page.getByRole('button', { name: '全部替换', exact: true }).click();
  await expect(page.locator('.clarity-xtable--find-count')).toHaveText('0 / 0');
  await expect(page.locator('td[data-v-col-key="name"]').nth(1)).toHaveText(
    'Audit$12',
  );
  await page.getByRole('button', { name: '关闭查找栏', exact: true }).click();
  await expect(query).toHaveCount(0);
});

test('format controls apply every target, scheme, bar color and icon to real cells', async ({
  page,
}) => {
  await open(page, '条件格式');
  const cells = (key) => page.locator(`td[data-v-col-key="${key}"]`);
  const apply = () =>
    page.getByRole('button', { name: '应用格式', exact: true }).click();
  const background = () =>
    cells('salesQty')
      .first()
      .evaluate((el) => el.style.backgroundColor);
  const original = await background();
  await select(page, '配色方案', '蓝-白-红 (三色)');
  expect(await background()).toBe(original);
  await expect(page.getByRole('status')).toContainText('请点击应用格式');
  for (const scheme of [
    '绿-黄-红 (三色)',
    '红-黄-绿 (三色)',
    '蓝-白-红 (三色)',
    '白-绿 (双色)',
    '白-红 (双色)',
  ]) {
    await select(page, '配色方案', scheme);
    await apply();
    expect(await background()).toMatch(/^rgb/);
  }
  await toggle(page, '启用色阶');
  await toggle(page, '启用数据条');
  for (const [color, rgb] of [
    ['蓝色', 'rgb(64, 158, 255)'],
    ['绿色', 'rgb(103, 194, 58)'],
    ['橙色', 'rgb(230, 162, 60)'],
    ['红色', 'rgb(245, 108, 108)'],
  ]) {
    await select(page, '条形颜色', color);
    await apply();
    await expect(
      cells('salesQty').first().locator('.clarity-xtable--data-bar-fill'),
    ).toHaveCSS('background-color', rgb);
  }
  await toggle(page, '启用图标集');
  for (const type of ['箭头', '旗帜', '圆形', '符号']) {
    await select(page, '图标类型', type);
    await apply();
    expect(
      await cells('salesQty')
        .first()
        .locator('[aria-hidden="true"]')
        .textContent(),
    ).not.toBe('');
  }
  for (const [label, key] of [
    ['评分', 'rating'],
    ['市场份额', 'marketShare'],
    ['库存', 'inventoryTotal'],
    ['销量', 'salesQty'],
  ]) {
    await select(page, '应用列', label);
    await apply();
    await expect(
      cells(key).first().locator('.clarity-xtable--data-bar'),
    ).toHaveCount(1);
    for (const other of [
      'rating',
      'marketShare',
      'inventoryTotal',
      'salesQty',
    ].filter((value) => value !== key))
      await expect(
        cells(other).locator('.clarity-xtable--data-bar'),
      ).toHaveCount(0);
  }
  await page
    .getByRole('button', { name: '高亮低值 (红-绿)', exact: true })
    .click();
  await expect(page.locator('.clarity-xtable--data-bar')).toHaveCount(0);
  expect(await background()).toMatch(/^rgb/);
  await page.getByRole('button', { name: '数据条对比', exact: true }).click();
  await expect(
    cells('salesQty').first().locator('.clarity-xtable--data-bar-fill'),
  ).toHaveCSS('background-color', 'rgb(103, 194, 58)');
  await page.getByRole('button', { name: '清除格式', exact: true }).click();
  await expect(page.locator('.clarity-xtable--data-bar')).toHaveCount(0);
  expect(await background()).toBe('');
  for (const name of ['启用色阶', '启用数据条', '启用图标集'])
    await expect(
      page.getByRole('switch', { name, exact: true }),
    ).toHaveAttribute('aria-checked', 'false');
});

test('range controls operate on actual selection, clipboard, values and statistics', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await open(page, '区域框选');
  await page.getByRole('button', { name: '复制选区', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('请先启用');
  await toggle(page, '启用区域框选');
  await captureApi(page);
  const names = page.locator('td[data-v-col-key="name"]');
  await names.first().scrollIntoViewIfNeeded();
  const start = await names.first().boundingBox();
  const end = await names.nth(1).boundingBox();
  await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
  await page.mouse.down();
  await page.mouse.move(end.x + end.width / 2, end.y + end.height / 2, {
    steps: 8,
  });
  await page.mouse.up();
  expect(
    await page.evaluate(() => window.pluginApi.getSelectionBox()),
  ).toMatchObject({ rowStart: 0, rowEnd: 1 });
  await page.getByRole('button', { name: '复制选区', exact: true }).click();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain('产品1');
  expect(copied).toContain('产品2');
  await toggle(page, '复制时包含表头');
  await page.getByRole('button', { name: '复制选区', exact: true }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(
    '产品名称',
  );
  await page.evaluate(() =>
    navigator.clipboard.writeText('Pasted A\nPasted B'),
  );
  await page.getByRole('button', { name: '粘贴到选区', exact: true }).click();
  await expect(names.first()).toHaveText('Pasted A');
  await expect(names.nth(1)).toHaveText('Pasted B');
  await page.getByRole('button', { name: '向下填充', exact: true }).click();
  await expect(names.nth(1)).toHaveText('Pasted A');
  await page.evaluate(() => {
    const columns = window.pluginApi.getColumns();
    const index = columns.findIndex((column) => column.prop === 'salesQty');
    window.pluginApi.setSelectionBoxes([
      { rowStart: 0, rowEnd: 1, columnStart: index, columnEnd: index },
    ]);
  });
  await page.getByRole('button', { name: '获取统计信息', exact: true }).click();
  const stats = await page.evaluate(() => window.pluginApi.getSelectionStats());
  await expect(page.locator('.stats-display')).toContainText(String(stats.sum));
  await toggle(page, '显示选区统计');
  await expect(page.locator('.stats-display')).toHaveCount(0);
  await toggle(page, '显示选区统计');
  await toggle(page, '允许填充操作');
  await expect(
    page.getByRole('button', { name: '向下填充', exact: true }),
  ).toBeDisabled();
  await expect(page.locator('.clarity-xtable--fill-handle')).toHaveCount(0);
  await toggle(page, '允许填充操作');
  await page.evaluate(() => {
    const columns = window.pluginApi.getColumns();
    const index = columns.findIndex((column) => column.prop === 'name');
    window.pluginApi.setSelectionBoxes([
      { rowStart: 0, rowEnd: 1, columnStart: index, columnEnd: index + 1 },
    ]);
  });
  await page.getByRole('button', { name: '向右填充', exact: true }).click();
  await expect(page.locator('td[data-v-col-key="model"]').first()).toHaveText(
    'Pasted A',
  );
  await page.getByRole('button', { name: '清空选区数据', exact: true }).click();
  expect(
    await page.evaluate(() =>
      window.pluginApi
        .getFilteredAndSortedData()
        .slice(0, 2)
        .map(({ name, model }) => [name, model]),
    ),
  ).toEqual([
    ['', ''],
    ['', ''],
  ]);
  await expect(page.locator('.stats-display')).toHaveCount(0);
  await toggle(page, '启用区域框选');
  expect(
    await page.evaluate(() => window.pluginApi.getSelectionBox()),
  ).toBeNull();
});

test('export and import Worker modes preserve workbook values and sheet names', async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.showSaveFilePicker = undefined;
  });
  await open(page, '数据导出');
  const panel = (name) =>
    page
      .locator('.control-panel-group')
      .filter({ has: page.getByRole('heading', { name, exact: true }) });
  await panel('Excel 导出').locator('input').nth(1).fill('WorkerAudit');
  for (const mode of ['auto（默认阈值）', 'true（强制）', 'false（同步）']) {
    await open(page, '数据导出');
    await panel('Excel 导出').locator('input').nth(1).fill('WorkerAudit');
    await page.keyboard.press('Escape');
    await panel('Excel 导出').getByRole('combobox').scrollIntoViewIfNeeded();
    await panel('Excel 导出').getByRole('combobox').focus();
    await page.keyboard.press('Enter');
    await page
      .locator('[role="tooltip"]:visible')
      .getByText(mode, { exact: true })
      .click();
    const downloading = page.waitForEvent('download');
    await page.getByRole('button', { name: '下载 Excel', exact: true }).click();
    const bytes = await readFile(await (await downloading).path());
    expect(bytes.toString()).toContain('name="WorkerAudit"');
    expect(bytes.toString()).toContain('M-1000');
    for (const importMode of [
      'auto（≥1 MiB）',
      'true（强制）',
      'false（同步）',
    ]) {
      await page.keyboard.press('Escape');
      await panel('Excel 导入').getByRole('combobox').scrollIntoViewIfNeeded();
      await panel('Excel 导入').getByRole('combobox').focus();
      await page.keyboard.press('Enter');
      await page
        .locator('[role="tooltip"]:visible')
        .getByText(importMode, { exact: true })
        .click();
      await page.locator('input[type="file"]').setInputFiles({
        name: 'worker.xlsx',
        mimeType:
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        buffer: bytes,
      });
      await expect(page.getByRole('status')).toContainText('导入 50 行');
      await expect(
        page.locator('td[data-v-col-key="model"]').first(),
      ).toHaveText('M-1000');
      await expect(page.locator('input[type="file"]')).toHaveValue('');
    }
  }
});
