import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import postcss from 'postcss';

test('shared styles have one owner and do not depend on core CSS load order', async ({
  page,
}) => {
  const sharedCss = readFileSync(
    new URL('../../theme/index.css', import.meta.url),
    'utf8',
  );

  const coreCss = readFileSync(
    new URL('../../../xtable/theme/index.css', import.meta.url),
    'utf8',
  );

  const rangeCss = readFileSync(
    new URL('../../../plugin-range/theme/index.css', import.meta.url),
    'utf8',
  );

  for (const css of [sharedCss, coreCss, rangeCss]) {
    expect(css).not.toMatch(/var\(\s*--clarity-xtable[\w-]+\s*,/);
  }
  const sharedVariables = new Set();
  postcss.parse(sharedCss).walkRules(':where(:root)', (rule) => {
    rule.walkDecls((decl) => sharedVariables.add(decl.prop));
  });
  expect(sharedVariables.size).toBeGreaterThan(0);
  let coreDefaults;
  postcss.parse(coreCss).walkRules(':where(.clarity-xtable)', (rule) => {
    if (rule.nodes.some((node) => node.prop === '--clarity-xtable-row-height'))
      coreDefaults = rule;
  });
  expect(coreDefaults).toBeTruthy();
  // 公共 Sass 生成本地密度边界；这里只校验表格专属变量的所有权。
  coreDefaults.walkDecls((decl) => {
    expect(sharedVariables.has(decl.prop), decl.prop).toBe(false);
  });

  await page.setContent(
    '<span class="clarity-typography">Standalone</span><div class="clarity-xtable--context-menu-shell">Menu</div>',
  );
  await page.addStyleTag({ content: sharedCss });
  await expect(page.locator('.clarity-typography')).toHaveCSS(
    'color',
    'rgb(12, 14, 16)',
  );
  await expect(page.locator('.clarity-xtable--context-menu-shell')).toHaveCSS(
    'background-color',
    'rgb(255, 255, 255)',
  );

  await page.setContent(
    '<!doctype html><html><head></head><body></body></html>',
  );
  const results = await page.evaluate(
    ({ shared, core, range }) => {
      document.documentElement.style.cssText =
        '--clarity-xtable-text-color-primary:rgb(0,0,255);--clarity-xtable-row-bg:rgb(0,0,255);--clarity-xtable-color-primary:rgb(0,128,0);--clarity-xtable-border-color:rgb(255,0,0);--clarity-xtable-border-radius:9px';
      document.body.innerHTML =
        '<span class="clarity-typography">Standalone</span><div class="clarity-xtable--context-menu-shell"><ul class="clarity-xtable--context-menu"><li>Menu</li></ul></div><div class="clarity-xtable" style="--clarity-xtable-color-primary:rgb(0,128,0);--clarity-xtable-border-color:rgb(255,0,0);--clarity-xtable-border-radius:9px"><div class="clarity-xtable--selection-frame clarity-xtable--range-frame clarity-xtable--selection-frame-quiet"></div></div>';
      const style = document.createElement('style');
      const host = document.createElement('section');
      host.style.cssText =
        '--clarity-xtable-color-primary:rgb(128,0,128);--clarity-xtable-border-color:rgb(128,0,128);--clarity-xtable-border-radius:11px;--clarity-xtable-font-size:16px';
      host.innerHTML = '<div class="clarity-xtable inherited-theme"></div>';
      document.body.append(host);

      document.head.append(style);
      const output = [];

      for (const css of [
        shared + range,
        shared + core + range,
        core + shared + range,
      ]) {
        style.textContent = css;
        const typography = getComputedStyle(
          document.querySelector('.clarity-typography'),
        );

        const menu = getComputedStyle(
          document.querySelector('.clarity-xtable--context-menu-shell'),
        );

        const frame = getComputedStyle(
          document.querySelector('.clarity-xtable--selection-frame'),
        );
        const table = getComputedStyle(
          document.querySelector('.clarity-xtable'),
        );
        const inherited = getComputedStyle(
          document.querySelector('.inherited-theme'),
        );

        output.push({
          color: typography.color,
          background: menu.backgroundColor,
          position: frame.position,
          shadow: frame.boxShadow,
          opacity: frame.opacity,
          border: table.getPropertyValue('--clarity-xtable-border').trim(),
          scrollbarRadius: table
            .getPropertyValue('--clarity-xtable-scrollbar-border-radius')
            .trim(),
          inheritedFontSize: inherited
            .getPropertyValue('--clarity-xtable-font-size')
            .trim(),
          inheritedBackground: inherited
            .getPropertyValue('--clarity-xtable-row-bg')
            .trim(),
          inheritedFocus: inherited
            .getPropertyValue('--clarity-xtable-focus-color')
            .trim(),
          inheritedBorder: inherited
            .getPropertyValue('--clarity-xtable-border')
            .trim(),
          inheritedScrollbarRadius: inherited
            .getPropertyValue('--clarity-xtable-scrollbar-border-radius')
            .trim(),
        });
      }

      return output;
    },
    { shared: sharedCss, core: coreCss, range: rangeCss },
  );

  expect(results[1]).toEqual({ ...results[0], inheritedFontSize: '14px' });
  expect(results[2]).toEqual(results[1]);
  expect(results[0]).toMatchObject({
    color: 'rgb(0, 0, 255)',
    background: 'rgb(0, 0, 255)',
    position: 'absolute',
    opacity: '0.72',
    border: '1px solid rgb(255,0,0)',
    scrollbarRadius: '9px',
    inheritedFontSize: '16px',
    inheritedBackground: 'rgb(0,0,255)',
    inheritedFocus: 'rgb(0,128,0)',
    inheritedBorder: '1px solid rgb(255,0,0)',
    inheritedScrollbarRadius: '9px',
  });
  expect(results[0].shadow).toContain('rgb(0, 128, 0)');
});

test('real shared typography and context menu inherit CSS variables and stay on screen', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: '查看示例', exact: true }).click();
  const table = page.locator('.playground-table-wrapper .clarity-xtable');
  const cell = table.locator('td[data-v-col-key="name"]').first();
  const typography = table
    .locator('th[data-v-col-key="name"] .clarity-typography')
    .first();
  await expect(typography).toBeVisible();
  await page.evaluate(() => {
    document.documentElement.style.setProperty(
      '--site-ink',
      'rgb(200, 205, 214)',
    );
    document.documentElement.style.setProperty(
      '--site-paper',
      'rgb(23, 24, 26)',
    );
  });
  await expect(typography).toHaveCSS('color', 'rgb(200, 205, 214)');
  await cell.scrollIntoViewIfNeeded();
  // Drain the body scroll and its synchronized header scroll before opening.
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(resolve));
      }),
  );
  await cell.click({ button: 'right' });
  const menu = page.locator('.clarity-xtable--context-menu-shell').first();
  await expect(menu).toBeVisible();
  await expect(menu.getByRole('menuitem').first()).toBeVisible();
  await expect(menu).toHaveCSS('background-color', 'rgb(23, 24, 26)');
  const box = await menu.boundingBox();
  const viewport = page.viewportSize();
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(viewport.width + 1);
  expect(box.y + box.height).toBeLessThanOrEqual(viewport.height + 1);
  await page.keyboard.press('Escape');
  await expect(menu).not.toBeVisible();
  await page.evaluate(() => {
    document.documentElement.style.setProperty(
      '--site-paper',
      'rgb(255, 255, 255)',
    );
  });
  await cell.click({ button: 'right' });
  await expect(menu).toBeVisible();
  await expect(menu).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  await table.locator('.clarity-xtable--body-wrapper').evaluate((element) => {
    element.scrollTop = 44;
  });
  await expect(menu).not.toBeVisible();
  await table.locator('td[data-v-col-key="name"]').nth(2).click({
    button: 'right',
  });
  await expect(menu).toBeVisible();
  await page.getByRole('button', { name: 'XTable', exact: true }).click();
  await expect(menu).not.toBeVisible();
});
