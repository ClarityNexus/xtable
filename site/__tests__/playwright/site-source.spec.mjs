import { readFile } from 'node:fs/promises';
import { test, expect } from '@playwright/test';

async function openMobileSourceFiles(page) {
  if ((page.viewportSize()?.width ?? 0) > 700) return;

  const toggle = page
    .getByRole('dialog', { name: /示例源码/ })
    .getByRole('button', { name: '源码文件', exact: true });

  if ((await toggle.getAttribute('aria-expanded')) !== 'true') {
    await toggle.click();
  }

  await expect(
    page
      .getByRole('dialog', { name: /示例源码/ })
      .getByRole('navigation', { name: '源码文件' }),
  ).toBeVisible();
}

async function closeMobileSourceFiles(page) {
  if ((page.viewportSize()?.width ?? 0) > 700) return;

  const toggle = page
    .getByRole('dialog', { name: /示例源码/ })
    .getByRole('button', { name: '源码文件', exact: true });

  if ((await toggle.getAttribute('aria-expanded')) === 'true') {
    await toggle.click();
  }

  await expect(
    page
      .getByRole('dialog', { name: /示例源码/ })
      .getByRole('navigation', { name: '源码文件' }),
  ).not.toBeVisible();
}

test('source drawer reserves its layout while the editor loads', async ({
  page,
}, testInfo) => {
  let releaseEditor;
  const editorGate = new Promise((resolve) => {
    releaseEditor = resolve;
  });
  await page.route(/\/site-code-editor\.vue(?:\?.*)?$/, async (route) => {
    await editorGate;
    await route.continue();
  });
  await page.goto('/demos/data');
  const source = page.getByRole('dialog', { name: /示例源码/ });
  const workspace = source.locator('.site-source-workspace');
  let loadingBounds;
  try {
    await page.getByRole('button', { name: '查看源码' }).click();
    await expect(source.getByRole('status')).toHaveText('正在加载源码…');
    await expect(source.locator('.site-source-filename')).toHaveText(
      'data.vue',
    );
    if (page.viewportSize().width <= 700) {
      await expect(
        source.getByRole('button', { name: '源码文件', exact: true }),
      ).toBeVisible();
      await expect(
        source.locator('.site-source-files-placeholder'),
      ).not.toBeVisible();
    } else {
      await expect(
        source.locator('.site-source-files-placeholder'),
      ).toBeVisible();
    }
    await expect(source.locator('.site-source-code-placeholder')).toBeVisible();
    await expect(source.getByRole('button', { name: '复制源码' })).toHaveCount(
      0,
    );
    await page.screenshot({
      animations: 'disabled',
      path: testInfo.outputPath('source-loading.png'),
    });
    loadingBounds = await workspace.boundingBox();
  } finally {
    releaseEditor();
  }
  await expect(source.getByRole('textbox', { name: '示例源码' })).toBeVisible();
  await expect(source.locator('.site-source-code-placeholder')).toHaveCount(0);
  expect(await workspace.boundingBox()).toEqual(loadingBounds);
});

test('example source loads on demand, copies exact files and resets on navigation', async ({
  page,
}, testInfo) => {
  const editorRequests = [];
  page.on('request', (request) => {
    if (request.url().includes('/site-code-editor.vue'))
      editorRequests.push(request.url());
  });
  await page.addInitScript(() => {
    window.copiedSource = '';
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async (text) => {
          window.copiedSource = text;
        },
      },
    });
  });
  await page.goto('/demos/data');
  const source = page.getByRole('dialog', { name: /示例源码/ });
  const toggle = page.getByRole('button', { name: '查看源码' });
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(toggle).toHaveCSS(
    'min-height',
    page.viewportSize().width <= 700 ? '36px' : '28px',
  );
  await expect(source.locator('.cm-editor')).toHaveCount(0);
  expect(editorRequests).toHaveLength(0);
  await toggle.click();
  await expect(source).toBeVisible();
  await expect
    .poll(async () => {
      const bounds = await source.boundingBox();
      return Math.round(bounds.x + bounds.width);
    })
    .toBe(page.viewportSize().width);
  const bounds = await source.boundingBox();
  expect(bounds.y).toBe(0);
  expect(bounds.height).toBe(page.viewportSize().height);
  if (page.viewportSize().width <= 700) expect(bounds.x).toBe(0);
  const code = source.getByRole('textbox', { name: '示例源码' });
  await expect(code).toContainText('usePanelState');
  await expect(code).toHaveAttribute('aria-readonly', 'true');
  await source.getByRole('button', { name: '复制源码' }).click();
  const content = await page.evaluate(() => window.copiedSource);
  expect(content).toBe(
    await readFile(
      new URL('../../src/components/data.vue', import.meta.url),
      'utf8',
    ),
  );
  expect(content.startsWith('<script setup>')).toBe(true);
  expect(content.endsWith('\n')).toBe(true);
  if (page.viewportSize().width <= 700) {
    await expect(
      source.getByRole('button', { name: '源码文件', exact: true }),
    ).toHaveAttribute('aria-expanded', 'false');
    await expect(
      source.getByRole('navigation', { name: '源码文件' }),
    ).not.toBeVisible();
  }
  await openMobileSourceFiles(page);
  const files = source.getByRole('navigation', { name: '源码文件' });
  const scroller = source.locator('.cm-scroller');
  for (const pane of [files, scroller]) {
    await expect(pane).toHaveCSS('scrollbar-width', 'thin');
    await expect(pane).toHaveCSS('scrollbar-color', /rgba?\(0, 0, 0, 0\)$/);
    expect(
      await pane.evaluate(
        (element) => element.scrollHeight > element.clientHeight,
      ),
    ).toBe(true);
  }
  await expect(
    files.getByRole('button', { name: 'use-site.js', exact: false }),
  ).toHaveCount(1);
  await expect(
    files.getByRole('button', { name: 'column-keys.js', exact: false }),
  ).toHaveCount(1);
  await source.getByRole('button', { name: '复制源码' }).click();
  await expect(source.getByRole('status')).toHaveText('已复制');
  expect(content).toContain('usePanelState');
  await expect(source.locator('.cm-lineNumbers')).toBeVisible();
  await expect(source.locator('.cm-line span').first()).toBeVisible();
  await closeMobileSourceFiles(page);
  await source
    .locator('.cm-foldGutter .cm-gutterElement')
    .filter({ hasText: '⌄' })
    .first()
    .click();
  await expect(source.locator('.cm-foldPlaceholder').first()).toBeVisible();
  await source.locator('.cm-foldPlaceholder').first().click();
  await expect(source.locator('.cm-foldPlaceholder')).toHaveCount(0);
  await openMobileSourceFiles(page);
  const directory = files
    .locator('summary')
    .filter({ hasText: 'components' })
    .first();
  await directory.click();
  await expect(
    files.getByRole('button', { name: 'data.vue', exact: true }),
  ).not.toBeVisible();
  await directory.click();
  const search = source.getByRole('searchbox', { name: '搜索源码文件' });
  await search.fill('use-site');
  await expect(files.getByRole('button')).toHaveCount(1);
  await files.getByRole('button').click();
  await expect(code).toContainText('provide');
  await expect(source.locator('[role="status"]')).toHaveText('');
  if (page.viewportSize().width <= 700) {
    await expect(
      source.getByRole('navigation', { name: '源码文件' }),
    ).not.toBeVisible();
    await expect(source.locator('.site-source-filename')).toHaveText(
      'use-site.js',
    );
  }
  await source.getByRole('button', { name: '复制源码' }).click();
  expect(await page.evaluate(() => window.copiedSource)).toContain(
    'export function useSite',
  );
  await code.focus();
  await expect(code).toBeFocused();
  await expect(source.locator('.cm-editor')).toHaveCSS('outline-style', 'none');
  await source.locator('.cm-scroller').evaluate((element) => {
    element.scrollTop = 200;
  });
  await openMobileSourceFiles(page);
  await search.fill('data.vue');
  await files.getByRole('button').click();
  expect(
    await source
      .locator('.cm-scroller')
      .evaluate((element) => element.scrollTop),
  ).toBe(0);
  await code.press('x');
  await source.getByRole('button', { name: '复制源码' }).click();
  expect(await page.evaluate(() => window.copiedSource)).toBe(content);
  await code.press('ControlOrMeta+f');
  await expect(source.locator('.cm-search')).toBeVisible();
  await source.locator('.cm-search input[name="search"]').fill('usePanelState');
  await source.locator('.cm-search input[name="search"]').press('Enter');
  await expect(source.locator('.cm-searchMatch').first()).toBeVisible();
  await expect(source.locator('.cm-search .cm-button').first()).toHaveCSS(
    'background-image',
    'none',
  );
  expect(
    await source.locator('.cm-search').evaluate((panel) =>
      [...panel.children].every((child) => {
        const bounds = child.getBoundingClientRect();
        const container = panel.getBoundingClientRect();
        return bounds.left >= container.left && bounds.right <= container.right;
      }),
    ),
  ).toBe(true);
  for (const name of ['case', 're', 'word']) {
    const option = source.locator(`.cm-search input[name="${name}"]`);
    await option.locator('..').hover();
    await expect(option.locator('..')).toHaveCSS(
      'background-color',
      'rgba(0, 0, 0, 0)',
    );
    await expect(option).toBeVisible();
    await expect(option).toHaveCSS('width', '14px');
    await option.locator('..').click();
    await expect(option).toBeChecked();
    await option.focus();
    await option.press('Space');
    await expect(option).not.toBeChecked();
    await option.press('Space');
    await expect(option).toBeChecked();
  }
  await page.screenshot({
    path: testInfo.outputPath('example-source-search.png'),
  });
  await source.locator('.cm-search button[name="close"]').click();
  await source.getByRole('button', { name: '查找', exact: true }).click();
  await expect(source.locator('.cm-search')).toBeVisible();
  await source.locator('.cm-search button[name="close"]').click();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
  ).toBe(false);
  await page.screenshot({ path: testInfo.outputPath('example-source.png') });
  await page.keyboard.press('Escape');
  await expect(source).not.toBeVisible();
  await expect(toggle).toBeFocused();
  await expect(code).toHaveCount(0);
  await page.getByRole('tab', { name: '列配置', exact: true }).click();
  await toggle.click();
  await expect(source.locator('.site-source-filename')).toHaveText(
    'column.vue',
  );
  await expect(code).toContainText('useFixedColumns');
  await source.locator('.ant-drawer-close').click();
  await expect(toggle).toBeFocused();
  if (page.viewportSize().width > 700) {
    await toggle.click();
    await page.mouse.click(10, 10);
    await expect(source).not.toBeVisible();
    await expect(toggle).toBeFocused();
  }
});

test('manufacturing examples expose their actual source and clipboard failure feedback', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async () => {
          throw new Error('denied');
        },
      },
    });
  });
  await page.goto('/demos/doc-line');
  const source = page.getByRole('dialog', { name: /示例源码/ });
  await page.getByRole('button', { name: '查看源码' }).click();
  await expect(source.locator('.site-source-filename')).toHaveText(
    'doc-line.vue',
  );
  await expect(source.getByRole('textbox', { name: '示例源码' })).toContainText(
    '<script setup>',
  );
  await source.getByRole('button', { name: '复制源码' }).click();
  await expect(source.getByRole('status')).toHaveText(
    '复制失败，请选中代码复制',
  );
});
