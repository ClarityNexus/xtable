import { test, expect } from '@playwright/test';

test('header supports GitHub hover and keyboard focus without a duplicate demo action', async ({
  page,
}, testInfo) => {
  await page.route(
    'https://api.github.com/repos/ClarityNexus/xtable',
    (route) => route.fulfill({ json: { stargazers_count: 5933 } }),
  );
  await page.goto('/');
  const header = page.locator('.site-header');
  const github = header.getByRole('link', {
    name: 'GitHub，5,933',
    exact: true,
  });
  await expect(
    header.getByRole('button', { name: '查看示例', exact: true }),
  ).toHaveCount(0);
  await expect(github).toHaveAttribute(
    'href',
    'https://github.com/ClarityNexus/xtable',
  );
  await expect(github).toHaveAttribute('rel', 'noopener noreferrer');
  await expect(header).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await header.screenshot({ path: testInfo.outputPath('header-default.png') });
  await github.hover();
  await expect(github.locator('.site-gh-star')).toHaveCSS('opacity', '1');
  await expect(github.locator('.site-gh-mark')).toHaveCSS('opacity', '0');
  await header.screenshot({
    path: testInfo.outputPath('header-github-hover.png'),
  });
  await page.mouse.move(0, 100);
  await expect(github.locator('.site-gh-mark')).toHaveCSS('opacity', '1');
  await github.focus();
  await expect(github.locator('.site-gh-star')).toHaveCSS('opacity', '1');
  await expect(github).toHaveCSS('outline-style', 'solid');
  await page.locator('.site-main').evaluate((element) => {
    element.scrollTop = 200;
  });
  await expect(page.locator('.site-shell')).toHaveClass(/is-scrolled/);
  await expect(header).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await page
    .locator('.site-hero')
    .getByRole('button', { name: '查看示例', exact: true })
    .click();
  await expect(page.locator('.site-demo-view')).toBeVisible();
  await header.getByRole('button', { name: 'XTable', exact: true }).click();
  await expect(page.locator('.site-stage')).toBeVisible();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await github.hover();
  await expect(github).toHaveCSS('transform', 'none');
  await expect(github.locator('.site-gh-star')).toHaveCSS('opacity', '1');
});

test('header keeps a usable GitHub link when star loading fails', async ({
  page,
}) => {
  await page.route(
    'https://api.github.com/repos/ClarityNexus/xtable',
    (route) =>
      route.fulfill({ status: 403, json: { message: 'rate limited' } }),
  );
  await page.goto('/');
  const github = page
    .locator('.site-header')
    .getByRole('link', { name: 'GitHub，Star', exact: true });
  await expect(github).toBeVisible();
  await expect(github).toHaveAttribute(
    'href',
    'https://github.com/ClarityNexus/xtable',
  );
});

test('quick-start link scrolls the main container to the start section', async ({
  page,
}) => {
  await page.goto('/');
  const main = page.locator('.site-main');
  await page
    .locator('.site-hero-badge')
    .getByRole('link', { name: '快速接入', exact: true })
    .click();
  await expect
    .poll(async () => {
      const atEnd = await main.evaluate(
        (element) =>
          Math.abs(
            element.scrollTop + element.clientHeight - element.scrollHeight,
          ) < 2,
      );
      if (atEnd) return 0;
      return page.locator('#start').evaluate(
        (start, mainEl) => {
          const mainBox = mainEl.getBoundingClientRect();
          const startBox = start.getBoundingClientRect();
          const margin =
            Number.parseFloat(getComputedStyle(start).scrollMarginTop) || 0;
          return Math.abs(startBox.top - mainBox.top - margin);
        },
        await main.elementHandle(),
      );
    })
    .toBeLessThan(2);
  await expect(page.locator('#site-guide-title')).toBeInViewport();
  await expect(page).not.toHaveURL(/#start$/);
  const header = await page.locator('.site-header').boundingBox();
  const title = await page.locator('#site-guide-title').boundingBox();
  expect(title.y).toBeGreaterThanOrEqual(header.y + header.height);
});

test('homepage live preview virtualizes rows and supports selection and sorting', async ({
  page,
}) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  const stage = page.locator('.site-stage');
  const rows = stage.locator('tr[data-v-row-key]');
  const sales = rows.locator('td[data-v-col-key="sales"]');
  await expect(rows.first()).toBeVisible();
  await expect(sales.first()).toHaveText('900');
  await rows
    .first()
    .evaluate(
      () =>
        new Promise((resolve) => {
          let frames = 0;
          const scroller = document.querySelector(
            '.site-stage .clarity-xtable--body-wrapper',
          );
          const top = scroller.scrollTop;
          const check = () => {
            if (scroller.scrollTop !== top) {
              resolve(false);
            } else if (++frames === 12) {
              resolve(true);
            } else {
              requestAnimationFrame(check);
            }
          };
          requestAnimationFrame(check);
        }),
    )
    .then((stable) => expect(stable).toBe(true));
  if (await page.evaluate(() => matchMedia('(hover: hover)').matches)) {
    await stage.hover();
    await expect(page.locator('.site-preview-frame')).toHaveCSS(
      'box-shadow',
      'none',
    );
  }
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
  await expect(page.locator('.site-hero-badge')).not.toHaveAttribute(
    'role',
    'button',
  );
  const quickStart = page
    .locator('.site-hero-badge')
    .getByRole('link', { name: '快速接入', exact: true });
  await expect(quickStart).toHaveCSS('text-decoration-line', 'underline');
  await quickStart.click();
  await expect(page.locator('#start')).toBeInViewport();
  await expect(page.locator('#site-guide-title')).toBeInViewport();
  await page.locator('.site-main').evaluate((element) => {
    element.scrollTop = 0;
  });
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
    await expect(page.locator('.site-hero')).toHaveCSS(
      'background-image',
      'none',
    );
    await expect(page.locator('.site-preview-frame')).toHaveCSS(
      'transform',
      'none',
    );
    await expect(page.locator('.site-preview-scene')).toHaveCSS(
      'perspective',
      'none',
    );
    await expect(page.locator('.site-hero-copy')).toHaveCSS('opacity', '1');
    const table = await page.locator('.site-stage-table').boundingBox();
    const status = await page.locator('.site-stage-float').boundingBox();
    expect(table.y + table.height).toBeLessThanOrEqual(status.y + 1);
    if (width >= 768) {
      await expect
        .poll(
          async () =>
            page
              .locator('.site-stage .clarity-xtable--body-wrapper')
              .evaluate(
                (element) =>
                  element.clientWidth > 0 &&
                  element.scrollWidth <= element.clientWidth + 1,
              ),
          { timeout: 10000 },
        )
        .toBe(true);
    }
    const copy = await page.locator('.site-hero-copy').boundingBox();
    const preview = await page.locator('.site-preview').boundingBox();
    const content = await page.locator('.site-cap').boundingBox();
    if (width > 1024) {
      expect(copy.x + copy.width).toBeLessThan(preview.x);
      expect(Math.abs(copy.x - content.x)).toBeLessThan(2);
      expect(
        Math.abs(preview.x + preview.width - content.x - content.width),
      ).toBeLessThan(2);
      expect(
        Math.abs(copy.y + copy.height / 2 - preview.y - preview.height / 2),
      ).toBeLessThan(2);
    } else {
      expect(copy.y + copy.height).toBeLessThan(preview.y);
    }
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
        if (id === 'start') {
          await expect(page.locator('.site-start-grid')).toHaveCSS(
            'opacity',
            '1',
          );
          await expect(page.locator('#site-guide-title')).toHaveCSS(
            'opacity',
            '1',
          );
          await expect(page.locator('.site-start-screen')).toHaveCSS(
            'opacity',
            '1',
          );
        }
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
