import { test, expect } from '@playwright/test';

for (const [title, resourceId, historyLabel, previewLabel] of [
  ['例外看板', 'synthetic-exception-board', '例外本地配置审计详情', '预览欠料'],
  ['单据行工作台', 'synthetic-doc-line', '单据本地配置审计详情', '预览待审核'],
  ['受控透视问数', 'synthetic-pivot-ask', '问数本地配置审计详情', '预览问数'],
]) {
  test(`${title} tolerates corrupt local audit without rewriting storage`, async ({
    page,
  }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('/');
    await page.evaluate(async (resource) => {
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
          const cyclic = {};
          cyclic.self = cyclic;
          store.add(null);
          store.add({
            context: { resourceId: resource },
            operation: 'unknown',
            intent: '<script>corrupt</script>',
            timestamp: { invalid: true },
            before: cyclic,
            after: { quantity: 1n },
          });
          transaction.oncomplete = resolve;
          transaction.onabort = () => reject(transaction.error);
        });
      } finally {
        database.close();
      }
    }, resourceId);
    await page.getByRole('button', { name: '查看示例', exact: true }).click();
    await page
      .getByRole('radio', { name: '制造业场景', exact: true })
      .locator('..')
      .click();
    await page.getByRole('tab', { name: title, exact: true }).click();
    const history = page.getByRole('region', {
      name: historyLabel,
      exact: true,
    });
    await expect(history.locator('details')).toHaveCount(1);
    await history.locator('summary').click();
    await expect(history).toContainText('未知操作');
    await expect(history).toContainText('<script>corrupt</script>');
    await expect(history).toContainText('配置无法展示');
    await expect(history.locator('script')).toHaveCount(0);
    await expect(page.getByRole('alert')).toHaveCount(0);
    await page.getByRole('button', { name: previewLabel, exact: true }).click();
    await page.getByRole('button', { name: '取消预览', exact: true }).click();
    const stored = await page.evaluate(async () => {
      const database = await new Promise((resolve, reject) => {
        const request = indexedDB.open('clarity-manufacturing-demo-audit', 1);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      try {
        return await new Promise((resolve, reject) => {
          const transaction = database.transaction('events', 'readonly');
          const request = transaction.objectStore('events').getAll();
          transaction.oncomplete = () => {
            const records = request.result;
            resolve({
              count: records.length,
              nullRecord: records[0] === null,
              cyclic: records[1].before.self === records[1].before,
              bigint: records[1].after.quantity === 1n,
            });
          };
          transaction.onabort = () => reject(transaction.error);
        });
      } finally {
        database.close();
      }
    });
    expect(stored).toEqual({
      count: 2,
      nullRecord: true,
      cyclic: true,
      bigint: true,
    });
    expect(errors).toEqual([]);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
  });
}
