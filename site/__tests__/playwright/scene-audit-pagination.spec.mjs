import { test, expect } from '@playwright/test';

test('local audit pages are bounded and preserve current preview and storage', async ({
  page,
}) => {
  await page.goto('/');
  await page.evaluate(async () => {
    const database = await new Promise((resolve, reject) => {
      const request = indexedDB.open('clarity-manufacturing-demo-audit', 1);
      request.onupgradeneeded = () =>
        request.result.createObjectStore('events', { autoIncrement: true });
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    try {
      await new Promise((resolve, reject) => {
        const transaction = database.transaction('events', 'readwrite');
        const store = transaction.objectStore('events');
        for (let index = 0; index < 45; index += 1) {
          store.add({
            planId: `seed-${index}`,
            intent: `seed-${index}`,
            operation: 'apply',
            source: 'template',
            context: { resourceId: 'synthetic-exception-board' },
            before: { filters: {} },
            after: { filters: {} },
          });
        }
        transaction.oncomplete = resolve;
        transaction.onabort = () => reject(transaction.error);
      });
    } finally {
      database.close();
    }
  });
  await page.getByRole('button', { name: '查看示例', exact: true }).click();
  await page
    .getByRole('radio', { name: '制造业场景', exact: true })
    .locator('..')
    .click();
  await page.getByRole('tab', { name: '例外看板', exact: true }).click();
  const history = page.getByRole('region', {
    name: '例外本地配置审计详情',
    exact: true,
  });
  const next = history.getByRole('button', { name: '下一页审计', exact: true });
  const previous = history.getByRole('button', {
    name: '上一页审计',
    exact: true,
  });
  await expect(history.locator('details')).toHaveCount(20);
  await expect(history.locator('summary').first()).toContainText('seed-44');
  await expect(previous).toBeDisabled();
  await page.getByRole('button', { name: '预览欠料', exact: true }).click();
  const diff = page.getByRole('region', { name: '例外配置差异', exact: true });
  const before = await diff.textContent();
  await history.locator('summary').first().click();
  await next.click();
  await expect(history.locator('details')).toHaveCount(20);
  await expect(history.locator('summary').first()).toContainText('seed-24');
  expect(
    await history
      .locator('details')
      .first()
      .evaluate((node) => node.open),
  ).toBe(false);
  await next.click();
  await expect(history.locator('details')).toHaveCount(5);
  await expect(history.locator('summary').first()).toContainText('seed-4');
  await expect(next).toBeDisabled();
  await expect(diff).toHaveText(before);
  await expect(page.locator('td[data-v-col-key="id"]')).toHaveCount(6);
  await expect(
    page.getByLabel('本地审计记录数', { exact: true }),
  ).toContainText('45 条');
  await page.getByRole('button', { name: '应用视图', exact: true }).click();
  await expect(history.getByLabel('审计展示范围')).toContainText('第 1 / 3 页');
  await expect(history.locator('details')).toHaveCount(20);
  await expect(
    page.getByLabel('本地审计记录数', { exact: true }),
  ).toContainText('46 条');
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});
