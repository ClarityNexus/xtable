import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { getTargetRowAndCell } from '../../../src/utils/scroll.js';
import { mountTableWithApi } from '@claritynexus/devkit/helpers/browser/mount-table';

describe('分组和虚拟滚动一起使用', () => {
  it('滚动到分组中的目标行时忽略粘性分组行副本', async () => {
    const screen = await mountTableWithApi({
      props: {
        data: Array.from({ length: 100 }, (_, id) => ({
          id: String(id),
          group: 'A',
          value: id,
        })),
        rowKey: 'id',
        columns: [
          { prop: 'group', width: 120, label: '分组' },
          { prop: 'value', width: 120, label: '数值' },
        ],
        groupBy: 'group',
        pager: false,
        height: 360,
        virtualScrollY: true,
      },
      attrs: { style: { width: '420px' } },
    });

    const scroller = screen.container.querySelector(
      '.clarity-xtable--body-wrapper',
    );
    await userEvent.wheel(scroller, { delta: { y: 40 } });
    await expect.poll(() => scroller.scrollTop).toBeGreaterThan(0);
    screen.tableRef.value.scrollToRow('50');
    const target = () =>
      screen.container.querySelector(
        'tr[data-v-row-key="50"] td[data-v-col-key="value"]',
      );

    await expect.poll(() => target()?.textContent.trim()).toBe('50');
    await expect(
      screen.container.querySelector('.clarity-xtable--group-sticky table'),
    ).toBeVisible();
    await expect(
      screen.container.querySelector('.clarity-xtable--group-sticky'),
    ).toHaveStyle({ height: '0px' });
    await expect
      .poll(() => {
        const cell = target();
        const viewport = screen.container
          .querySelector('.clarity-xtable--body-wrapper')
          .getBoundingClientRect();
        const bounds = cell.getBoundingClientRect();

        return bounds.top >= viewport.top && bounds.bottom <= viewport.bottom;
      })
      .toBe(true);

    const rows = [
      ...screen.container.querySelectorAll(
        '.clarity-xtable--body-inner tr[data-v-index]',
      ),
    ];
    const targetRow = rows.find((row) => row.dataset.vRowKey === '50');
    const { targetRow: locatedRow, targetCell } = getTargetRowAndCell({
      tableElement: screen.container.querySelector('.clarity-xtable'),
      rowIndex: Number(targetRow.dataset.vIndex),
      columnIndex: 1,
      columnKey: 'value',
      startY: Number(rows[0].dataset.vIndex),
      isVirtualScrollX: false,
      startX: 0,
    });

    expect({
      row: locatedRow?.dataset.vRowKey,
      text: targetCell?.textContent,
    }).toEqual({ row: '50', text: '50' });
  });
});
