import { test, expect } from '@playwright/test';
import {
  openNativeHost,
  unmountNativeHost,
} from '../../../../devkit/helpers/browser/native-host.mjs';

for (const virtualY of [false, true]) {
  test(`row spans stop at page boundaries with fixed columns: virtualY=${virtualY}`, async ({
    page,
  }) => {
    await openNativeHost(page);
    await page.evaluate(async (virtualY) => {
      await import(`${window.nativeHost.base}xtable/src/index.scss`);
      window.nativeHost.mount({
        data: Array.from({ length: 12 }, (_, id) => ({
          id: String(id),
          value: id,
        })),
        columns: [
          { prop: 'id', width: 80, fixed: 'left' },
          { prop: 'value', width: 120 },
        ],
        pager: true,
        pageSize: 5,
        height: 360,
        virtualScrollY: virtualY,
        spanMethod: ({ rowIndex, column }) =>
          column.prop === 'value'
            ? rowIndex === 4
              ? [20, 1]
              : rowIndex === 0
                ? [2, 1]
                : rowIndex === 1
                  ? [0, 0]
                  : [1, 1]
            : [1, 1],
      });
    }, virtualY);
    for (const pageNumber of [1, 2, 3, 1]) {
      await page.evaluate(
        (number) => window.nativeHost.table.value.page(number),
        pageNumber,
      );
      const firstId = (pageNumber - 1) * 5;
      const body = page.locator('.clarity-xtable--body-inner');
      await expect(
        body.locator(
          `tr[data-v-row-key="${firstId}"] td[data-v-col-key="value"]`,
        ),
      ).toHaveAttribute('rowspan', '2');
      await expect(
        body.locator(
          `tr[data-v-row-key="${firstId + 1}"] td[data-v-col-key="value"]`,
        ),
      ).toHaveCount(0);
      await expect(body.locator('td[data-v-col-key="id"]')).toHaveCount(
        pageNumber === 3 ? 2 : 5,
      );
      if (pageNumber !== 3)
        await expect(
          body.locator(
            `tr[data-v-row-key="${firstId + 4}"] td[data-v-col-key="value"]`,
          ),
        ).toHaveAttribute('rowspan', '1');
    }
    await unmountNativeHost(page);
  });
}

for (const virtualX of [false, true]) {
  for (const virtualY of [false, true]) {
    test(`group collapse and merged cells preserve resized fixed boundaries: virtualX=${virtualX}, virtualY=${virtualY}`, async ({
      page,
    }) => {
      await openNativeHost(page);
      await page.evaluate(
        async ({ virtualX, virtualY }) => {
          await import(`${window.nativeHost.base}xtable/src/index.scss`);
          const { reactive } = await import('/node_modules/.vite/deps/vue.js');
          const props = reactive({
            data: Array.from({ length: 30 }, (_, id) => ({
              id: String(id),
              group: id < 15 ? 'A' : 'B',
              c0: `left:${id}`,
              c1: `merged:${id}`,
              c2: `hidden:${id}`,
              c3: `value:${id}`,
              c4: `right:${id}`,
            })),
            columns: [
              { prop: 'c0', width: 90, fixed: 'left' },
              {
                label: 'Details',
                children: [
                  { prop: 'c1', width: 110 },
                  { prop: 'c2', width: 110 },
                  { prop: 'c3', width: 110, aggregate: 'count' },
                ],
              },
              { prop: 'c4', width: 90, fixed: 'right' },
            ],
            groupBy: { key: 'group', footer: true },
            height: 360,
            virtualScrollX: virtualX,
            virtualScrollY: virtualY,
            spanMethod: ({ column }) =>
              column.prop === 'c1'
                ? [1, 2]
                : column.prop === 'c2'
                  ? [0, 0]
                  : [1, 1],
          });
          window.nativeHost.mount(props);
        },
        { virtualX, virtualY },
      );
      const body = page.locator('.clarity-xtable--body-inner');
      const first = body.locator('tr[data-v-row-key="0"]');
      await expect(first.locator('td[data-v-col-key="c1"]')).toHaveAttribute(
        'colspan',
        '2',
      );
      await expect(first.locator('td[data-v-col-key="c2"]')).toHaveCount(0);
      for (const [key, delta] of [
        ['c0', 60],
        ['c4', 40],
      ]) {
        const handle = page.locator(
          `th[data-v-col-key="${key}"] .clarity-xtable--column-resize-handle`,
        );
        const bounds = await handle.boundingBox();
        expect(bounds).not.toBeNull();
        const x = Math.min(
          bounds.x + bounds.width / 2,
          page.viewportSize().width - 2,
        );
        const y = bounds.y + bounds.height / 2;
        await page.mouse.move(x, y);
        await page.mouse.down();
        await expect(page.locator('html')).toHaveClass(
          /clarity-xtable-resizing-col/,
        );
        await page.mouse.move(x + delta, y, { steps: 8 });
        await page.mouse.up();
        await expect(page.locator('html')).not.toHaveClass(
          /clarity-xtable-resizing-col/,
        );
        await expect(
          page.locator('.clarity-xtable--col-resize-guide-active'),
        ).toHaveCount(0);
      }
      await expect(page.locator('th[data-v-col-key="c0"]')).toHaveCSS(
        'width',
        '150px',
      );
      await expect(page.locator('th[data-v-col-key="c4"]')).toHaveCSS(
        'width',
        '130px',
      );
      await page.evaluate(() =>
        window.nativeHost.table.value.scrollToCell('10', 'c3'),
      );
      const target = body.locator(
        'tr[data-v-row-key="10"] td[data-v-col-key="c3"]',
      );
      await expect(target).toHaveText('value:10');
      await expect
        .poll(() =>
          target.evaluate((node) => {
            const row = node.parentElement;
            const bounds = node.getBoundingClientRect();
            const left = row
              .querySelector('td[data-v-col-key="c0"]')
              .getBoundingClientRect().right;
            const right = row
              .querySelector('td[data-v-col-key="c4"]')
              .getBoundingClientRect().left;
            const visible = Math.max(
              0,
              Math.min(bounds.right, right) - Math.max(bounds.left, left),
            );
            return visible >= Math.min(bounds.width, right - left) - 2;
          }),
        )
        .toBe(true);
      await page.evaluate(() => {
        const api = window.nativeHost.table.value;
        api.scrollToRow('0');
      });
      await expect(first).toBeVisible();
      await body.locator('tr.clarity-xtable--row-group').first().click();
      await expect(first).toHaveCount(0);
      await page.locator('.clarity-xtable--body-wrapper').evaluate((node) => {
        node.scrollTop = node.scrollHeight;
      });
      await expect(
        body.locator('tr.clarity-xtable--row-group-footer'),
      ).toHaveCount(1);
      await page.locator('.clarity-xtable--body-wrapper').evaluate((node) => {
        node.scrollTop = 0;
      });
      await body.locator('tr.clarity-xtable--row-group').first().click();
      await expect(first.locator('td[data-v-col-key="c1"]')).toHaveAttribute(
        'colspan',
        '2',
      );
      await page.evaluate(() =>
        window.nativeHost.table.value.resetColumnWidths(),
      );
      await expect(page.locator('th[data-v-col-key="c0"]')).toHaveCSS(
        'width',
        '90px',
      );
      await expect(page.locator('th[data-v-col-key="c4"]')).toHaveCSS(
        'width',
        '90px',
      );
      await unmountNativeHost(page);
    });
  }
}

test('grouped virtual cell location ignores the sticky group duplicate', async ({
  page,
}) => {
  await openNativeHost(page);
  await page.evaluate(async () => {
    await import(`${window.nativeHost.base}xtable/src/index.scss`);
    window.nativeHost.mount({
      data: Array.from({ length: 100 }, (_, id) => ({
        id: String(id),
        group: 'A',
        value: id,
      })),
      columns: [
        { prop: 'group', width: 120 },
        { prop: 'value', width: 120 },
      ],
      groupBy: 'group',
      height: 360,
      virtualScrollY: true,
    });
  });
  await page.evaluate(() => window.nativeHost.table.value.scrollToRow('50'));
  await expect(
    page.locator('.clarity-xtable--group-sticky table'),
  ).toBeVisible();
  await expect(page.locator('.clarity-xtable--group-sticky')).toHaveCSS(
    'height',
    '0px',
  );
  const result = await page.evaluate(async () => {
    const { getTargetRowAndCell } = await import(
      `${window.nativeHost.base}xtable/src/utils/scroll.js`
    );
    const root = document.querySelector('.clarity-xtable');
    const rows = [
      ...root.querySelectorAll('.clarity-xtable--body-inner tr[data-v-index]'),
    ];
    const target = rows.find((row) => row.dataset.vRowKey === '50');
    const { targetRow, targetCell } = getTargetRowAndCell({
      tableElement: root,
      rowIndex: Number(target.dataset.vIndex),
      columnIndex: 1,
      columnKey: 'value',
      startY: Number(rows[0].dataset.vIndex),
      isVirtualScrollX: false,
      startX: 0,
    });
    return { row: targetRow?.dataset.vRowKey, text: targetCell?.textContent };
  });
  expect(result).toEqual({ row: '50', text: '50' });
  await unmountNativeHost(page);
});

for (const virtualScrollX of [false, true]) {
  for (const virtualScrollY of [false, true]) {
    test(`scrollToCell reveals offscreen columns with fixed edges: virtualX=${virtualScrollX}, virtualY=${virtualScrollY}`, async ({
      page,
    }) => {
      await openNativeHost(page);
      await page.evaluate(
        async ({ virtualX, virtualY }) => {
          await import(`${window.nativeHost.base}xtable/src/index.scss`);
          window.nativeHost.mount({
            data: Array.from({ length: 100 }, (_, id) => ({
              id: String(id),
              ...Object.fromEntries(
                Array.from({ length: 30 }, (_, col) => [
                  `c${col}`,
                  `${id}:${col}`,
                ]),
              ),
            })),
            columns: Array.from({ length: 30 }, (_, col) => ({
              prop: `c${col}`,
              width: 120,
              fixed: col === 0 ? 'left' : col === 29 ? 'right' : false,
            })),
            height: 360,
            virtualScrollX: virtualX,
            virtualScrollY: virtualY,
          });
        },
        { virtualX: virtualScrollX, virtualY: virtualScrollY },
      );
      await expect(page.locator('.clarity-xtable')).toBeVisible();
      for (const col of [20, 5, 25]) {
        await page.evaluate((column) => {
          window.nativeHost.table.value.scrollToCell('50', `c${column}`);
        }, col);
        const cell = page.locator(
          `tr[data-v-index="50"] td[data-v-col-key="c${col}"]`,
        );
        await expect(cell).toHaveText(`50:${col}`);
        await expect
          .poll(() =>
            cell.evaluate((node) => {
              const body = node.closest('.clarity-xtable--body-wrapper');
              const row = node.parentElement;
              const left = row.querySelector(
                '.clarity-xtable--body-cell-fixed-left',
              );
              const right = row.querySelector(
                '.clarity-xtable--body-cell-fixed-right',
              );
              const bounds = node.getBoundingClientRect();
              const viewport = body.getBoundingClientRect();
              return (
                bounds.left >=
                  (left?.getBoundingClientRect().right ?? viewport.left) - 1 &&
                bounds.right <=
                  (right?.getBoundingClientRect().left ?? viewport.right) + 1 &&
                bounds.top >= viewport.top - 1 &&
                bounds.bottom <= viewport.bottom + 1
              );
            }),
          )
          .toBe(true);
      }
      const scroller = page.locator('.clarity-xtable--body-wrapper');
      const horizontal = await scroller.evaluate((node) => node.scrollLeft);
      await page.evaluate(() =>
        window.nativeHost.table.value.scrollToRow('60'),
      );
      await expect(page.locator('tr[data-v-index="60"]')).toBeVisible();
      await expect
        .poll(() => scroller.evaluate((node) => node.scrollLeft))
        .toBe(horizontal);
      for (const col of [0, 29]) {
        await page.evaluate((column) => {
          window.nativeHost.table.value.scrollToCell('60', `c${column}`);
        }, col);
        await expect(
          page.locator(`tr[data-v-index="60"] td[data-v-col-key="c${col}"]`),
        ).toBeVisible();
        await expect
          .poll(() => scroller.evaluate((node) => node.scrollLeft))
          .toBe(horizontal);
      }
      await page.evaluate(() => {
        const api = window.nativeHost.table.value;
        api.scrollToCell('10', 'c5');
        api.scrollToRow('70', 'c20', { isAlignCenter: true });
      });
      const finalCell = page.locator(
        'tr[data-v-index="70"] td[data-v-col-key="c20"]',
      );
      await expect(finalCell).toHaveText('70:20');
      await expect
        .poll(() =>
          finalCell.evaluate((node) => {
            const viewport = node
              .closest('.clarity-xtable--body-wrapper')
              .getBoundingClientRect();
            const bounds = node.getBoundingClientRect();
            return Math.abs(
              (bounds.top + bounds.bottom) / 2 -
                (viewport.top + viewport.bottom) / 2,
            );
          }),
        )
        .toBeLessThan(2);
      await unmountNativeHost(page);
    });
  }
}

for (const pager of [false, true]) {
  for (const virtualScrollY of [false, true]) {
    for (const reactiveSource of [false, true]) {
      test(`public writes and history refresh formatting: pager=${pager}, virtual=${virtualScrollY}, reactive=${reactiveSource}`, async ({
        page,
      }) => {
        await openNativeHost(page);
        await page.evaluate(
          async (options) => {
            const { ref } = await import('/node_modules/.vite/deps/vue.js');
            const { ConditionalFormatPlugin } = await import(
              `${window.nativeHost.base}plugin-format/src/index.jsx`
            );
            const rows = [
              { id: 'a', qty: 0 },
              { id: 'b', qty: 50 },
              { id: 'c', qty: 100 },
            ];
            window.nativeHost.mount({
              data: options.reactiveSource ? ref(rows).value : rows,
              columns: [{ prop: 'qty', rules: [{ type: 'dataBar' }] }],
              plugins: [ConditionalFormatPlugin],
              rowSelection: true,
              highlightCurrentRow: true,
              pager: options.pager,
              virtualScrollY: options.virtualScrollY,
            });
          },
          { pager, virtualScrollY, reactiveSource },
        );

        const cells = page.locator('td[data-v-col-key="qty"]');
        const widths = () =>
          page
            .locator('.clarity-xtable--data-bar-fill')
            .evaluateAll((nodes) => nodes.map((node) => node.style.width));
        await expect(cells).toHaveText(['0', '50', '100']);
        await expect.poll(widths).toEqual(['0%', '50%', '100%']);
        await page.evaluate(() => {
          const api = window.nativeHost.table.value;
          api.setCurrentRow(api.dataSource.data[1]);
          api.updateRow(api.dataSource.data[1], { qty: 100 });
        });
        await expect(cells).toHaveText(['0', '100', '100']);
        await expect.poll(widths).toEqual(['0%', '100%', '100%']);
        await expect(
          page.locator('.clarity-xtable--row-current td[data-v-col-key="qty"]'),
        ).toHaveText('100');

        await page.evaluate(() =>
          window.nativeHost.table.value.updateDataSource('qty', 2, 200),
        );
        await expect(cells).toHaveText(['0', '100', '200']);
        await expect.poll(widths).toEqual(['0%', '50%', '100%']);
        expect(
          await page.evaluate(() => window.nativeHost.table.value.undo()),
        ).toBe(true);
        await expect(cells).toHaveText(['0', '100', '100']);
        await expect.poll(widths).toEqual(['0%', '100%', '100%']);
        expect(
          await page.evaluate(() => window.nativeHost.table.value.redo()),
        ).toBe(true);
        await expect(cells).toHaveText(['0', '100', '200']);
        await expect.poll(widths).toEqual(['0%', '50%', '100%']);
        await unmountNativeHost(page);
      });
    }
  }
}

test('off-page writes remain correct after paging, undo and redo', async ({
  page,
}) => {
  await openNativeHost(page);
  await page.evaluate(() =>
    window.nativeHost.mount({
      data: Array.from({ length: 30 }, (_, id) => ({
        id: String(id),
        qty: id,
      })),
      columns: [{ prop: 'qty' }],
      pager: true,
      pageSize: 10,
      virtualScrollY: true,
    }),
  );
  const cells = page.locator('td[data-v-col-key="qty"]');
  await expect(cells).toHaveText(
    Array.from({ length: 10 }, (_, id) => String(id)),
  );
  await page.evaluate(() => {
    const api = window.nativeHost.table.value;
    api.updateDataSource('qty', 15, 1500);
    api.page(2);
  });
  await expect(cells.nth(5)).toHaveText('1500');
  expect(await page.evaluate(() => window.nativeHost.table.value.undo())).toBe(
    true,
  );
  await expect(cells.nth(5)).toHaveText('15');
  expect(await page.evaluate(() => window.nativeHost.table.value.redo())).toBe(
    true,
  );
  await expect(cells.nth(5)).toHaveText('1500');
  await page.evaluate(() => window.nativeHost.table.value.page(1));
  await expect(cells.nth(5)).toHaveText('5');
  await page.evaluate(() => window.nativeHost.table.value.page(2));
  await expect(cells.nth(5)).toHaveText('1500');
  await unmountNativeHost(page);
});
