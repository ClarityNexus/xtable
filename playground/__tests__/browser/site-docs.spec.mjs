import { test, expect } from '@playwright/test';

test('home, documentation and examples share header and content widths', async ({
  page,
}) => {
  const headers = [];
  for (const route of ['', 'docs/overview', 'examples/data']) {
    await page.goto(`/#/${route}`);
    await expect(
      page.getByRole('navigation', { name: '网站导航' }),
    ).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    headers.push(
      await page.locator('.site-header').evaluate((header) =>
        ['.site-header-inner', '.site-brand', '.site-top-nav', '.site-gh'].map(
          (selector) => {
            const element = header.querySelector(selector);
            const { x, y, width, height } = element.getBoundingClientRect();
            const style = getComputedStyle(element);
            return {
              x,
              y,
              width,
              height,
              padding: style.padding,
              gap: style.gap,
            };
          },
        ),
      ),
    );
    const content = page.locator(
      route.startsWith('docs')
        ? '.docs-layout'
        : route.startsWith('examples')
          ? '.site-demo'
          : '.site-hero',
    );
    await expect(content).toBeVisible();
    const geometry = await content.evaluate((element) => {
      const { x, width } = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      return { x, width, padding: style.paddingLeft };
    });
    const header = headers.at(-1)[0];
    expect(geometry.x + geometry.width / 2).toBe(header.x + header.width / 2);
    expect(geometry.width).toBeLessThanOrEqual(header.width);
    if (header.width === 1080) expect(geometry.width).toBe(header.width);
    expect(geometry.padding).toBe(
      await page
        .locator('.site-header-inner')
        .evaluate((element) => getComputedStyle(element).paddingLeft),
    );
  }
  expect(headers[0]).toEqual(headers[1]);
  expect(headers[0]).toEqual(headers[2]);
});

test('skip navigation preserves routes and example changes survive refresh', async ({
  page,
}) => {
  await page.goto('/#/docs/overview');
  await expect(page.locator('.docs-article h1')).toBeVisible();
  await page.locator('.site-skip').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#main')).toBeFocused();
  await expect(page).toHaveURL(/#\/docs\/overview$/);
  await page.goto('/#/examples/data');
  await page.getByRole('tab', { name: '列配置', exact: true }).click();
  await expect(page).toHaveURL(/#\/examples\/columns$/);
  await page.reload();
  await expect(
    page.getByRole('tab', { name: '列配置', exact: true }),
  ).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('radio', { name: '制造业场景', exact: true }).check();
  await expect(page).toHaveURL(/#\/examples\/exception-board$/);
  await page.getByRole('radio', { name: '功能示例', exact: true }).check();
  await expect(page).toHaveURL(/#\/examples\/columns$/);
});

test('invalid identifiers fall back without crashing', async ({ page }) => {
  await page.goto('/#/docs/unknown');
  await expect(page.locator('.docs-article h1')).toHaveText('XTable 文档');
  await page.goto('/#/examples/unknown');
  await expect(
    page.getByRole('tab', { name: '基础', exact: true }),
  ).toHaveAttribute('aria-selected', 'true');
});

test('search focus stays inside the sidebar without a clipped outer ring', async ({
  page,
}) => {
  await page.goto('/#/docs/overview');
  const search = page.getByRole('searchbox', { name: '搜索文档' });
  await search.focus();
  await expect(search).toHaveCSS('outline-style', 'none');
  await expect(search).toHaveCSS('border-color', 'rgb(42, 98, 201)');
  await expect(search).toHaveCSS(
    'box-shadow',
    'rgb(42, 98, 201) 0px 0px 0px 1px inset',
  );
  await search.fill('@clarity/plugin-pivot');
  await expect(search).toHaveValue('@clarity/plugin-pivot');
  await search.fill('');
  await expect(page.locator('.docs-sidebar nav a')).toHaveCount(11);
});

test('all documentation pages render with working local chapter links', async ({
  page,
}, testInfo) => {
  await page.goto('/#/docs/overview');
  const links = await page
    .locator('.docs-sidebar nav a')
    .evaluateAll((items) => items.map((item) => item.getAttribute('href')));
  for (const link of links) {
    await page.goto(`/${link}`);
    await expect(page.locator('.docs-article h1')).toBeVisible();
    const missing = await page.locator('.docs-article').evaluate((article) =>
      [...article.querySelectorAll('a[href]')]
        .filter((item) =>
          item
            .getAttribute('href')
            .startsWith(location.hash.split('#').slice(0, 2).join('#') + '#'),
        )
        .map((item) => decodeURIComponent(item.hash.split('#')[2] || ''))
        .filter(
          (id) =>
            id &&
            ![...article.querySelectorAll('[id]')].some(
              (item) => item.id === id,
            ),
        ),
    );
    expect(missing, link).toEqual([]);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
      link,
    ).toBe(false);
  }
  await page.goto('/#/docs/overview');
  await page.screenshot({ path: testInfo.outputPath('docs-overview.png') });
});

test('docs support deep links, search, chapter navigation and example handoff', async ({
  page,
}) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/#/docs/overview');
  await expect(page.locator('.docs-article h1')).toHaveText('XTable 文档');
  await page.getByRole('searchbox', { name: '搜索文档' }).fill('无匹配文档xyz');
  await expect(page.locator('.docs-empty')).toBeVisible();
  await page.getByRole('searchbox', { name: '搜索文档' }).fill('');
  await page
    .getByRole('navigation', { name: '文档目录', exact: true })
    .getByRole('link', { name: '核心表格与 API', exact: true })
    .click();
  await expect(page.locator('.docs-article h1')).toHaveText('@clarity/xtable');
  await page
    .locator('.docs-article')
    .getByRole('link', { name: '主要配置', exact: true })
    .click();
  await expect(page).toHaveURL(/#主要配置$|#%E4/);
  await expect(
    page.locator('.docs-article h2').filter({ hasText: '主要配置' }),
  ).toBeInViewport();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > innerWidth,
  );
  expect(overflow).toBe(false);
  await page.getByRole('button', { name: '运行示例', exact: true }).click();
  await expect(page.locator('.site-demo-view')).toBeVisible();
  await page.goBack();
  await expect(page.locator('.docs-article h1')).toHaveText('@clarity/xtable');
  await page.reload();
  await expect(page.locator('.docs-article h1')).toHaveText('@clarity/xtable');
  expect(errors).toEqual([]);
});

test('header opens docs and clipboard controls copy the original source', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/');
  await page
    .getByRole('navigation', { name: '网站导航' })
    .getByRole('link', { name: '文档', exact: true })
    .click();
  await expect(page.locator('.docs-article h1')).toHaveText('XTable 文档');
  await page
    .getByRole('button', { name: '复制代码', exact: true })
    .first()
    .click();
  await expect(page.getByRole('status')).toHaveText('代码已复制');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(
    "import { XTable } from '@clarity/xtable'",
  );
  await page.getByRole('button', { name: 'XTable', exact: true }).click();
  await expect(page.locator('.site-stage')).toBeVisible();
});
