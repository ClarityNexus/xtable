import { describe, expect, it } from 'vitest';
import { mountTable } from '@claritynexus/devkit/helpers/browser/mount-table';

describe('分页和选择一起使用', () => {
  it('翻页再返回后仍能看到已选中的产品', async () => {
    const screen = await mountTable({
      props: {
        pager: true,
        pageSize: 1,
        pageSizes: [1],
        rowKey: 'id',
        data: [
          { id: 'a', name: '产品A' },
          { id: 'b', name: '产品B' },
        ],
        columns: [
          { type: 'selection', width: 48 },
          { prop: 'name', label: '名称' },
        ],
      },
    });

    await screen.getByRole('checkbox').nth(1).click();
    await screen.getByRole('button', { name: '下一页' }).click();
    await expect
      .element(screen.getByRole('gridcell', { name: '产品B' }))
      .toBeVisible();
    await screen.getByRole('button', { name: '第一页' }).click();
    await expect.element(screen.getByRole('checkbox').nth(1)).toBeChecked();
  });
});
