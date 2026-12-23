import { describe, expect, it, vi } from 'vitest';
import { mountTable } from '@claritynexus/devkit/helpers/browser/mount-table';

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
});
