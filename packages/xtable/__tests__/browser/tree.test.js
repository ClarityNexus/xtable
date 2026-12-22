import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { mountTable } from '@claritynexus/devkit/helpers/browser/mount-table';

describe('树形数据', () => {
  it('展开父行后显示子行，收起后隐藏子行', async () => {
    const screen = await mountTable({
      props: {
        rowKey: 'id',
        treeProps: { children: 'children' },
        data: [
          {
            id: 'parent',
            name: '父产品',
            children: [{ id: 'child', name: '子产品' }],
          },
        ],
        columns: [{ prop: 'name', label: '名称' }],
      },
    });
    const icon = screen.container.querySelector('.clarity-xtable--expand-icon');

    await userEvent.click(icon);
    await expect
      .element(screen.getByRole('gridcell', { name: '子产品' }))
      .toBeVisible();
    await userEvent.click(icon);
    await expect
      .element(screen.getByRole('gridcell', { name: '子产品' }))
      .not.toBeInTheDocument();
  });

  it('懒加载展开时把加载到的子行显示出来', async () => {
    const screen = await mountTable({
      props: {
        rowKey: 'id',
        lazy: true,
        treeProps: { children: 'children', hasChildren: 'hasChildren' },
        data: [{ id: 'parent', name: '父产品', hasChildren: true }],
        load: async () => [{ id: 'child', name: '加载的子产品' }],
        columns: [{ prop: 'name', label: '名称' }],
      },
    });

    await userEvent.click(
      screen.container.querySelector('.clarity-xtable--expand-icon'),
    );
    await expect
      .element(screen.getByRole('gridcell', { name: '加载的子产品' }))
      .toBeVisible();
  });
});
