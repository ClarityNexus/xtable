import { describe, expect, it } from 'vitest';
import { h } from 'vue';
import { mountTable } from '@claritynexus/devkit/helpers/browser/mount-table';

describe('表格展示', () => {
  it('斑马纹、空数据和自定义插槽显示正确内容', async () => {
    const screen = await mountTable({
      props: {
        stripe: true,
        data: [
          { id: 'a', name: '产品A' },
          { id: 'b', name: '产品B' },
        ],
        columns: [{ prop: 'name', label: '名称' }],
      },
      slots: {
        header: () => h('div', { class: 'test-header' }, '表格说明'),
        append: () => h('div', { class: 'test-append' }, '表格追加内容'),
        footer: () => h('div', { class: 'test-footer' }, '表格脚注'),
        loading: () => h('div', { class: 'test-loading' }, '正在加载产品'),
        empty: () => h('div', { class: 'test-empty' }, '目前没有产品'),
      },
    });
    const rows = screen.container.querySelectorAll('tr[data-v-row-key]');

    await expect.element(screen.getByText('表格说明')).toBeVisible();
    await expect.element(screen.getByText('表格追加内容')).toBeVisible();
    await expect.element(screen.getByText('表格脚注')).toBeVisible();
    await expect.element(rows[1]).toHaveClass(/clarity-xtable--row-stripe/);
    await expect
      .poll(() => {
        const plainCell = rows[0].querySelector('td[data-v-col-key="name"]');
        const stripedCell = rows[1].querySelector('td[data-v-col-key="name"]');

        return (
          getComputedStyle(plainCell).backgroundColor !==
          getComputedStyle(stripedCell).backgroundColor
        );
      })
      .toBe(true);
    await screen.rerender({ showHeader: false });
    await expect
      .element(screen.getByRole('columnheader'))
      .not.toBeInTheDocument();
    await screen.rerender({ showHeader: true, data: [] });
    await expect.element(screen.getByText('目前没有产品')).toBeVisible();
    await screen.rerender({
      data: [{ id: 'c', name: '产品C' }],
      loading: true,
    });
    await expect.element(screen.getByText('正在加载产品')).toBeVisible();
    await screen.rerender({ loading: false });
    await expect
      .element(screen.getByText('正在加载产品'))
      .not.toBeInTheDocument();
  });

  it('按行列设置样式后只影响对应位置', async () => {
    const screen = await mountTable({
      props: {
        data: [
          { id: 'a', name: '产品A', category: '数码' },
          { id: 'b', name: '产品B', category: '家具' },
        ],
        rowClassName: ({ rowIndex }) =>
          rowIndex === 1 ? 'custom-row' : '',
        rowStyle: ({ rowIndex }) =>
          rowIndex === 1 ? { backgroundColor: 'red' } : null,
        cellClassName: ({ rowIndex, columnIndex }) =>
          rowIndex === 1 && columnIndex === 1 ? 'custom-cell' : '',
        cellStyle: ({ rowIndex, columnIndex }) =>
          rowIndex === 1 && columnIndex === 1 ? { color: 'blue' } : null,
        columns: [
          { prop: 'name', label: '名称' },
          { prop: 'category', label: '品类' },
        ],
      },
    });
    const rows = screen.container.querySelectorAll('tr[data-v-row-key]');
    const targetCell = rows[1].querySelector('td[data-v-col-key="category"]');

    expect(rows[0].classList.contains('custom-row')).toBe(false);
    expect(rows[1].classList.contains('custom-row')).toBe(true);
    expect(rows[1].style.backgroundColor).toBe('red');
    expect(targetCell.classList.contains('custom-cell')).toBe(true);
    expect(targetCell.style.color).toBe('blue');
    expect(
      rows[1]
        .querySelector('td[data-v-col-key="name"]')
        .classList.contains('custom-cell'),
    ).toBe(false);
  });
});
