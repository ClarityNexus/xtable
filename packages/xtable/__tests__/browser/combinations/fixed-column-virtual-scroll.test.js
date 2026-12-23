import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { mountTableWithApi } from '@claritynexus/devkit/helpers/browser/mount-table';

const virtualScrollCases = [
  { virtualScrollX: false, virtualScrollY: true },
  { virtualScrollX: true, virtualScrollY: false },
  { virtualScrollX: true, virtualScrollY: true },
];

// 挂载固定左右列和 12 个数据列，用于检查虚拟滚动下的定位结果
async function mountFixedTable({ virtualScrollX, virtualScrollY }) {
  return mountTableWithApi({
    props: {
      height: 360,
      size: 'large',
      pager: false,
      virtualScrollX,
      virtualScrollY,
      rowKey: 'id',
      data: Array.from({ length: 14 }, (_, id) => ({
        id: String(id),
        ...Object.fromEntries(
          Array.from({ length: 12 }, (_, col) => [
            `c${col}`,
            `${id}:${col}`,
          ]),
        ),
      })),
      columns: Array.from({ length: 12 }, (_, col) => ({
        prop: `c${col}`,
        width: 180,
        fixed: col === 0 ? 'left' : col === 11 ? 'right' : false,
      })),
    },
    attrs: { style: { width: '720px' } },
  });
}

// 滚动一次让表格完成首屏虚拟化初始化
async function initializeVirtualScroll(scroller) {
  await userEvent.wheel(scroller, { delta: { y: 40 } });
  await expect.poll(() => scroller.scrollTop).toBeGreaterThan(0);
}

// 检查目标单元格是否完整露在左右固定列之间
function isCellBetweenFixedColumns(cell, scroller) {
  const bounds = cell.getBoundingClientRect();
  const row = cell.parentElement;
  const viewport = scroller.getBoundingClientRect();
  const left = row.querySelector('.clarity-xtable--body-cell-fixed-left');
  const right = row.querySelector('.clarity-xtable--body-cell-fixed-right');

  return (
    bounds.left >= (left?.getBoundingClientRect().right ?? viewport.left) - 1 &&
    bounds.right <=
      (right?.getBoundingClientRect().left ?? viewport.right) + 1 &&
    bounds.top >= viewport.top - 1 &&
    bounds.bottom <= viewport.bottom + 1
  );
}

describe('固定列和双向虚拟滚动一起使用', () => {
  it.each(virtualScrollCases)(
    '定位 c9 和 c10 后仍完整显示在固定列之间，横向 $virtualScrollX，纵向 $virtualScrollY',
    async ({ virtualScrollX, virtualScrollY }) => {
      const screen = await mountFixedTable({
        virtualScrollX,
        virtualScrollY,
      });
      const scroller = screen.container.querySelector(
        '.clarity-xtable--body-wrapper',
      );
      await initializeVirtualScroll(scroller);

      for (const col of [9, 10]) {
        screen.tableRef.value.scrollToCell('12', `c${col}`);
        const cell = () =>
          screen.container.querySelector(
            `tr[data-v-index="12"] td[data-v-col-key="c${col}"]`,
          );

        await expect.poll(() => cell()?.textContent.trim()).toBe(`12:${col}`);
        await expect.poll(() => isCellBetweenFixedColumns(cell(), scroller)).toBe(
          true,
        );
      }
    },
  );

  it('未启用横向虚拟滚动时定位 c5 不会被左固定列遮挡', async () => {
    const screen = await mountFixedTable({
      virtualScrollX: false,
      virtualScrollY: true,
    });
    const scroller = screen.container.querySelector(
      '.clarity-xtable--body-wrapper',
    );
    await initializeVirtualScroll(scroller);

    screen.tableRef.value.scrollToCell('12', 'c9');
    await expect
      .poll(() =>
        screen.container.querySelector(
          'tr[data-v-index="12"] td[data-v-col-key="c9"]',
        )?.textContent.trim(),
      )
      .toBe('12:9');
    screen.tableRef.value.scrollToCell('12', 'c5');
    const cell = () =>
      screen.container.querySelector(
        'tr[data-v-index="12"] td[data-v-col-key="c5"]',
      );

    await expect.poll(() => cell()?.textContent.trim()).toBe('12:5');
    await expect.poll(() => isCellBetweenFixedColumns(cell(), scroller)).toBe(
      true,
    );
  });

  for (const virtualScrollY of [false, true]) {
    // 从 c9 调回 c5 后，当前 c5 左边界为 x=0，被左固定列遮住
    // 预期 c5 左边界不小于左固定列右边界，依据 c5 是未固定的数据列
    it.fails(
      `横向虚拟滚动调回 c5 时避开左固定列，纵向虚拟滚动为 ${virtualScrollY}`,
      async () => {
        const screen = await mountFixedTable({
          virtualScrollX: true,
          virtualScrollY,
        });
        const scroller = screen.container.querySelector(
          '.clarity-xtable--body-wrapper',
        );
        await initializeVirtualScroll(scroller);

        screen.tableRef.value.scrollToCell('12', 'c9');
        await expect
          .poll(() =>
            screen.container.querySelector(
              'tr[data-v-index="12"] td[data-v-col-key="c9"]',
            )?.textContent.trim(),
          )
          .toBe('12:9');
        screen.tableRef.value.scrollToCell('12', 'c5');
        const cell = () =>
          screen.container.querySelector(
            'tr[data-v-index="12"] td[data-v-col-key="c5"]',
          );

        await expect.poll(() => cell()?.textContent.trim()).toBe('12:5');
        await expect
          .poll(() => isCellBetweenFixedColumns(cell(), scroller))
          .toBe(true);
      },
    );
  }

  it.each(
    virtualScrollCases.filter(
      ({ virtualScrollX, virtualScrollY }) =>
        !virtualScrollX || virtualScrollY,
    ),
  )(
    'scrollToRow 能把指定行放进视口，横向 $virtualScrollX，纵向 $virtualScrollY',
    async ({ virtualScrollX, virtualScrollY }) => {
      const screen = await mountFixedTable({
        virtualScrollX,
        virtualScrollY,
      });
      const scroller = screen.container.querySelector(
        '.clarity-xtable--body-wrapper',
      );
      await initializeVirtualScroll(scroller);

      screen.tableRef.value.scrollToCell('2', 'c9');
      await expect
        .poll(() =>
          screen.container.querySelector(
            'tr[data-v-index="2"] td[data-v-col-key="c9"]',
          )?.textContent.trim(),
        )
        .toBe('2:9');
      const horizontal = scroller.scrollLeft;

      screen.tableRef.value.scrollToRow('12');
      await expect
        .poll(() =>
          screen.container.querySelector('tr[data-v-index="12"]') !== null,
        )
        .toBe(true);
      await expect
        .poll(() => {
          const row = screen.container.querySelector('tr[data-v-index="12"]');
          const bounds = row.getBoundingClientRect();
          const viewport = scroller.getBoundingClientRect();

          return (
            bounds.top >= viewport.top - 1 &&
            bounds.bottom <= viewport.bottom + 1
          );
        })
        .toBe(true);
      await expect.poll(() => scroller.scrollLeft).toBe(horizontal);
    },
  );

  // 横向虚拟滚动下不传列定位时，当前 c9 位置会让 scrollToRow 找不到目标行单元格
  // 预期 scrollToRow('12') 将第 12 行滚进视口，依据公开 API 的行定位语义
  it.fails('横向虚拟滚动时 scrollToRow 能滚到第 12 行', async () => {
    const screen = await mountFixedTable({
      virtualScrollX: true,
      virtualScrollY: false,
    });
    const scroller = screen.container.querySelector(
      '.clarity-xtable--body-wrapper',
    );
    await initializeVirtualScroll(scroller);

    screen.tableRef.value.scrollToCell('2', 'c9');
    await expect
      .poll(() =>
        screen.container.querySelector(
          'tr[data-v-index="2"] td[data-v-col-key="c9"]',
        )?.textContent.trim(),
      )
      .toBe('2:9');
    const horizontal = scroller.scrollLeft;
    screen.tableRef.value.scrollToRow('12');
    await expect.poll(() => scroller.scrollLeft).toBe(horizontal);
    await expect
      .poll(() => {
        const row = screen.container.querySelector('tr[data-v-index="12"]');
        const bounds = row.getBoundingClientRect();
        const viewport = scroller.getBoundingClientRect();

        return (
          bounds.top >= viewport.top - 1 && bounds.bottom <= viewport.bottom + 1
        );
      })
      .toBe(true);
  });

  it.each(virtualScrollCases)(
    '定位到固定列后横向位置不变，横向 $virtualScrollX，纵向 $virtualScrollY',
    async ({ virtualScrollX, virtualScrollY }) => {
      const screen = await mountFixedTable({
        virtualScrollX,
        virtualScrollY,
      });
      const scroller = screen.container.querySelector(
        '.clarity-xtable--body-wrapper',
      );
      await initializeVirtualScroll(scroller);

      screen.tableRef.value.scrollToCell('2', 'c9');
      await expect
        .poll(() =>
          screen.container.querySelector(
            'tr[data-v-index="2"] td[data-v-col-key="c9"]',
          )?.textContent.trim(),
        )
        .toBe('2:9');
      const horizontal = scroller.scrollLeft;

      for (const col of [0, 11]) {
        screen.tableRef.value.scrollToCell('12', `c${col}`);
        await expect
          .poll(() =>
            screen.container.querySelector(
              `tr[data-v-index="12"] td[data-v-col-key="c${col}"]`,
            )?.textContent.trim(),
          )
          .toBe(`12:${col}`);
        await expect
          .poll(() => {
            const cell = screen.container.querySelector(
              `tr[data-v-index="12"] td[data-v-col-key="c${col}"]`,
            );
            const bounds = cell.getBoundingClientRect();
            const viewport = scroller.getBoundingClientRect();

            return (
              bounds.left >= viewport.left - 1 &&
              bounds.right <= viewport.right + 1 &&
              bounds.top >= viewport.top - 1 &&
              bounds.bottom <= viewport.bottom + 1
            );
          })
          .toBe(true);
        await expect.poll(() => scroller.scrollLeft).toBe(horizontal);
      }
    },
  );

  it.each(virtualScrollCases)(
    'scrollToRow 居中显示目标行，横向 $virtualScrollX，纵向 $virtualScrollY',
    async ({ virtualScrollX, virtualScrollY }) => {
      const screen = await mountFixedTable({
        virtualScrollX,
        virtualScrollY,
      });
      const scroller = screen.container.querySelector(
        '.clarity-xtable--body-wrapper',
      );
      await initializeVirtualScroll(scroller);

      screen.tableRef.value.scrollToCell('2', 'c5');
      await expect
        .poll(() =>
          screen.container.querySelector(
            'tr[data-v-index="2"] td[data-v-col-key="c5"]',
          )?.textContent.trim(),
        )
        .toBe('2:5');
      screen.tableRef.value.scrollToRow('9', 'c9', {
        isAlignCenter: true,
      });
      const cell = () =>
        screen.container.querySelector(
          'tr[data-v-index="9"] td[data-v-col-key="c9"]',
        );

      await expect.poll(() => cell()?.textContent.trim()).toBe('9:9');
      await expect
        .poll(() => {
          const viewport = scroller.getBoundingClientRect();
          const bounds = cell().getBoundingClientRect();

          return Math.abs(
            (bounds.top + bounds.bottom) / 2 -
              (viewport.top + viewport.bottom) / 2,
          );
        })
        .toBeLessThan(2);
    },
  );
});
