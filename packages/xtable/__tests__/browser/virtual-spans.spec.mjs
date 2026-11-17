import { test, expect } from '@playwright/test';
import {
  openNativeHost,
  unmountNativeHost,
} from '../../../../devkit/helpers/browser/native-host.mjs';

for (const axis of ['row', 'column']) {
  test(`virtual merge fragments retain owners across ${axis} scroll boundaries`, async ({
    page,
  }) => {
    await openNativeHost(page);
    await page.evaluate(async (axis) => {
      await import(`${window.nativeHost.base}xtable/src/index.scss`);
      window.nativeHost.mount({
        data: Array.from({ length: 200 }, (_, id) =>
          Object.fromEntries([
            ['id', String(id)],
            ...Array.from({ length: 60 }, (_, i) => [
              `c${i}`,
              `owner:${id}:${i}`,
            ]),
          ]),
        ),
        columns: Array.from({ length: 60 }, (_, i) => ({
          prop: `c${i}`,
          width: 100,
          fixed: i === 0 ? 'left' : i === 59 ? 'right' : undefined,
        })),
        height: 320,
        buffer: 0,
        columnBuffer: 0,
        virtualScrollY: true,
        virtualScrollX: true,
        spanMethod: ({ rowIndex, columnIndex }) => {
          if (axis === 'row' && columnIndex === 1) {
            if (rowIndex === 0) return [100, 1];
            if (rowIndex < 100) return [0, 0];
          }
          if (axis === 'column') {
            if (columnIndex === 1) return [1, 40];
            if (columnIndex > 1 && columnIndex <= 40) return [0, 0];
          }
          return [1, 1];
        },
      });
    }, axis);
    const body = page.locator('.clarity-xtable--body-inner');
    await page.evaluate(
      (axis) =>
        window.nativeHost.table.value.scrollToCell(
          '50',
          axis === 'row' ? 'c1' : 'c25',
        ),
      axis,
    );
    if (axis === 'column') {
      await page.locator('.clarity-xtable--body-wrapper').evaluate((node) => {
        node.scrollLeft = 2400;
      });
    }
    const owner = body.locator(
      `td[data-v-owner-row-key="${axis === 'row' ? '0' : '50'}"][data-v-col-key="c1"]`,
    );
    await expect(owner).toHaveText(`owner:${axis === 'row' ? '0' : '50'}:1`);
    await expect
      .poll(() =>
        owner.evaluate((cell) => {
          const bounds = cell.getBoundingClientRect();
          const viewport = cell
            .closest('.clarity-xtable--body-wrapper')
            .getBoundingClientRect();
          return (
            bounds.bottom > viewport.top &&
            bounds.top < viewport.bottom &&
            bounds.right > viewport.left + 100
          );
        }),
      )
      .toBe(true);
    await expect(
      body.locator('tr[data-v-row-key="50"] td[data-v-col-key="c59"]'),
    ).toHaveText('owner:50:59');
    await expect
      .poll(() => body.locator('tr[data-v-row-key]').count())
      .toBeLessThan(30);
    await expect
      .poll(() =>
        body.locator('tr[data-v-row-key]').first().locator('td').count(),
      )
      .toBeLessThan(30);
    await unmountNativeHost(page);
  });
}

for (const virtualY of [false, true]) {
  test(`virtual spans keep full column indexes on scroll round trips: requestedVirtualY=${virtualY}`, async ({
    page,
  }) => {
    await openNativeHost(page);
    await page.evaluate(async (virtualY) => {
      await import(`${window.nativeHost.base}xtable/src/index.scss`);
      window.nativeHost.mount({
        data: Array.from({ length: 100 }, (_, id) =>
          Object.fromEntries([
            ['id', String(id)],
            ...Array.from({ length: 40 }, (_, i) => [`c${i}`, `${id}:${i}`]),
          ]),
        ),
        columns: Array.from({ length: 40 }, (_, i) => ({
          prop: `c${i}`,
          width: 100,
          fixed: i === 0 ? 'left' : i === 39 ? 'right' : undefined,
        })),
        height: 320,
        virtualScrollX: true,
        virtualScrollY: virtualY,
        spanMethod: ({ columnIndex }) =>
          columnIndex === 25 ? [1, 2] : columnIndex === 26 ? [0, 0] : [1, 1],
      });
    }, virtualY);
    const body = page.locator('.clarity-xtable--body-inner');
    for (const id of ['50', '0', '99', '50']) {
      await page.evaluate(
        (id) => window.nativeHost.table.value.scrollToCell(id, 'c25'),
        id,
      );
      const row = body.locator(`tr[data-v-row-key="${id}"]`);
      await expect(row.locator('td[data-v-col-key="c25"]')).toHaveAttribute(
        'colspan',
        '2',
      );
      await expect(row.locator('td[data-v-col-key="c26"]')).toHaveCount(0);
      await expect(row.locator('td[data-v-col-key="c0"]')).toHaveText(
        `${id}:0`,
      );
      await expect(row.locator('td[data-v-col-key="c39"]')).toHaveText(
        `${id}:39`,
      );
      await page.evaluate(
        (id) => window.nativeHost.table.value.scrollToCell(id, 'c3'),
        id,
      );
      await expect(row.locator('td[data-v-col-key="c3"]')).toHaveText(
        `${id}:3`,
      );
    }
    await unmountNativeHost(page);
  });
}

test('row span windows preserve logical spans on scroll round trips', async ({
  page,
}) => {
  await openNativeHost(page);
  await page.evaluate(async () => {
    await import(`${window.nativeHost.base}xtable/src/index.scss`);
    window.nativeHost.mount({
      data: Array.from({ length: 120 }, (_, id) => ({
        id: String(id),
        value: `value:${id}`,
      })),
      columns: [
        { prop: 'id', width: 100, fixed: 'left' },
        { prop: 'value', width: 180 },
      ],
      height: 320,
      virtualScrollY: true,
      spanMethod: ({ column, rowIndex }) =>
        column.prop === 'value'
          ? rowIndex % 5 === 0
            ? [5, 1]
            : [0, 0]
          : [1, 1],
    });
  });
  const body = page.locator('.clarity-xtable--body-inner');
  for (const id of ['0', '50', '100', '115', '0']) {
    await page.evaluate(
      (id) => window.nativeHost.table.value.scrollToRow(id),
      id,
    );
    const owner = body.locator(
      `tr[data-v-row-key="${id}"] td[data-v-col-key="value"]`,
    );
    await expect(owner).toHaveText(`value:${id}`);
    await expect(owner).toHaveAttribute('aria-rowspan', '5');
    await expect
      .poll(() => body.locator('tr[data-v-row-key]').count())
      .toBeLessThan(30);
    await expect(
      body.locator(
        `tr[data-v-row-key="${Number(id) + 1}"] td[data-v-col-key="value"]`,
      ),
    ).toHaveCount(0);
  }
  await unmountNativeHost(page);
});

test('large two-axis merges keep DOM bounded and do not reevaluate rules on scroll', async ({
  page,
}) => {
  await openNativeHost(page);
  await page.evaluate(async () => {
    await import(`${window.nativeHost.base}xtable/src/index.scss`);
    window.mergeCalls = 0;
    window.nativeHost.mount({
      data: Array.from({ length: 10000 }, (_, id) => ({
        id: String(id),
        value: `owner:${id}`,
      })),
      columns: Array.from({ length: 200 }, (_, i) => ({
        key: `c${i}`,
        prop: 'value',
        width: 100,
        fixed: i === 0 ? 'left' : i === 199 ? 'right' : undefined,
      })),
      height: 320,
      buffer: 0,
      columnBuffer: 0,
      virtualized: true,
      spanMethod: ({ rowIndex, columnIndex }) => {
        window.mergeCalls += 1;
        return columnIndex === 1 && rowIndex % 1000 === 0
          ? [1000, 150]
          : [1, 1];
      },
    });
  });
  const initialCalls = await page.evaluate(() => window.mergeCalls);
  const body = page.locator('.clarity-xtable--body-inner');
  for (const row of [500, 4500, 9500, 500]) {
    await page.evaluate(
      (row) => window.nativeHost.table.value.scrollToCell(String(row), 'c100'),
      row,
    );
    const owner = body.locator(
      `td[data-v-owner-row-key="${Math.floor(row / 1000) * 1000}"][data-v-col-key="c1"]`,
    );
    await expect(owner).toHaveText(`owner:${Math.floor(row / 1000) * 1000}`);
    await expect(owner).toHaveAttribute('aria-rowspan', '1000');
    await expect(owner).toHaveAttribute('aria-colspan', '150');
    await expect
      .poll(() => body.locator('tr[data-v-row-key]').count())
      .toBeLessThan(30);
    await expect.poll(() => body.locator('td').count()).toBeLessThan(600);
    expect(await page.evaluate(() => window.mergeCalls)).toBe(initialCalls);
  }
  await unmountNativeHost(page);
});

test('offscreen merge owners receive click context selection and keyboard editing', async ({
  page,
}) => {
  await openNativeHost(page);
  await page.evaluate(async () => {
    await import(`${window.nativeHost.base}xtable/src/index.scss`);
    const { RangePlugin } = await import(
      `${window.nativeHost.base}plugin-range/src/index.js`
    );
    const { h, nextTick } = await import('/node_modules/.vite/deps/vue.js');
    const Editor = {
      props: ['modelValue'],
      emits: ['update:modelValue'],
      setup:
        (props, { emit }) =>
        () =>
          h('input', {
            value: props.modelValue,
            onInput: (event) => emit('update:modelValue', event.target.value),
          }),
    };
    window.mergeEvents = [];
    window.nativeHost.mount({
      data: Array.from({ length: 200 }, (_, id) => ({
        id: String(id),
        value: `owner:${id}`,
      })),
      columns: Array.from({ length: 60 }, (_, i) => ({
        key: `c${i}`,
        prop: 'value',
        width: 100,
        component: () => Editor,
      })),
      height: 320,
      buffer: 0,
      columnBuffer: 0,
      virtualScrollY: true,
      virtualScrollX: true,
      cellFocus: true,
      editable: 'DBLCLICK',
      plugins: [RangePlugin],
      rangeSelection: true,
      onCellClick: (row, col) =>
        window.mergeEvents.push(['click', row.id, col.key]),
      onCellContextmenu: (row, col) =>
        window.mergeEvents.push(['context', row.id, col.key]),
      spanMethod: ({ rowIndex, columnIndex }) =>
        rowIndex === 0 && columnIndex === 1 ? [100, 40] : [1, 1],
    });
    await nextTick();
    window.nativeHost.table.value.scrollToCell('50', 'c25');
  });
  const owner = page.locator(
    '.clarity-xtable--body-inner td[data-v-owner-row-key="0"][data-v-col-key="c1"]',
  );
  await expect(owner).toHaveText('owner:0');
  await owner.click();
  expect(await page.evaluate(() => window.mergeEvents.at(-1))).toEqual([
    'click',
    '0',
    'c1',
  ]);
  expect(
    await page.evaluate(() => window.nativeHost.table.value.getSelectionBox()),
  ).toMatchObject({ rowStart: 0, columnStart: 1 });
  await expect(page.locator('.clarity-xtable--selection-frame')).toBeVisible();
  await owner.click({ button: 'right' });
  expect(await page.evaluate(() => window.mergeEvents.at(-1))).toEqual([
    'context',
    '0',
    'c1',
  ]);
  await page.keyboard.press('Escape');
  await owner.focus();
  await page.keyboard.press('Enter');
  const editor = owner.locator('input');
  await expect(editor).toBeFocused();
  await editor.fill('edited owner');
  await editor.press('Tab');
  await expect
    .poll(() =>
      page.evaluate(
        () => window.nativeHost.table.value.getFilteredAndSortedData()[0].value,
      ),
    )
    .toBe('edited owner');
  expect(
    await page.evaluate(
      () => window.nativeHost.table.value.getFilteredAndSortedData()[50].value,
    ),
  ).toBe('owner:50');
  await unmountNativeHost(page);
});

test('frozen merge fragments share cached rules but stay clipped to frozen rows', async ({
  page,
}) => {
  await openNativeHost(page);
  await page.evaluate(async () => {
    await import(`${window.nativeHost.base}xtable/src/index.scss`);
    window.mergeCalls = 0;
    window.nativeHost.mount({
      data: Array.from({ length: 200 }, (_, id) => ({
        id: String(id),
        value: `owner:${id}`,
      })),
      columns: [
        { prop: 'id', width: 100 },
        { prop: 'value', width: 180 },
      ],
      height: 320,
      buffer: 0,
      virtualScrollY: true,
      spanMethod: ({ rowIndex, columnIndex }) => {
        window.mergeCalls += 1;
        return rowIndex === 0 && columnIndex === 1 ? [100, 1] : [1, 1];
      },
    });
  });
  await expect(
    page.locator('.clarity-xtable--body-inner tr[data-v-row-key="0"]'),
  ).toBeVisible();
  await page.evaluate(() => {
    window.nativeHost.table.value.freezeRows(1);
    window.nativeHost.table.value.scrollToRow('50');
  });
  // freezeRows(1) 冻结到索引 1（共 2 行）；合并 owner 在 key=0
  const frozen = page.locator(
    '.clarity-xtable--body-table tbody tr.clarity-xtable--row-frozen[data-v-row-key="0"]',
  );
  await expect(frozen).toBeVisible();
  await expect(
    page.locator(
      '.clarity-xtable--body-table tbody tr.clarity-xtable--row-frozen',
    ),
  ).toHaveCount(2);
  await expect(frozen.locator('td[data-v-col-key="value"]')).toHaveCount(1);
  await expect(frozen.locator('td[data-v-col-key="value"]')).toHaveText(
    'owner:0',
  );
  await expect(frozen.locator('td[data-v-col-key="value"]')).toHaveAttribute(
    'rowspan',
    '2',
  );
  await expect(frozen.locator('td[data-v-col-key="value"]')).toHaveAttribute(
    'aria-rowspan',
    '100',
  );
  const calls = await page.evaluate(() => window.mergeCalls);
  await page.evaluate(() => window.nativeHost.table.value.scrollToRow('80'));
  await expect(
    page.locator('.clarity-xtable--body-inner tr[data-v-row-key="80"]'),
  ).toBeAttached();
  expect(await page.evaluate(() => window.mergeCalls)).toBe(calls);
  await unmountNativeHost(page);
});

test('fixed boundary fragments retain geometry and one keyboard tab stop', async ({
  page,
}) => {
  await openNativeHost(page);
  await page.evaluate(async () => {
    await import(`${window.nativeHost.base}xtable/src/index.scss`);
    window.nativeHost.mount({
      data: [{ id: '0', value: 'shared owner' }],
      columns: Array.from({ length: 30 }, (_, i) => ({
        key: `c${i}`,
        prop: 'value',
        width: 80,
        fixed: i === 0 ? 'left' : i === 29 ? 'right' : undefined,
      })),
      height: 320,
      columnBuffer: 0,
      virtualScrollX: true,
      cellFocus: true,
      spanMethod: ({ columnIndex }) => (columnIndex === 0 ? [1, 30] : [1, 1]),
    });
    window.nativeHost.table.value.scrollToCell('0', 'c15');
  });
  const body = page.locator('.clarity-xtable--body-inner');
  await expect(body.locator('td[data-v-owner-row-key]')).toHaveCount(3);
  const left = body.locator('.clarity-xtable--body-cell-fixed-left');
  const right = body.locator('.clarity-xtable--body-cell-fixed-right');
  await expect
    .poll(() =>
      left.evaluate((cell) =>
        Math.abs(
          cell.getBoundingClientRect().left -
            cell
              .closest('.clarity-xtable--body-wrapper')
              .getBoundingClientRect().left,
        ),
      ),
    )
    .toBeLessThan(2);
  await expect
    .poll(() =>
      right.evaluate((cell) =>
        Math.abs(
          cell.getBoundingClientRect().right -
            cell
              .closest('.clarity-xtable--body-wrapper')
              .getBoundingClientRect().right,
        ),
      ),
    )
    .toBeLessThan(2);
  await right.focus();
  await expect(body.locator('td[tabindex="0"]')).toHaveCount(1);
  await unmountNativeHost(page);
});
