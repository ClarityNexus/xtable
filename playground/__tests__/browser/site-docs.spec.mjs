import { test, expect } from '@playwright/test';

test('UI library guides expand by keyboard without adding a Mdesign3 demo', async ({
  page,
}) => {
  await page.goto('/#/docs/overview');
  await page
    .locator('.docs-article')
    .getByRole('link', { name: '接入说明' })
    .click();
  await expect(page).toHaveURL(/#\/docs\/shared#(?:组件库接入|%)/);

  const guides = page.locator('.docs-integration');
  await expect(guides.locator('summary')).toHaveText([
    'Antdv Next',
    'Element Plus',
    'Mdesign3',
  ]);

  const ant = guides.nth(0);
  const element = guides.nth(1);
  const mdesign = guides.nth(2);
  await expect(ant).toHaveJSProperty('open', true);
  await expect(element).toHaveJSProperty('open', false);
  await expect(mdesign).toHaveJSProperty('open', false);
  await mdesign.locator('summary').press('Enter');
  await expect(
    mdesign.getByText('没有在线演示', { exact: false }),
  ).toBeVisible();
  await expect(mdesign.getByRole('link')).toHaveCount(0);
  await element.locator('summary').press('Space');
  await element.getByRole('link', { name: '查看基础示例' }).click();
  await expect(page).toHaveURL(/#\/examples\/data$/);
});

test('home and documentation share code panel geometry and typography', async ({
  page,
}) => {
  const inspect = (element) => {
    const properties = [
      'backgroundColor',
      'borderRadius',
      'borderWidth',
      'boxShadow',
    ];
    const styles = (node, names) =>
      names.map((name) => getComputedStyle(node)[name]);
    return {
      panel: styles(element, properties),
      code: styles(
        element.querySelector('pre code') || element.querySelector('pre'),
        ['fontFamily', 'fontSize', 'lineHeight', 'color'],
      ),
      pre: styles(element.querySelector('pre'), ['padding']),
      button: styles(element.querySelector('.site-code-copy'), [
        'position',
        'top',
        'right',
        'width',
        'height',
        'backgroundColor',
        'borderWidth',
      ]),
    };
  };
  await page.goto('/#/docs/table');
  const docs = page.locator('.docs-code').filter({
    has: page.locator('code').filter({ hasText: 'tableRef' }),
  });
  await expect(docs.locator('.site-code-label')).toHaveText('vue');
  const docsStyles = await docs.evaluate(inspect);
  await page.goto('/');
  await expect(page.locator('.site-start-screen')).toBeAttached();
  const panel = page.locator('.site-start-panel.is-on');
  expect(await panel.textContent()).toBe('pnpm add @clarity/xtable');
  const alignment = await panel.evaluate((element) => {
    const range = document.createRange();
    range.selectNodeContents(element);
    const text = range.getBoundingClientRect();
    const pre = element.getBoundingClientRect();
    const label = element
      .closest('.site-code-block')
      .querySelector('.site-code-label')
      .getBoundingClientRect();
    return { inset: text.left - pre.left, label: text.left - label.left };
  });
  expect(alignment.inset).toBeCloseTo(20, 0);
  expect(alignment.label).toBeCloseTo(0, 0);
  expect(await page.locator('.site-start-screen').evaluate(inspect)).toEqual(
    docsStyles,
  );
});

test('directory selection and hover preserve their markers without shifting text', async ({
  page,
}) => {
  await page.route('https://fonts.googleapis.com/**', (route) =>
    route.fulfill({ contentType: 'text/css', body: '' }),
  );
  await page.goto('/#/docs/table#功能');
  const selectedPage = page.locator('.docs-group a[aria-current="page"]');
  await expect(selectedPage).toHaveCSS(
    'background-color',
    'rgb(251, 252, 254)',
  );
  await expect(selectedPage).toHaveCSS(
    'box-shadow',
    'rgb(42, 98, 201) 2px 0px 0px 0px inset',
  );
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
          ? 'rgb(251, 252, 254)'
          : 'rgba(0, 0, 0, 0)',
      ),
    );
    const marker = await link.evaluate((element) => {
      const style = getComputedStyle(element, '::before');
      return { width: style.width, left: style.left, opacity: style.opacity };
    });
    expect(marker).toEqual({ width: '2px', left: '0px', opacity: '1' });
  }
  const hoverLink = page.locator('.docs-group a[href="#/docs/shared"]');
  await hoverLink.scrollIntoViewIfNeeded();
  const geometry = (element) => ({
    left: element.offsetLeft,
    top: element.offsetTop,
    width: element.offsetWidth,
    height: element.offsetHeight,
  });
  const before = await hoverLink.evaluate(geometry);
  await hoverLink.hover();
  await expect(hoverLink).toHaveCSS('color', 'rgb(42, 98, 201)');
  await expect(hoverLink).toHaveCSS('background-color', 'rgb(238, 243, 249)');
  await expect(selectedPage).toHaveCSS('font-weight', '400');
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
    await expect(child).toHaveCSS('color', 'rgb(42, 98, 201)');
    await expect(child).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  }
});

test('documentation tables keep readable columns and scroll within the article', async ({
  page,
}, testInfo) => {
  await page.goto('/#/docs/table');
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
    'rgb(251, 252, 254)',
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
  await page.goto('/#/docs/overview');
  const search = page.getByRole('searchbox', { name: '搜索文档' });
  await search.fill('无匹配文档xyz');
  await search.press('Enter');
  await expect(page).toHaveURL(/#\/docs\/overview$/);
  await search.press('Escape');
  await expect(search).toHaveValue('');
  await search.fill('核心表格与 API');
  await expect(page.locator('.docs-sidebar nav a').first()).toHaveAttribute(
    'href',
    '#/docs/table',
  );
  await search.press('Enter');
  await expect(page).toHaveURL(/#\/docs\/table$/);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('.docs-context button')).toHaveCSS(
    'transition-duration',
    '0s',
  );
  await page.goto('/#/docs/manufacturing');
  await expect(page.locator('.docs-article h1')).toBeVisible();
  await expect(page.locator('.docs-toc')).toHaveCount(0);
  await expect(page.locator('.docs-layout')).toHaveClass(/without-toc/);
  await page.goto('/#/docs/table');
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
  const headers = [];
  for (const route of ['', 'docs/overview', 'examples/data']) {
    await page.goto(`/#/${route}`);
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
    if (page.viewportSize().width >= 1280) {
      expect(header.width).toBe(1280);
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
  const viewExample = page.locator('.docs-context').getByRole('button', {
    name: '查看示例',
    exact: true,
  });
  await expect(page.locator('.docs-context button')).toHaveCount(0);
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
  await expect(
    page.locator('.docs-toc a').filter({ hasText: /^主要配置$/ }),
  ).toHaveAttribute('aria-current', 'location');
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > innerWidth,
  );
  expect(overflow).toBe(false);
  await viewExample.click();
  await expect(page).toHaveURL(/#\/examples\/data$/);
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
    "import { XTable } from '@clarity/xtable'",
  );
  await page.getByRole('button', { name: 'XTable', exact: true }).click();
  await expect(page.locator('.site-stage')).toBeVisible();
});
