import { test, expect } from '@playwright/test';

test('homepage live preview virtualizes rows and supports selection and sorting', async ({
  page,
}) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const stage = page.locator('.site-stage');
  const rows = stage.locator('tr[data-v-row-key]');
  const sales = rows.locator('td[data-v-col-key="sales"]');
  await expect(rows.first()).toBeVisible();
  await expect(sales.first()).toHaveText('900');
  await expect(stage.locator('.site-live')).toHaveText(/可见 \d+–\d+ \/ 36/);
  expect(await rows.count()).toBeLessThan(36);
  await rows.first().click();
  await expect(rows.first()).toHaveClass(/clarity-xtable--row-current/);
  await rows.first().click();
  await expect(rows.first()).not.toHaveClass(/clarity-xtable--row-current/);
  const scroller = stage.locator('.clarity-xtable--body-wrapper');
  await scroller.evaluate((element) => {
    element.scrollTop = 500;
  });
  await expect(stage.locator('.site-live')).not.toContainText('可见 1–');
  const sorter = stage.locator(
    'th[data-v-col-key="sales"] .clarity-xtable--sort-icon',
  );
  await sorter.click();
  await scroller.evaluate((element) => {
    element.scrollTop = 0;
  });
  await expect(sales.first()).toHaveText('12');
  await sorter.click();
  await expect(sorter).toHaveClass(/sort-icon-ascending/);
  await expect(sales.first()).toHaveText('12');
  await sorter.click();
  await expect(sorter).toHaveClass(/sort-icon-descending/);
  await expect(sales.first()).toHaveText('900');
  expect(errors).toEqual([]);
});

test('homepage copy controls work and feature cards open demos', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.getByRole('button', { name: '复制安装命令', exact: true }).click();
  await expect(
    page.getByRole('button', { name: '已复制安装命令', exact: true }),
  ).toBeVisible();
  await page
    .locator('#install')
    .getByRole('button', { name: '安装', exact: true })
    .click();
  const screen = page.locator('.site-start-screen');
  await screen.getByRole('button', { name: '复制', exact: true }).click();
  await expect(
    screen.getByRole('button', { name: '已复制', exact: true }),
  ).toBeVisible();
  for (const name of ['虚拟滚动', '数据导出']) {
    await page.getByRole('button', { name, exact: true }).click();
    await expect(page.locator('.site-demo-view')).toBeVisible();
    await expect(page.getByRole('tab', { name, exact: true })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await page.getByRole('button', { name: 'XTable', exact: true }).click();
    await expect(page.locator('.site-stage')).toBeVisible();
  }
});

test('homepage remains within the viewport at supported widths', async ({
  page,
}, testInfo) => {
  await page.goto('/');
  for (const [width, height] of [
    [1440, 900],
    [1024, 768],
    [820, 1180],
    [768, 1024],
    [390, 844],
    [375, 812],
  ]) {
    await page.setViewportSize({ width, height });
    await expect(page.locator('.site-stage')).toBeVisible();
    expect(
      await page.evaluate(() =>
        [
          ...document.querySelectorAll(
            '.site-header-inner,.site-wrap,.site-stage',
          ),
        ].every((element) => {
          const rect = element.getBoundingClientRect();
          return (
            rect.left >= 0 &&
            rect.right <= innerWidth + 1 &&
            element.scrollWidth <= element.clientWidth + 1
          );
        }),
      ),
    ).toBe(true);
    await page.screenshot({ path: testInfo.outputPath(`home-${width}.png`) });
    if (width === 1440 || width === 390) {
      for (const id of ['site-features-title', 'start']) {
        await page
          .locator(`#${id}`)
          .evaluate((element) => element.scrollIntoView());
        await page.screenshot({
          path: testInfo.outputPath(`${id}-${width}.png`),
        });
      }
      await page.locator('.site-main').evaluate((element) => {
        element.scrollTop = 0;
      });
    }
  }
});
