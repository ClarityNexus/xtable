import { describe, expect, it } from 'vitest';
import { mountTableWithApi } from '@claritynexus/devkit/helpers/browser/mount-table';

describe('分页和编辑历史一起使用', () => {
  it('修改当前页以外的数据后翻页、撤销和重做仍显示正确内容', async () => {
    const screen = await mountTableWithApi({
      props: {
        data: Array.from({ length: 30 }, (_, id) => ({
          id: String(id),
          qty: id,
        })),
        columns: [{ prop: 'qty', label: '数量' }],
        rowKey: 'id',
        pager: true,
        pageSize: 10,
        virtualScrollY: true,
      },
    });
    const cells = () =>
      screen.container.querySelectorAll('td[data-v-col-key="qty"]');

    await expect
      .poll(() => Array.from(cells(), (cell) => cell.textContent.trim()))
      .toEqual(Array.from({ length: 10 }, (_, id) => String(id)));

    const api = screen.tableRef.value;
    api.updateDataSource('qty', 15, 1500);
    api.page(2);
    await expect.poll(() => cells()[5]?.textContent.trim()).toBe('1500');

    expect(api.undo()).toBe(true);
    await expect.poll(() => cells()[5]?.textContent.trim()).toBe('15');
    expect(api.redo()).toBe(true);
    await expect.poll(() => cells()[5]?.textContent.trim()).toBe('1500');

    api.page(1);
    await expect.poll(() => cells()[5]?.textContent.trim()).toBe('5');
    api.page(2);
    await expect.poll(() => cells()[5]?.textContent.trim()).toBe('1500');
  });
});
