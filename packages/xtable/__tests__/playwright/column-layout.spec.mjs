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

test('CSS variables resolve inherited values and explicit layout updates bounds', async ({
  page,
}) => {
  await openNativeHost(page);
  await page.evaluate(async () => {
    await import(`${window.nativeHost.base}xtable/src/index.scss`);
    const root = document.querySelector('#native-host');
    root.style.width = '600px';
    root.style.setProperty('--test-column-width', '25%');
    root.style.setProperty('--test-column-min', '100px');
    root.style.setProperty('--test-column-max', '200px');
    window.nativeHost.mount({
      fit: false,
      data: [{ id: 'r1' }],
      columns: [
        {
          key: 'variable',
          prop: 'id',
          fixed: 'left',
          width: 'var(--test-column-width)',
          minWidth: 'var(--test-column-min)',
          maxWidth: 'var(--test-column-max)',
        },
        {
          key: 'fallback',
          prop: 'id',
          fixed: 'left',
          width: 'var(--test-missing-width, 90px)',
        },
        { prop: 'id', key: 'tail', width: 800 },
      ],
    });
  });
  const column = page.locator('col[data-v-col-key="variable"]').first();
  await expect(column).toHaveCSS('width', '150px');
  await expect(
    page.locator('col[data-v-col-key="fallback"]').first(),
  ).toHaveCSS('width', '90px');
  await page.evaluate(() => {
    document
      .querySelector('#native-host')
      .style.setProperty('--test-column-width', '50%');
    window.nativeHost.table.value.doLayout();
  });
  await expect(column).toHaveCSS('width', '200px');
  await expect(page.locator('td[data-v-col-key="fallback"]')).toHaveCSS(
    'left',
    '200px',
  );
  await page.evaluate(() => {
    const root = document.querySelector('#native-host');
    root.style.setProperty('--test-column-width', '10px');
    root.style.setProperty('--test-column-min', '120px');
    window.nativeHost.table.value.doLayout();
  });
  await expect(column).toHaveCSS('width', '120px');
  await expect(page.locator('td[data-v-col-key="fallback"]')).toHaveCSS(
    'left',
    '120px',
  );
  await unmountNativeHost(page);
});

test('relative widths recover from initially hidden and subsequently hidden containers', async ({
  page,
}) => {
  await openNativeHost(page);
  await page.evaluate(async () => {
    await import(`${window.nativeHost.base}xtable/src/index.scss`);
    const root = document.querySelector('#native-host');
    root.style.width = '600px';
    root.style.display = 'none';
    window.nativeHost.mount({
      fit: false,
      data: [{ id: 'r1' }],
      columns: [
        { key: 'percent', prop: 'id', width: '25%', fixed: 'left' },
        { key: 'next', prop: 'id', width: 100, fixed: 'left' },
        { key: 'tail', prop: 'id', width: 800 },
      ],
    });
  });
  await expect(page.locator('.clarity-xtable')).toBeHidden();
  await page.evaluate(() => {
    document.querySelector('#native-host').style.display = '';
  });
  const column = page.locator('col[data-v-col-key="percent"]').first();
  await expect(column).toHaveCSS('width', '150px');
  await expect(page.locator('td[data-v-col-key="next"]')).toHaveCSS(
    'left',
    '150px',
  );
  await page.evaluate(() => {
    document.querySelector('#native-host').style.display = 'none';
  });
  await expect(page.locator('.clarity-xtable')).toBeHidden();
  await page.evaluate(() => {
    const root = document.querySelector('#native-host');
    root.style.width = '800px';
    window.nativeHost.table.value.doLayout();
  });
  await page.evaluate(() => {
    document.querySelector('#native-host').style.display = '';
  });
  await expect(column).toHaveCSS('width', '200px');
  await expect(page.locator('td[data-v-col-key="next"]')).toHaveCSS(
    'left',
    '200px',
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

test('explicit layout remeasures renderer closures and preserves committed widths', async ({
  page,
}) => {
  await openNativeHost(page);
  await page.evaluate(async () => {
    const { ref, h } = await import('/node_modules/.vite/deps/vue.js');
    await import(`${window.nativeHost.base}xtable/src/index.scss`);
    const content = ref('short');
    window.columnContent = content;
    window.nativeHost.mount({
      tableLayout: 'auto',
      fit: false,
      data: [{ id: 'r1' }],
      columns: [
        { prop: 'id', width: 100 },
        { key: 'content', render: () => h('span', content.value) },
      ],
    });
  });
  const column = page.locator('col[data-v-col-key="content"]').first();
  await expect
    .poll(() => column.evaluate((el) => parseFloat(el.style.width)))
    .toBeGreaterThan(0);
  const initialWidth = await column.evaluate((el) =>
    parseFloat(el.style.width),
  );
  await page.evaluate(() => {
    window.columnContent.value = 'W'.repeat(40);
  });
  await expect(page.locator('td[data-v-col-key="content"]')).toHaveText(
    'W'.repeat(40),
  );
  await expect(column).toHaveCSS('width', `${initialWidth}px`);
  await page.evaluate(() => {
    window.nativeHost.table.value.doLayout();
    window.nativeHost.table.value.doLayout();
  });
  await expect
    .poll(() => column.evaluate((el) => parseFloat(el.style.width)))
    .toBeGreaterThan(initialWidth + 100);
  await page.evaluate(() => {
    const api = window.nativeHost.table.value;
    api.onHeaderDragend(150, 400, api.getColumns()[1]);
    window.columnContent.value = 'W'.repeat(60);
    api.doLayout();
  });
  await expect(column).toHaveCSS('width', '150px');
  await page.evaluate(() => window.nativeHost.table.value.resetColumnWidths());
  await expect
    .poll(() => column.evaluate((el) => parseFloat(el.style.width)))
    .toBeGreaterThan(400);
  await unmountNativeHost(page);
});

test('grouped fixed headers and body cells keep matching edges after horizontal scrolling', async ({
  page,
}) => {
  await openNativeHost(page);
  await page.evaluate(async () => {
    await import(`${window.nativeHost.base}xtable/src/index.scss`);
    window.nativeHost.mount({
      fit: false,
      data: [{ id: 'r1', a: 'A', b: 'B', tail: 'Tail' }],
      columns: [
        {
          key: 'fixed-group',
          label: 'Fixed Group',
          fixed: 'left',
          children: [
            { prop: 'a', width: 90, fixed: 'left' },
            { prop: 'b', width: 110, fixed: 'left' },
          ],
        },
        ...Array.from({ length: 20 }, (_, i) => ({
          key: `c${i}`,
          prop: 'id',
          width: 100,
        })),
        { prop: 'tail', width: 100, fixed: 'right' },
      ],
    });
  });
  const scroller = page.locator('.clarity-xtable--body-wrapper');
  const leftShadows = page.locator(
    '.clarity-xtable--header-cell-fixed-shadow-right, .clarity-xtable--body-cell-fixed-shadow-right',
  );
  await expect(leftShadows).toHaveCount(0);
  await scroller.evaluate((node) => {
    node.scrollLeft = 500;
    node.dispatchEvent(new Event('scroll'));
  });
  await expect
    .poll(() => scroller.evaluate((node) => node.scrollLeft))
    .toBeGreaterThan(0);
  await expect(page.locator('th[data-v-col-key="fixed-group"]')).toHaveClass(
    /clarity-xtable--header-cell-fixed-shadow-right/,
  );
  await expect(page.locator('td[data-v-col-key="b"]')).toHaveClass(
    /clarity-xtable--body-cell-fixed-shadow-right/,
  );
  await expect
    .poll(() =>
      page.evaluate(() => {
        const rect = (selector) =>
          document.querySelector(selector).getBoundingClientRect();
        const group = rect('th[data-v-col-key="fixed-group"]');
        const a = rect('td[data-v-col-key="a"]');
        const b = rect('td[data-v-col-key="b"]');
        const tailHeader = rect('th[data-v-col-key="tail"]');
        const tail = rect('td[data-v-col-key="tail"]');
        return Math.max(
          Math.abs(group.left - a.left),
          Math.abs(group.right - b.right),
          Math.abs(group.width - 200),
          Math.abs(tailHeader.right - tail.right),
        );
      }),
    )
    .toBeLessThan(1);
  await scroller.evaluate((node) => {
    node.scrollLeft = 0;
    node.dispatchEvent(new Event('scroll'));
  });
  await expect(leftShadows).toHaveCount(0);
  await unmountNativeHost(page);
});
