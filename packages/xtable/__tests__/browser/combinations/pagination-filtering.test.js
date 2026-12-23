import { describe, expect, it } from 'vitest';
import { mountTableWithApi } from '@claritynexus/devkit/helpers/browser/mount-table';
import { getCells } from '../helpers/table-locators';

describe('分页和筛选一起使用', () => {
  it('筛选后页码回到第一页并显示符合条件的产品', async () => {
    const screen = await mountTableWithApi({
      props: {
        pager: true,
        pageSize: 1,
        pageSizes: [1],
        data: [
          { id: 'a', name: '产品A', category: '数码' },
          { id: 'b', name: '产品B', category: '家具' },
          { id: 'c', name: '产品C', category: '数码' },
        ],
        columns: [
          { prop: 'name', label: '名称' },
          { prop: 'category', label: '品类' },
        ],
      },
    });

    await screen.getByRole('button', { name: '下一页' }).click();
    screen.state.filterOptionValues = { category: ['数码'] };
    screen.state.paginationBehaviorOnFilter = 'first';
    await expect
      .poll(() =>
        getCells(screen.container, 'name').map((cell) =>
          cell.textContent.trim(),
        ),
      )
      .toEqual(['产品A']);
  });
});
