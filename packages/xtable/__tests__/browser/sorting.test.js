import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { mountTableWithApi } from '@claritynexus/devkit/helpers/browser/mount-table';
import { getCells } from './helpers/table-locators';

describe('表格排序', () => {
  it('点击表头和调用排序 API 后按对应方向排列', async () => {
    const screen = await mountTableWithApi({
      props: {
        data: [
          { id: 'a', name: '产品A', quantity: 8 },
          { id: 'b', name: '产品B', quantity: 2 },
          { id: 'c', name: '产品C', quantity: 5 },
        ],
        columns: [
          { prop: 'name', label: '名称' },
          { prop: 'quantity', label: '销量', sortable: true },
        ],
      },
    });

    await userEvent.click(
      screen.container.querySelector(
        'th[data-v-col-key="quantity"] .clarity-xtable--sort-icon',
      ),
    );
    await expect
      .poll(() =>
        getCells(screen.container, 'quantity').map((cell) =>
          cell.textContent.trim(),
        ),
      )
      .toEqual(['2', '5', '8']);
    await expect
      .element(screen.container.querySelector('th[data-v-col-key="quantity"]'))
      .toHaveAttribute('aria-sort', 'ascending');

    await screen.tableRef.value.sort('quantity', 'descending');
    await expect
      .poll(() =>
        getCells(screen.container, 'quantity').map((cell) =>
          cell.textContent.trim(),
        ),
      )
      .toEqual(['8', '5', '2']);
  });
});
