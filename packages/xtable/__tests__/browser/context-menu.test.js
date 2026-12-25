import { describe, expect, it, vi } from 'vitest';
import {
  mountTable,
  mountTableWithApi,
} from '@claritynexus/devkit/helpers/browser/mount-table';

describe('右键菜单', () => {
  it('右键单元格后显示菜单并把当前行传给菜单操作', async () => {
    const onClick = vi.fn();
    const screen = await mountTable({
      props: {
        data: [{ id: 'a', name: '产品A' }],
        columns: [{ prop: 'name', label: '名称' }],
        contextMenu: [{ key: 'inspect', label: '查看这一行', onClick }],
      },
    });
    const cell = screen.getByRole('gridcell', { name: '产品A' });

    await cell.click({ button: 'right' });
    const menuItem = screen.getByRole('menuitem', { name: '查看这一行' });
    await expect.element(menuItem).toBeVisible();
    await menuItem.click();
    expect(onClick).toHaveBeenCalledWith(
      expect.objectContaining({ row: expect.objectContaining({ id: 'a' }) }),
    );
  });

  it('调用插入行 API 后，新行出现在目标行旁边', async () => {
    const screen = await mountTableWithApi({
      props: {
        rowKey: 'id',
        data: [
          { id: 'a', name: '产品A' },
          { id: 'b', name: '产品B' },
        ],
        columns: [{ prop: 'name', label: '名称' }],
      },
    });

    screen.tableRef.value.insertRow(screen.tableRef.value.dataSource.data[1], {
      id: 'inserted',
      name: '新增产品',
    });

    await expect
      .poll(() => screen.tableRef.value.getFilteredAndSortedData().length)
      .toBe(3);
    const ids = screen.tableRef.value
      .getFilteredAndSortedData()
      .map((row) => row.id);
    expect(ids).toEqual(['a', 'inserted', 'b']);
    await expect
      .element(screen.getByRole('gridcell', { name: '新增产品' }))
      .toBeVisible();
  });
});
