import { describe, expect, it } from 'vitest';
import { mountTableWithApi } from '@claritynexus/devkit/helpers/browser/mount-table';

describe('分页和单元格合并一起使用', () => {
  it.each([false, true])(
    '虚拟滚动为 %s 时合并范围不会跨页',
    async (virtualScrollY) => {
      const screen = await mountTableWithApi({
        props: {
          data: Array.from({ length: 12 }, (_, id) => ({
            id: String(id),
            value: id,
          })),
          rowKey: 'id',
          columns: [
            { prop: 'id', width: 80, fixed: 'left' },
            { prop: 'value', width: 120 },
          ],
          pager: true,
          pageSize: 5,
          height: 360,
          virtualScrollY,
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
        },
      });

      for (const pageNumber of [1, 2, 3, 1]) {
        screen.tableRef.value.page(pageNumber);
        const firstId = (pageNumber - 1) * 5;
        const firstCell = () =>
          screen.container.querySelector(
            `tr[data-v-row-key="${firstId}"] td[data-v-col-key="value"]`,
          );
        const coveredCell = () =>
          screen.container.querySelector(
            `tr[data-v-row-key="${firstId + 1}"] td[data-v-col-key="value"]`,
          );

        await expect.poll(() => firstCell()?.getAttribute('rowspan')).toBe('2');
        await expect.poll(coveredCell).toBeNull();
        await expect
          .poll(
            () =>
              screen.container.querySelectorAll('td[data-v-col-key="id"]')
                .length,
          )
          .toBe(pageNumber === 3 ? 2 : 5);

        if (pageNumber !== 3) {
          await expect
            .element(
              screen.container.querySelector(
                `tr[data-v-row-key="${firstId + 4}"] td[data-v-col-key="value"]`,
              ),
            )
            .toHaveAttribute('rowspan', '1');
        }
      }
    },
  );
});
