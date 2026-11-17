import { test, expect } from '@playwright/test';

for (const scene of [
  {
    title: '例外看板',
    preview: '预览欠料',
    apply: '应用视图',
    rollback: '还原上次',
    count: '本地审计记录数',
    diff: '例外配置差异',
    history: '例外本地配置审计详情',
  },
  {
    title: '单据行工作台',
    preview: '预览待审核',
    apply: '应用视图',
    rollback: '还原上次',
    count: '单据本地审计记录数',
    diff: '单据配置差异',
    history: '单据本地配置审计详情',
  },
  {
    title: '受控透视问数',
    preview: '预览问数',
    apply: '确认应用问数',
    rollback: '还原上次问数',
    count: '问数本地审计记录数',
    diff: '问数配置差异',
    history: '问数本地配置审计详情',
  },
]) {
  test(`${scene.title} retries audit reads without reloading or losing actions`, async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByRole('button', { name: '查看示例', exact: true }).click();
    await page
      .getByRole('radio', { name: '制造业场景', exact: true })
      .locator('..')
      .click();
    await page.getByRole('tab', { name: scene.title, exact: true }).click();
    const preview = page.getByRole('button', {
      name: scene.preview,
      exact: true,
    });
    const apply = page.getByRole('button', { name: scene.apply, exact: true });
    const count = page.getByLabel(scene.count, { exact: true });
    const history = page.getByRole('region', {
      name: scene.history,
      exact: true,
    });
    await preview.click();
    await apply.click();
    await expect(count).toContainText('1 条');
    await preview.click();
    await page.evaluate(() => {
      Object.defineProperty(indexedDB, 'open', {
        configurable: true,
        value: () => {
          throw new Error('action audit unavailable');
        },
      });
    });
    await apply.click();
    const actionError = page.getByRole('alert', {
      name: '配置动作失败',
      exact: true,
    });
    await expect(actionError).toContainText('未记录为成功操作');
    expect(
      await actionError.locator('details').evaluate((node) => node.open),
    ).toBe(false);
    await actionError.locator('summary').click();
    await expect(actionError).toContainText('action audit unavailable');
    await page.getByRole('button', { name: '取消预览', exact: true }).click();
    await expect(actionError).toBeVisible();
    await page.evaluate(() => {
      delete indexedDB.open;
    });
    await preview.click();
    await apply.click();
    await expect(actionError).toHaveCount(0);
    await expect(count).toContainText('2 条');

    await page.reload();
    await page.evaluate(() => {
      Object.defineProperty(indexedDB, 'open', {
        configurable: true,
        value: () => {
          throw new Error('audit read unavailable');
        },
      });
    });
    await page.getByRole('button', { name: '查看示例', exact: true }).click();
    await page
      .getByRole('radio', { name: '制造业场景', exact: true })
      .locator('..')
      .click();
    await page.getByRole('tab', { name: scene.title, exact: true }).click();
    await expect(page.getByRole('alert')).toContainText(
      'audit read unavailable',
    );
    await expect(count).toContainText('0 条');
    await page.evaluate(() => {
      delete indexedDB.open;
    });
    await preview.click();
    await apply.click();
    await expect(count).toContainText('1 条');
    await preview.click();
    const diff = page.getByRole('region', { name: scene.diff, exact: true });
    await expect(diff).toBeVisible();
    const beforeRetry = await diff.textContent();
    await page.evaluate(() => {
      Object.defineProperty(indexedDB, 'open', {
        configurable: true,
        value: () => {
          throw new Error('audit retry unavailable');
        },
      });
    });
    const retry = page.getByRole('button', {
      name: '重试读取审计',
      exact: true,
    });
    await retry.click();
    await expect(page.getByRole('alert')).toContainText(
      'audit retry unavailable',
    );
    await expect(count).toContainText('1 条');
    await expect(history.locator('details')).toHaveCount(1);
    await expect(diff).toHaveText(beforeRetry);
    await page.evaluate(() => {
      delete indexedDB.open;
    });
    await retry.click();
    await expect(retry).toHaveCount(0);
    await expect(page.getByRole('alert')).toHaveCount(0);
    await expect(count).toContainText('3 条');
    await expect(history.locator('details')).toHaveCount(3);
    await expect(diff).toHaveText(beforeRetry);
    await expect(apply).toBeEnabled();
    await page.getByRole('button', { name: '取消预览', exact: true }).click();
    await page
      .getByRole('button', { name: scene.rollback, exact: true })
      .click();
    await expect(count).toContainText('4 条');
    await expect(history.locator('details')).toHaveCount(4);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
  });
}
