import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { mountTable } from '@claritynexus/devkit/helpers/browser/mount-table';

describe('键盘操作', () => {
  it('用方向键、Home 和 End 在单元格之间移动焦点', async () => {
    const screen = await mountTable({
      props: {
        cellFocus: true,
        data: [
          { id: 'a', name: '产品A', category: '数码' },
          { id: 'b', name: '产品B', category: '家具' },
        ],
        columns: [
          { prop: 'name', label: '名称' },
          { prop: 'category', label: '品类' },
        ],
      },
    });
    const first = screen.getByRole('gridcell', { name: '产品A' });
    const categoryCells = screen.container.querySelectorAll(
      'td[data-v-col-key="category"]',
    );
    const secondRowName = screen.container.querySelector(
      'tbody tr[data-v-index="1"] td[data-v-col-key="name"]',
    );

    await first.click();
    await userEvent.keyboard('{ArrowRight}');
    await expect
      .poll(() =>
        categoryCells[0].classList.contains(
          'clarity-xtable--body-cell-focused',
        ),
      )
      .toBe(true);

    await userEvent.keyboard('{ArrowDown}');
    await expect
      .poll(() =>
        categoryCells[1].classList.contains(
          'clarity-xtable--body-cell-focused',
        ),
      )
      .toBe(true);

    await userEvent.keyboard('{Home}');
    await expect
      .poll(() =>
        secondRowName.classList.contains('clarity-xtable--body-cell-focused'),
      )
      .toBe(true);

    await userEvent.keyboard('{End}');
    await expect
      .poll(() =>
        categoryCells[1].classList.contains(
          'clarity-xtable--body-cell-focused',
        ),
      )
      .toBe(true);
  });

  it('按 Tab 到行尾后从下一行行首继续', async () => {
    const screen = await mountTable({
      props: {
        cellFocus: true,
        data: [
          { id: 'a', name: '产品A', category: '数码' },
          { id: 'b', name: '产品B', category: '家具' },
        ],
        columns: [
          { prop: 'name', label: '名称' },
          { prop: 'category', label: '品类' },
        ],
      },
    });
    const first = screen.getByRole('gridcell', { name: '产品A' });
    const next = screen.container.querySelector(
      'tbody tr[data-v-index="1"] td[data-v-col-key="name"]',
    );

    await first.click();
    await userEvent.keyboard('{ArrowRight}');
    await userEvent.keyboard('{Tab}');
    await expect
      .poll(() => next.classList.contains('clarity-xtable--body-cell-focused'))
      .toBe(true);
  });

  it('按 Ctrl/Command+End 和 Ctrl/Command+Home 定位表格末尾和开头', async () => {
    const rows = Array.from({ length: 12 }, (_, index) => ({
      id: String(index),
      name: `产品${index + 1}`,
      category: `品类${index + 1}`,
    }));
    const screen = await mountTable({
      props: {
        cellFocus: true,
        height: 180,
        pageSize: 20,
        virtualized: false,
        data: rows,
        columns: [
          { prop: 'name', label: '名称' },
          { prop: 'category', label: '品类' },
        ],
      },
    });
    const first = screen.getByRole('gridcell', { name: '产品1' });
    const scroller = screen.container.querySelector(
      '.clarity-xtable--body-wrapper',
    );
    const lastCell = screen.getByRole('gridcell', { name: '品类12' });
    const firstCell = screen.getByRole('gridcell', { name: '产品1' });

    await first.click();
    await userEvent.keyboard('{ControlOrMeta>}{End}{/ControlOrMeta}');
    await expect
      .element(lastCell)
      .toHaveClass('clarity-xtable--body-cell-focused');
    await expect.poll(() => scroller.scrollTop).toBeGreaterThan(0);

    await userEvent.keyboard('{ControlOrMeta>}{Home}{/ControlOrMeta}');
    await expect
      .element(firstCell)
      .toHaveClass('clarity-xtable--body-cell-focused');
    await expect.poll(() => scroller.scrollTop).toBe(0);
  });

  it('按 Enter 后让当前行进入编辑', async () => {
    const screen = await mountTable({
      props: {
        cellFocus: true,
        editable: 'CLICK',
        data: [{ id: 'a', name: '产品A' }],
        columns: [{ prop: 'name', label: '名称' }],
      },
    });
    const cell = screen.getByRole('gridcell', { name: '产品A' });
    const row = screen.container.querySelector('tbody tr');

    await cell.click();
    await userEvent.keyboard('{Enter}');
    await expect
      .poll(() => row.classList.contains('clarity-xtable--row-editable'))
      .toBe(true);
  });

  it('按空格勾选当前行', async () => {
    const screen = await mountTable({
      props: {
        rowSelection: true,
        data: [{ id: 'a', name: '产品A' }],
        columns: [
          { type: 'selection', width: 48 },
          { prop: 'name', label: '名称' },
        ],
      },
    });
    const cell = screen.container.querySelector(
      'tbody td[data-v-col-key="name"]',
    );
    const checkbox = screen.getByRole('checkbox').nth(1);

    cell.focus();
    await userEvent.keyboard(' ');
    await expect.element(checkbox).toBeChecked();
  });

  it('关闭键盘操作后方向键不移动焦点', async () => {
    const screen = await mountTable({
      props: {
        keyboard: false,
        cellFocus: true,
        data: [{ id: 'a', name: '产品A', category: '数码' }],
        columns: [
          { prop: 'name', label: '名称' },
          { prop: 'category', label: '品类' },
        ],
      },
    });
    const first = screen.getByRole('gridcell', { name: '产品A' });

    await first.click();
    const activeElement = document.activeElement;
    await userEvent.keyboard('{ArrowRight}');

    await expect
      .element(
        screen.container.querySelector('.clarity-xtable--body-cell-focused'),
      )
      .not.toBeInTheDocument();
    expect(document.activeElement).toBe(activeElement);
  });
});
