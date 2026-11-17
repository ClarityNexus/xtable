import { test, expect } from '@playwright/test';
import { openRange, cell, select, undo, toggle } from './range-helpers.mjs';

test('playground Range controls change cells, clipboard contents and actual statistics', async ({
  page,
}) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const root = await openRange(page);
  await root.getByRole('button', { name: '向下填充', exact: true }).click();
  await expect(root.getByRole('status')).toContainText('请先');
  const original = [
    await cell(root, 0).innerText(),
    await cell(root, 1).innerText(),
  ];
  await select(page, root);
  await expect(cell(root, 1)).toHaveAttribute('aria-selected', 'true');
  await expect(root.locator('.clarity-xtable--range-status')).toBeVisible();
  await root.getByRole('button', { name: '获取统计信息', exact: true }).click();
  const sum = Number(original[0]) + Number(original[1]);
  await expect(root.locator('.stats-display')).toContainText(`求和： ${sum}`);
  await expect(root.locator('.stats-display')).toContainText('计数： 2');
  await toggle(root, '复制时包含表头');
  await root.getByRole('button', { name: '复制选区', exact: true }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe(`销量\n${original.join('\n')}`);
  await root.getByRole('button', { name: '向下填充', exact: true }).click();
  await expect(cell(root, 1)).toHaveText(original[0]);
  await undo(page, root);
  await expect(cell(root, 1)).toHaveText(original[1]);
  await page.evaluate(() => navigator.clipboard.writeText('41\n42'));
  await root.getByRole('button', { name: '粘贴到选区', exact: true }).click();
  await expect(cell(root, 0)).toHaveText('41');
  await expect(cell(root, 1)).toHaveText('42');
  await undo(page, root);
  await expect(cell(root, 0)).toHaveText(original[0]);
  await expect(cell(root, 1)).toHaveText(original[1]);
  const plan = await cell(root, 0, 'planQty').innerText();
  await select(page, root, 0, 0, 1);
  await root.getByRole('button', { name: '向右填充', exact: true }).click();
  await expect(cell(root, 0, 'planQty')).toHaveText(original[0]);
  await undo(page, root);
  await expect(cell(root, 0, 'planQty')).toHaveText(plan);
  await select(page, root);
  await root.getByRole('button', { name: '清空选区数据', exact: true }).click();
  await expect(cell(root, 0)).toHaveText('-');
  await expect(cell(root, 1)).toHaveText('-');
  await undo(page, root);
  await expect(cell(root, 0)).toHaveText(original[0]);
  await toggle(root, '允许填充操作');
  await expect(
    root.getByRole('button', { name: '向下填充', exact: true }),
  ).toBeDisabled();
  await expect(
    root.getByRole('button', { name: '向右填充', exact: true }),
  ).toBeDisabled();
  await expect(root.locator('.clarity-xtable--fill-handle')).toHaveCount(0);
  await toggle(root, '显示选区统计');
  await expect(
    root.getByRole('button', { name: '获取统计信息', exact: true }),
  ).toHaveCount(0);
  await expect(root.locator('.clarity-xtable--range-status')).toHaveCount(0);
  await toggle(root, '启用区域框选');
  await expect(cell(root, 0)).not.toHaveAttribute('aria-selected', 'true');
  expect(errors).toEqual([]);
});
