import { test, expect } from '@playwright/test';
import {
  openNativeHost,
  unmountNativeHost,
} from '../../../../devkit/helpers/browser/native-host.mjs';

test('body content remains accessible inside the virtual geometry container', async ({
  page,
}) => {
  await openNativeHost(page);
  await page.evaluate(async () => {
    const { h } = await import('/node_modules/.vite/deps/vue.js');
    window.nativeHost.mount({
      data: [{ id: 'r1' }],
      virtualScrollY: true,
      height: 200,
      columns: [
        {
          key: 'check',
          render: () => h('input', { type: 'checkbox' }),
        },
        {
          prop: 'id',
          render: () => h('button', { type: 'button' }, 'Inspect row'),
        },
      ],
    });
  });
  await expect(page.getByRole('button', { name: 'Inspect row' })).toBeVisible();
  await expect(page.getByRole('checkbox').last()).toBeVisible();
  await unmountNativeHost(page);
});

test('relative column lengths share pixel geometry across resizing and virtual scrolling', async ({
  page,
}) => {
  await openNativeHost(page);
  await page.evaluate(async () => {
    await import(`${window.nativeHost.base}xtable/src/index.scss`);
    document.documentElement.style.fontSize = '16px';
    document.querySelector('#native-host').style.width = '600px';
    window.nativeHost.mount({
      fit: false,
      virtualScrollX: true,
      columnBuffer: 0,
      data: [{ id: 'r1' }],
      columns: [
        { key: 'percent', prop: 'id', width: '25%', fixed: 'left' },
        { key: 'rem', prop: 'id', width: '5rem', fixed: 'left' },
        {
          key: 'calc',
          prop: 'id',
          width: 'calc(20% + 10px)',
          minWidth: '4rem',
          maxWidth: '30%',
        },
        ...Array.from({ length: 20 }, (_, i) => ({
          key: `f${i}`,
          prop: 'id',
          width: 100,
        })),
      ],
    });
  });
  const percent = page.locator('col[data-v-col-key="percent"]').first();
  const rem = page.locator('col[data-v-col-key="rem"]').first();
  await expect(percent).toHaveCSS('width', '150px');
  await expect(rem).toHaveCSS('width', '80px');
  await expect(page.locator('td[data-v-col-key="rem"]')).toHaveCSS(
    'left',
    '150px',
  );
  await expect(page.locator('col[data-v-col-key="calc"]').first()).toHaveCSS(
    'width',
    '130px',
  );
  await page.evaluate(() => {
    document.querySelector('#native-host').style.width = '800px';
  });
  await expect(percent).toHaveCSS('width', '200px');
  await expect(page.locator('td[data-v-col-key="rem"]')).toHaveCSS(
    'left',
    '200px',
  );
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '20px';
    window.nativeHost.table.value.doLayout();
  });
  await expect(rem).toHaveCSS('width', '100px');
  await page.locator('.clarity-xtable--body-wrapper').evaluate((el) => {
    el.scrollLeft = 800;
    el.dispatchEvent(new Event('scroll'));
  });
  await expect(percent).toHaveCSS('width', '200px');
  await expect(page.locator('td[data-v-col-key="rem"]')).toHaveCSS(
    'left',
    '200px',
  );
  await page.evaluate(() => {
    const api = window.nativeHost.table.value;
    api.onHeaderDragend(10, 170, api.getColumns()[2]);
  });
  await page.evaluate(() =>
    window.nativeHost.table.value.scrollToCell('r1', 'calc'),
  );
  await expect(page.locator('col[data-v-col-key="calc"]').first()).toHaveCSS(
    'width',
    '80px',
  );
  await page.evaluate(() => {
    const api = window.nativeHost.table.value;
    api.onHeaderDragend(1000, 80, api.getColumns()[2]);
  });
  await expect(page.locator('col[data-v-col-key="calc"]').first()).toHaveCSS(
    'width',
    '240px',
  );
  await page.evaluate(() => window.nativeHost.table.value.resetColumnWidths());
  await expect(page.locator('col[data-v-col-key="calc"]').first()).toHaveCSS(
    'width',
    '170px',
  );
  await unmountNativeHost(page);
});

test('relative fixed widths and bounded flex columns share available container space', async ({
  page,
}) => {
  await openNativeHost(page);
  await page.evaluate(async () => {
    await import(`${window.nativeHost.base}xtable/src/index.scss`);
    document.querySelector('#native-host').style.width = '600px';
    window.nativeHost.mount({
      fit: true,
      data: [{ id: 'r1' }],
      columns: [
        { key: 'fixed', prop: 'id', width: '25%', fixed: 'left' },
        { key: 'flex1', prop: 'id', flex: 1, minWidth: '10%', maxWidth: '50%' },
        { key: 'flex2', prop: 'id', flex: 2, minWidth: '10%' },
      ],
    });
  });
  const fixed = page.locator('col[data-v-col-key="fixed"]').first();
  const flex1 = page.locator('col[data-v-col-key="flex1"]').first();
  const flex2 = page.locator('col[data-v-col-key="flex2"]').first();
  await expect(fixed).toHaveCSS('width', '150px');
  await expect(flex1).toHaveCSS('width', '150px');
  await expect(flex2).toHaveCSS('width', '300px');
  await page.evaluate(() => {
    document.querySelector('#native-host').style.width = '800px';
  });
  await expect(fixed).toHaveCSS('width', '200px');
  await expect(flex1).toHaveCSS('width', '200px');
  await expect(flex2).toHaveCSS('width', '400px');
  await page.evaluate(() => {
    const api = window.nativeHost.table.value;
    api.onHeaderDragend(300, 200, api.getColumns()[1]);
  });
  await expect(flex1).toHaveCSS('width', '300px');
  await expect(flex2).toHaveCSS('width', '300px');
  await page.evaluate(() => window.nativeHost.table.value.resetColumnWidths());
  await expect(flex1).toHaveCSS('width', '200px');
  await expect(flex2).toHaveCSS('width', '400px');
  await unmountNativeHost(page);
});
