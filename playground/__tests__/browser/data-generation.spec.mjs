import { test, expect } from '@playwright/test';
import { openDemo, choose, table } from './memory-helpers.mjs';

test('generated data renders after loading and scale changes', async ({
  page,
}) => {
  test.setTimeout(60000);
  await openDemo(page, '虚拟滚动');
  await page.evaluate(() => {
    window.queryWorkerRequests = 0;
    const original = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function postMessage(message, ...args) {
      if (message.sorts && message.controlledEntries)
        window.queryWorkerRequests += 1;
      return original.call(this, message, ...args);
    };
  });
  await choose(page, '数据量', '5000 条');
  await expect(table(page)).toHaveAttribute('aria-rowcount', '5001');
  await expect(table(page).locator('tr[data-v-row-key]').first()).toBeVisible();
  await choose(page, '数据量', '20000 条');
  await expect(table(page)).toHaveAttribute('aria-rowcount', '20001');
  await expect(table(page).locator('tr[data-v-row-key]').first()).toBeVisible();
  await choose(page, '数据量', '50 条');
  await expect(table(page)).toHaveAttribute('aria-rowcount', '51');
  await expect(table(page).locator('tr[data-v-row-key]').first()).toBeVisible();
  expect(await page.evaluate(() => window.queryWorkerRequests)).toBe(0);
});
