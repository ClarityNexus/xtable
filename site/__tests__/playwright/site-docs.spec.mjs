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

test('UI library guide lists every adapter once without adding a Mdesign3 demo', async ({
  page,
}) => {
  await page.goto('/docs/overview');
  await page
    .locator('.docs-article')
    .getByRole('link', { name: '接入说明' })
    .click();
  await expect(page).toHaveURL(/\/docs\/shared#(?:组件库接入|%)/);

  const article = page.locator('.docs-article');
  const table = article.locator('table').filter({
    hasText: '@claritynexus/ui-antdv-next',
  });

  await expect(table).toBeVisible();

  for (const name of [
    '@claritynexus/ui-element-plus',
    '@claritynexus/ui-naive-ui',
    '@claritynexus/ui-mdesign3',
  ])
    await expect(table).toContainText(name);

  await expect(article).toContainText(
    "import { uiAdapter } from '@claritynexus/ui-antdv-next'",
  );
  await expect(article).toContainText('app.use(uiAdapter, adapter)');
  await expect(
    article.getByText('本站暂不提供 Mdesign3 在线示例', { exact: false }),
  ).toBeVisible();
  await article.getByRole('link', { name: '查看基础示例' }).click();
  await expect(page).toHaveURL(/\/demos\/data$/);
});

test('documentation code panel keeps dark chrome geometry', async ({
  page,
}) => {
  await page.goto('/docs/table');
  const docs = page.locator('.docs-code').filter({
    has: page.locator('code').filter({ hasText: 'tableRef' }),
  });
  await expect(docs.locator('.site-code-label')).toHaveText('vue');
  await expect(docs).toHaveCSS('background-color', 'rgb(10, 10, 10)');
  await expect(docs.locator('.site-code-copy')).toHaveCSS(
    'position',
    'absolute',
  );
});

test('homepage start panel keeps dark code chrome and step switching', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.locator('#site-guide-title')).toHaveText('开始使用');
  const screen = page.locator('.site-start-screen');
  await expect(screen).toBeAttached();
  await expect(screen).toHaveClass(/site-code-block/);
  await expect(screen).toHaveCSS('background-color', 'rgb(10, 10, 10)');
  await expect(screen.locator('.site-code-label')).toHaveText('pnpm');
  const panel = page.locator('.site-start-panel.is-on');
  await expect(panel).toHaveText(
    'pnpm add @claritynexus/xtable@trial @claritynexus/shared@trial @claritynexus/ui-element-plus@trial vue@^3.5.42 vue-i18n@^11.4.22 element-plus@^2.14.7',
  );
  await page
    .locator('#register')
    .getByRole('button', { name: '注册', exact: true })
    .click();
  await expect(screen.locator('.site-code-label')).toHaveText('main.js');
  await expect(page.locator('.site-start-panel.is-on')).toContainText(
    'app.use(uiAdapter)',
  );
  await expect(
    page.locator('#install').getByRole('button', { name: '安装', exact: true }),
  ).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
});

test('directory selection and hover preserve their markers without shifting text', async ({
  page,
}) => {
  await page.route('https://fonts.googleapis.com/**', (route) =>
    route.fulfill({ contentType: 'text/css', body: '' }),
  );
  await page.goto('/docs/table#功能');
  await openMobileDocsCatalog(page);
  const selectedPage = page.locator('.docs-group a[aria-current="page"]');
  await expect(selectedPage).toHaveCSS(
    'background-color',
    'color(srgb 0.919177 0.936471 0.989059)',
  );
  await expect(selectedPage).toHaveCSS('box-shadow', 'none');
  const links = [];
  if (page.viewportSize().width > 1100) {
    links.push(page.locator('.docs-toc a[aria-current="location"]'));
  }
  for (const link of links) {
    await expect(link).toHaveCSS('box-shadow', 'none');
    await expect(link).toHaveCSS(
      'background-color',
      await link.evaluate((element) =>
        element.closest('.docs-group')
          ? 'color(srgb 0.919177 0.936471 0.989059)'
          : 'rgba(0, 0, 0, 0)',
      ),
    );
    const marker = await link.evaluate((element) => {
      const style = getComputedStyle(element, '::before');
      return { width: style.width, left: style.left, opacity: style.opacity };
    });
    expect(marker).toEqual({ width: '2px', left: '0px', opacity: '1' });
  }
  const hoverLink = page.locator('.docs-group a[href="/docs/shared"]');
  await hoverLink.scrollIntoViewIfNeeded();
  const geometry = (element) => ({
    left: element.offsetLeft,
    top: element.offsetTop,
    width: element.offsetWidth,
    height: element.offsetHeight,
  });
  const before = await hoverLink.evaluate(geometry);
  await hoverLink.hover();
  await expect(hoverLink).toHaveCSS('color', 'rgb(26, 75, 224)');
  await expect(hoverLink).toHaveCSS('background-color', 'rgb(245, 246, 248)');
  await expect(selectedPage).toHaveCSS('font-weight', '600');
  await expect
    .poll(() =>
      hoverLink.evaluate(
        (element) => getComputedStyle(element, '::before').content,
      ),
    )
    .toBe('none');
  expect(await hoverLink.evaluate(geometry)).toEqual(before);
  if (page.viewportSize().width > 1100) {
    const child = page.locator('.docs-toc .is-subheading').first();
    await child.hover();
    await expect(child).toHaveCSS('color', 'rgb(26, 75, 224)');
    await expect(child).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  }
});

test('documentation tables keep readable columns and scroll within the article', async ({
  page,
}, testInfo) => {
  await page.goto('/docs/table');
  const table = page.locator('.docs-table').filter({
    has: page.getByRole('cell', {
      name: 'paginationBehaviorOnFilter',
      exact: true,
    }),
  });
  await expect(table).toHaveCount(1);
  await expect(table.locator('col')).toHaveCount(3);
  await expect(table.locator('td code').first()).toHaveCSS(
    'white-space',
    'nowrap',
  );
  await expect(table.locator('td').first()).toHaveCSS(
    'border-right-width',
    '0px',
  );
  await table.evaluate((element) =>
    element.scrollIntoView({ block: 'center' }),
  );
  const geometry = await table.evaluate((element) => {
    const cells = [...element.querySelectorAll(':scope > table th')].map(
      (cell) => cell.getBoundingClientRect().width,
    );
    return {
      cells,
      scrolls: element.scrollWidth > element.clientWidth,
      overflows: document.documentElement.scrollWidth > innerWidth,
    };
  });
  expect(geometry.cells[2]).toBeGreaterThan(geometry.cells[0]);
  expect(geometry.cells[2]).toBeGreaterThan(geometry.cells[1]);
  expect(geometry.overflows).toBe(false);
  if (page.viewportSize().width <= 700) expect(geometry.scrolls).toBe(true);
  else await expect(page.locator('.docs-toc')).toHaveCSS('width', '160px');
  await expect(table.locator('td code').first()).toHaveCSS(
    'background-color',
    'rgba(0, 0, 0, 0)',
  );
  await expect(table.locator('col').nth(1)).toHaveAttribute(
    'style',
    'width:16%',
  );
  await expect(page.locator('.docs-group a[aria-current="page"]')).toHaveCSS(
    'background-color',
    'color(srgb 0.919177 0.936471 0.989059)',
  );
  await table
    .locator(':scope > table tbody tr')
    .nth(10)
    .evaluate((element) => element.scrollIntoView({ block: 'start' }));
  const floatingHead = table.locator('.docs-table-head');
  await expect(floatingHead).toBeVisible();
  await expect(floatingHead).toHaveCSS('top', '64px');
  if (page.viewportSize().width <= 700) {
    await table.evaluate((element) => {
      element.scrollLeft = 100;
    });
    await expect(floatingHead.locator('table')).toHaveCSS(
      'transform',
      'matrix(1, 0, 0, 1, -100, 0)',
    );
  }
  await page.screenshot({ path: testInfo.outputPath('docs-table.png') });
});

test('documentation keyboard navigation and empty chapters remain usable', async ({
  page,
}) => {
  await page.goto('/docs/overview');
  await page.getByRole('button', { name: '搜索文档与 API' }).click();
  const search = page.getByRole('combobox', { name: '搜索文档与 API' });
  await search.fill('无匹配文档xyz');
  await search.press('Enter');
  await expect(page).toHaveURL(/\/docs\/overview$/);
  await search.press('Escape');
  await expect(page.locator('.site-search-layer')).toHaveCount(0);
  await page.getByRole('button', { name: '搜索文档与 API' }).click();
  await search.fill('核心表格与 API');
  await expect(page.locator('.site-search-results a').first()).toHaveAttribute(
    'href',
    '/docs/table',
  );
  await search.press('Enter');
  await expect(page).toHaveURL(/\/docs\/table$/);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('.docs-context button')).toHaveCSS(
    'transition-duration',
    '0s',
  );
  await page.goto('/docs/manufacturing');
  await expect(page.locator('.docs-article h1')).toBeVisible();
  await expect(page.locator('.docs-toc')).toHaveCount(0);
  await expect(page.locator('.docs-layout')).toHaveClass(/without-toc/);
  await page.goto('/docs/table');
  await expect(page.locator('.docs-code pre').first()).toHaveAttribute(
    'tabindex',
    '0',
  );
  await page.locator('.docs-code pre').first().focus();
  await expect(page.locator('.docs-code pre').first()).toHaveCSS(
    'outline-offset',
    '-2px',
  );
  await page.locator('.site-skip').focus();
  await expect(page.locator('.site-skip')).toBeVisible();
  expect(
    await page.locator('.site-skip').evaluate((element) => {
      const { x, y, width, height } = element.getBoundingClientRect();
      return element.contains(
        document.elementFromPoint(x + width / 2, y + height / 2),
      );
    }),
  ).toBe(true);
});

test('home, documentation and examples share header and content widths', async ({
  page,
}) => {
  // Keep layout comparisons independent of the late-loaded external font sheet.
  await page.route('https://fonts.googleapis.com/**', (route) =>
    route.fulfill({ contentType: 'text/css', body: '' }),
  );
  await page.route(
    'https://api.github.com/repos/ClarityNexus/xtable',
    (route) => route.fulfill({ json: { stargazers_count: 43 } }),
  );
  const headers = [];
  for (const route of ['', 'docs/overview', 'demos/data']) {
    await page.goto(route ? `/${route}` : '/');
    await expect(
      page.getByRole('navigation', { name: '网站导航' }),
    ).toBeVisible();
    if (route) {
      const activeLink = page.locator('.site-top-nav a[aria-current="page"]');
      await expect(activeLink).toHaveCSS(
        'background-color',
        'rgba(0, 0, 0, 0)',
      );
      await activeLink.hover();
      await expect(activeLink).toHaveCSS(
        'background-color',
        'rgba(0, 0, 0, 0)',
      );
    }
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
        : route.startsWith('demos')
          ? '.site-demo'
          : '.site-hero-inner',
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
    if (page.viewportSize().width >= 1280) {
      expect(header.width).toBe(1200);
      expect(geometry.width).toBe(header.width);
    }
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
  await page.goto('/docs/overview');
  await expect(page.locator('.docs-article h1')).toBeVisible();
  await page.locator('.site-skip').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#main')).toBeFocused();
  await expect(page).toHaveURL(/\/docs\/overview$/);
  await page.goto('/demos/data');
  await page.getByRole('tab', { name: '列配置', exact: true }).click();
  await expect(page).toHaveURL(/\/demos\/columns$/);
  await page.reload();
  await expect(
    page.getByRole('tab', { name: '列配置', exact: true }),
  ).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('radio', { name: '制造业场景', exact: true }).check();
  await expect(page).toHaveURL(/\/demos\/exception-board$/);
  await page.getByRole('radio', { name: '功能示例', exact: true }).check();
  await expect(page).toHaveURL(/\/demos\/columns$/);
});

test('invalid identifiers fall back without crashing', async ({ page }) => {
  await page.goto('/docs/unknown');
  await expect(page.locator('.docs-article h1')).toHaveText('快速上手');
  await page.goto('/demos/unknown');
  await expect(
    page.getByRole('tab', { name: '基础', exact: true }),
  ).toHaveAttribute('aria-selected', 'true');
});

test('sidebar filters the document catalog while header search stays global', async ({
  page,
}) => {
  await page.goto('/docs/overview');
  await openMobileDocsCatalog(page);
  const catalogSearch = page.getByRole('searchbox', { name: '搜索文档章节' });
  await expect(catalogSearch).toBeVisible();
  // 指南分区全部章节 + 专业插件组「包装分档」入口
  await expect(page.locator('.docs-sidebar nav a')).toHaveCount(80);
  await page.keyboard.press('/');
  await expect(catalogSearch).toBeFocused();
  await catalogSearch.fill('分页');
  await expect(
    page
      .getByRole('navigation', { name: '文档目录', exact: true })
      .getByRole('link', { name: '分页、排序与筛选', exact: true }),
  ).toBeVisible();
  await expect(
    page
      .getByRole('navigation', { name: '文档目录', exact: true })
      .getByRole('link', { name: '第一张表', exact: true }),
  ).toHaveCount(0);
  await catalogSearch.press('Enter');
  await expect(page).toHaveURL(/\/docs\/guide-pager$/);
  await openMobileDocsCatalog(page);
  await catalogSearch.fill('无匹配章节xyz');
  await expect(page.locator('.docs-sidebar .docs-empty')).toBeVisible();
  await catalogSearch.press('Escape');
  await expect(catalogSearch).toHaveValue('');
  await expect(page.locator('.docs-sidebar nav a')).toHaveCount(80);
  await page.getByRole('button', { name: '搜索文档与 API' }).click();
  const search = page.getByRole('combobox', { name: '搜索文档与 API' });
  await expect(search).toBeFocused();
  await search.fill('@claritynexus/plugin-pivot');
  await expect(search).toHaveValue('@claritynexus/plugin-pivot');
  await search.press('Escape');
  await expect(page.locator('.site-search-layer')).toHaveCount(0);
});

test('all documentation pages render with working local chapter links', async ({
  page,
}, testInfo) => {
  test.setTimeout(120000);
  await page.goto('/docs/overview');
  const collectDocsLinks = () =>
    page.locator('.docs-sidebar nav a').evaluateAll((items) =>
      items
        .map((item) => item.getAttribute('href'))
        // 「包装分档与目录」指向 /plugins 页面，不属于文档章节
        .filter((href) => href?.includes('/docs/')),
    );
  const links = await collectDocsLinks();
  await page.goto('/docs/api');
  links.push(...(await collectDocsLinks()));
  for (const link of links) {
    await page.goto(link);
    await expect(page.locator('.docs-article h1')).toBeVisible();
    const missing = await page.locator('.docs-article').evaluate((article) =>
      [...article.querySelectorAll('a[href]')]
        .filter((item) => {
          const href = item.getAttribute('href') || '';
          try {
            const url = new URL(href, location.href);
            return url.pathname === location.pathname && url.hash.length > 1;
          } catch {
            return false;
          }
        })
        .map((item) => decodeURIComponent(item.hash.replace(/^#/, '') || ''))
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
  await page.goto('/docs/overview');
  await page.screenshot({ path: testInfo.outputPath('docs-overview.png') });
});

test('docs support deep links, search, chapter navigation and example handoff', async ({
  page,
}) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/docs/overview');
  await expect(page.locator('.docs-article h1')).toHaveText('快速上手');
  await page.getByRole('button', { name: '搜索文档与 API' }).click();
  await page
    .getByRole('combobox', { name: '搜索文档与 API' })
    .fill('无匹配文档xyz');
  const viewExample = page.locator('.docs-context').getByRole('button', {
    name: '查看示例',
    exact: true,
  });
  await expect(page.locator('.docs-context button')).toHaveCount(0);
  await expect(page.locator('.site-search-results .docs-empty')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.site-search-layer')).toHaveCount(0);
  await openMobileDocsCatalog(page);
  await page
    .getByRole('navigation', { name: '文档目录', exact: true })
    .getByRole('link', { name: '核心表格与 API', exact: true })
    .click();
  await expect(page.locator('.docs-article h1')).toHaveText(
    '@claritynexus/xtable',
  );
  await page
    .locator('.docs-article')
    .getByRole('link', { name: '主要配置', exact: true })
    .click();
  await expect(page).toHaveURL(/#主要配置$|#%E4/);
  await expect(
    page.locator('.docs-article h2').filter({ hasText: '主要配置' }),
  ).toBeInViewport();
  await expect(
    page.locator('.docs-toc a').filter({ hasText: /^主要配置$/ }),
  ).toHaveAttribute('aria-current', 'location');
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > innerWidth,
  );
  expect(overflow).toBe(false);
  await viewExample.click();
  await expect(page).toHaveURL(/\/demos\/data$/);
  await expect(page.locator('.site-demo-view')).toBeVisible();
  await page.goBack();
  await expect(page.locator('.docs-article h1')).toHaveText(
    '@claritynexus/xtable',
  );
  await page.reload();
  await expect(page.locator('.docs-article h1')).toHaveText(
    '@claritynexus/xtable',
  );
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
  await expect(page.locator('.docs-article h1')).toHaveText('快速上手');
  await page.getByRole('link', { name: '核心快速开始', exact: true }).click();
  const code = page.locator('.docs-code').filter({
    has: page.locator('code').filter({ hasText: 'tableRef' }),
  });
  const copyButton = code.getByRole('button', {
    name: '复制代码',
    exact: true,
  });
  await copyButton.scrollIntoViewIfNeeded();
  const articleBeforeCopy = await page.locator('.docs-article').boundingBox();
  await copyButton.click();
  await expect(page.getByRole('status')).toHaveText('代码已复制');
  await expect(code.locator('.docs-code-feedback')).toHaveText('已复制');
  const articleAfterCopy = await page.locator('.docs-article').boundingBox();
  expect(articleAfterCopy).toEqual(articleBeforeCopy);
  await expect(copyButton).toHaveText('');
  await expect(copyButton).toHaveCSS('position', 'absolute');
  await expect(copyButton).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(copyButton).toHaveCSS('border-top-width', '0px');
  await copyButton.hover();
  await expect(copyButton).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(copyButton.locator('.docs-copy-check')).toBeVisible();
  await expect(code.locator('pre')).toHaveCSS('padding-top', '48px');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(
    "import { XTable } from '@claritynexus/xtable'",
  );
  await page.getByRole('button', { name: 'XTable', exact: true }).click();
  await expect(page.locator('.site-stage')).toBeVisible();
});
