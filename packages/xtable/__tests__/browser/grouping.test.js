import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { mountTable } from '@claritynexus/devkit/helpers/browser/mount-table';
import { getCells } from './helpers/table-locators';

describe('行分组', () => {
  it('收起分组后隐藏产品行，展开后恢复产品行', async () => {
    const screen = await mountTable({
      props: {
        data: [
          { id: 'a', name: '产品A', category: '数码' },
          { id: 'b', name: '产品B', category: '数码' },
          { id: 'c', name: '产品C', category: '家具' },
        ],
        groupBy: { key: 'category', defaultExpandAll: true },
        columns: [
          { prop: 'name', label: '名称' },
          { prop: 'category', label: '品类' },
        ],
      },
    });

    expect(getCells(screen.container, 'name')).toHaveLength(3);
    await userEvent.click(
      screen.container.querySelector(
        '.clarity-xtable--row-group .clarity-xtable--expand-icon',
      ),
    );
    await expect.poll(() => getCells(screen.container, 'name').length).toBe(1);
    await userEvent.click(
      screen.container.querySelector(
        '.clarity-xtable--row-group .clarity-xtable--expand-icon',
      ),
    );
    await expect.poll(() => getCells(screen.container, 'name').length).toBe(3);
  });
});
