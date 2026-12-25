import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import {
  mountTable,
  mountTableWithApi,
} from '@claritynexus/devkit/helpers/browser/mount-table';

function mountEventTable(props = {}) {
  return mountTable({
    props: {
      rowKey: 'id',
      pager: false,
      data: [
        { id: 'a', name: '产品A' },
        { id: 'b', name: '产品B' },
      ],
      columns: [{ prop: 'name', label: '名称' }],
      ...props,
    },
  });
}

describe('表格事件', () => {
  it('点击单元格后通知对应的行和单元格', async () => {
    const onRowClick = vi.fn();
    const onCellClick = vi.fn();
    const screen = await mountEventTable({ onRowClick, onCellClick });

    await screen.getByRole('gridcell', { name: '产品A' }).click();

    expect(onRowClick).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'a' }),
      expect.objectContaining({ prop: 'name' }),
      expect.any(MouseEvent),
    );
    expect(onCellClick).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'a' }),
      expect.objectContaining({ prop: 'name' }),
      expect.any(HTMLTableCellElement),
      expect.any(MouseEvent),
    );
  });

  it('鼠标移到一行后显示悬停效果，离开后恢复原样', async () => {
    const screen = await mountEventTable();
    const row = screen.container.querySelector('tr[data-v-row-key="a"]');

    await userEvent.hover(row);
    await expect.element(row).toHaveClass(/clarity-xtable--row-hover/);

    await userEvent.unhover(row);
    await expect.element(row).not.toHaveClass(/clarity-xtable--row-hover/);
  });

  it('表格外传入的属性会落到表格根节点', async () => {
    const screen = await mountEventTable({ 'data-test': 'event-table' });

    await expect
      .element(screen.container.querySelector('.clarity-xtable'))
      .toHaveAttribute('data-test', 'event-table');
  });

  it('设置当前行后只高亮目标行', async () => {
    const screen = await mountTableWithApi({
      props: {
        rowKey: 'id',
        highlightCurrentRow: true,
        data: [
          { id: 'a', name: '产品A' },
          { id: 'b', name: '产品B' },
        ],
        currentRowKey: 'a',
        columns: [{ prop: 'name', label: '名称' }],
      },
    });

    await expect
      .element(screen.container.querySelector('tr[data-v-row-key="a"]'))
      .toHaveClass(/clarity-xtable--row-current/);
    await expect
      .element(screen.container.querySelector('tr[data-v-row-key="b"]'))
      .not.toHaveClass(/clarity-xtable--row-current/);
  });
});
