import { test, expect } from '@playwright/test';

/**
 * 窄屏文档目录收在抽屉里，交互前先打开
 * @param {import('@playwright/test').Page} page 页面
 */
async function openMobileDocsCatalog(page) {
  if ((page.viewportSize()?.width ?? 0) > 700) return;

  const toggle = page.getByRole('button', { name: '文档目录', exact: true });

  if ((await toggle.getAttribute('aria-expanded')) !== 'true') {
    await toggle.click();
  }

  await expect(page.locator('.docs-sidebar')).toBeVisible();
}

test('plugins catalog shows tiers, compare table and links to demos', async ({
  page,
}) => {
  await page.goto('/plugins');
  await expect(
    page.getByRole('heading', { name: '按业务装配专业能力', exact: true }),
  ).toBeVisible();
  await expect(page.locator('.site-top-nav a[aria-current="page"]')).toHaveText(
    '插件',
  );
  await expect(
    page.getByRole('heading', { name: '包装分档', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: '引擎', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: '专业', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: '旗舰', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: '能力对照', exact: true }),
  ).toBeVisible();
  await expect(page.locator('.site-plugins-tier')).toHaveCount(3);
  await expect(page.locator('.site-plugins-compare tbody tr')).toHaveCount(6);
  await expect(
    page.getByRole('link', { name: '接入核心', exact: true }),
  ).toHaveAttribute('href', '/docs/overview');
  await expect(
    page.getByRole('link', { name: '先看专业示例', exact: true }),
  ).toHaveAttribute('href', '/demos/pivot');
  await expect(
    page.getByRole('link', { name: '浏览专业示例', exact: true }),
  ).toHaveAttribute('href', '/demos/pivot');
  await expect(
    page.getByRole('link', { name: '查看制造场景', exact: true }),
  ).toHaveAttribute('href', '/docs/manufacturing');
  await page.getByRole('link', { name: '先看专业示例', exact: true }).click();
  await expect(page).toHaveURL(/\/demos\/pivot$/);
});

test('docs sidebar bridges to plugins catalog and back via context link', async ({
  page,
}) => {
  await page.goto('/docs/overview');
  await openMobileDocsCatalog(page);
  await expect(
    page.getByRole('heading', { name: '专业插件', exact: true }),
  ).toBeVisible();

  const catalog = page
    .getByRole('navigation', { name: '文档目录', exact: true })
    .getByRole('link', { name: '包装分档与目录', exact: true });
  await expect(catalog).toHaveAttribute('href', '/plugins');
  await catalog.click();
  await expect(page).toHaveURL(/\/plugins$/);
  await expect(
    page.getByRole('heading', { name: '按业务装配专业能力', exact: true }),
  ).toBeVisible();

  await page.goto('/docs/pivot');
  await expect(
    page.locator('.docs-context').getByRole('link', { name: '包装分档' }),
  ).toHaveAttribute('href', '/plugins');
  await page
    .locator('.docs-context')
    .getByRole('link', { name: '包装分档' })
    .click();
  await expect(page).toHaveURL(/\/plugins$/);
});

test('first plugins visit keeps the footer below the fold until the hero mounts', async ({
  page,
}) => {
  await page.route('**/site-plugins.vue*', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 600));
    await route.continue();
  });
  await page.goto('/');
  await page.getByRole('link', { name: '插件', exact: true }).first().click();

  await expect(page.locator('.site-plugins-pending')).toBeVisible();
  await expect(page.locator('.site-plugins-hero h1')).toHaveCount(0);

  const footTop = await page
    .locator('.site-foot')
    .evaluate((foot) => Math.round(foot.getBoundingClientRect().top));
  expect(footTop).toBeGreaterThanOrEqual(page.viewportSize().height);

  await expect(
    page.getByRole('heading', { name: '按业务装配专业能力', exact: true }),
  ).toBeVisible();
});
