import { test, expect } from '@playwright/test';
import {
  openNativeHost,
  unmountNativeHost,
} from '../../../../devkit/helpers/browser/native-host.mjs';

test.beforeEach(async ({ page }) => {
  await openNativeHost(page);
  await page.evaluate(async () => {
    await import(`${window.nativeHost.base}xtable/src/index.scss`);
    window.nativeHost.mount({
      data: Array.from({ length: 1000 }, (_, id) => ({
        id: String(id),
        value: `row:${id}`,
      })),
      columns: [{ prop: 'value', width: 180 }],
      height: 320,
      buffer: 400,
      virtualScrollY: true,
    });
  });
  await expect(page.locator('tr[data-v-row-key]')).not.toHaveCount(1000);
  await page.evaluate(() => window.nativeHost.table.value.scrollToRow('50'));
  await expect(page.locator('tr[data-v-index="50"]')).toBeVisible();
});

test('border-only row growth above the viewport preserves the visible anchor', async ({
  page,
}) => {
  const scroller = page.locator('.clarity-xtable--body-wrapper');
  const anchor = page.locator('tr[data-v-index="50"]');
  const measured = page.locator('tr[data-v-index="45"]');
  await expect(measured).toHaveCount(1);
  // 先让初次滚动对应的尺寸观察与窗口刷新完成。
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
  );
  const before = await anchor.evaluate((row) => ({
    top: row.getBoundingClientRect().top,
    scrollTop: row.closest('.clarity-xtable--body-wrapper').scrollTop,
  }));
  const oldHeight = await measured.evaluate(
    (row) => row.getBoundingClientRect().height,
  );
  await measured.locator('td').evaluate((cell) => {
    cell.style.borderBottom = '41px solid transparent';
  });
  await expect
    .poll(() => measured.evaluate((row) => row.getBoundingClientRect().height))
    .toBeGreaterThan(oldHeight);
  await expect
    .poll(() => scroller.evaluate((node) => node.scrollTop))
    .toBeGreaterThan(before.scrollTop);
  await expect
    .poll(() =>
      anchor.evaluate(
        (row, top) => Math.abs(row.getBoundingClientRect().top - top),
        before.top,
      ),
    )
    .toBeLessThan(1);
  await expect
    .poll(() => page.locator('tr[data-v-row-key]').count())
    .toBeLessThan(100);
  await unmountNativeHost(page);
});

test('hidden zero-size observations do not replace measured row heights', async ({
  page,
}) => {
  const table = page.locator('.clarity-xtable');
  const anchor = page.locator('tr[data-v-index="50"]');
  const before = await anchor.evaluate((row) => ({
    top: row.getBoundingClientRect().top,
    scrollTop: row.closest('.clarity-xtable--body-wrapper').scrollTop,
  }));
  await table.evaluate((node) => {
    node.style.display = 'none';
  });
  // 隐藏期间必须实际经过布局与 ResizeObserver 交付，而非同步切回。
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
  );
  await table.evaluate((node) => {
    node.style.display = '';
  });
  await expect(anchor).toBeVisible();
  await expect
    .poll(() =>
      anchor.evaluate((row) => ({
        top: Math.round(row.getBoundingClientRect().top),
        scrollTop: Math.round(
          row.closest('.clarity-xtable--body-wrapper').scrollTop,
        ),
      })),
    )
    .toEqual({
      top: Math.round(before.top),
      scrollTop: Math.round(before.scrollTop),
    });
  await unmountNativeHost(page);
});
