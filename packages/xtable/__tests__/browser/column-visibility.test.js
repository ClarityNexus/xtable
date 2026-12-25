import { describe, expect, it } from 'vitest';
import { mountTable } from '@claritynexus/devkit/helpers/browser/mount-table';

describe('列显示和隐藏', () => {
  it('通过右键菜单隐藏列后可以从菜单恢复', async () => {
    const screen = await mountTable({
      props: {
        data: [{ id: 'a', name: '产品A', model: 'M-1000' }],
        columns: [
          { prop: 'name', label: '名称' },
          { prop: 'model', label: '型号' },
        ],
      },
    });

    await screen
      .getByRole('gridcell', { name: 'M-1000' })
      .click({ button: 'right' });
    await screen.getByRole('menuitem', { name: '隐藏此列' }).click();
    await expect
      .element(screen.getByRole('columnheader', { name: '型号' }))
      .not.toBeInTheDocument();
    await expect
      .element(screen.container.querySelector('td[data-v-col-key="model"]'))
      .not.toBeInTheDocument();
    await screen
      .getByRole('gridcell', { name: '产品A' })
      .click({ button: 'right' });
    await screen.getByRole('menuitem', { name: '显示【型号】' }).click();
    await expect
      .element(screen.getByRole('gridcell', { name: 'M-1000' }))
      .toBeVisible();
  });
});
