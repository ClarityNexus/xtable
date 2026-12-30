import { describe, expect, it, vi } from 'vitest';
import { h } from 'vue';
import { userEvent } from 'vitest/browser';
import { mountTable } from '@claritynexus/devkit/helpers/browser/mount-table';

describe('表格展示', () => {
  it.each([
    ['default', 'small', 28, 28],
    ['default', 'default', 44, 44],
    ['default', 'large', 56, 56],
    ['spreadsheet', 'small', 20, 24],
    ['spreadsheet', 'default', 22, 24],
    ['spreadsheet', 'large', 24, 24],
  ])(
    '%s 主题的 %s 尺寸显示对应行高',
    async (theme, size, rowHeight, headerHeight) => {
      const screen = await mountTable({
        props: {
          theme,
          size,
          rowKey: 'id',
          pager: false,
          data: [{ id: 'a', name: '产品A', category: '数码' }],
          groupBy: { key: 'category', defaultExpandAll: true },
          columns: [{ prop: 'name', label: '名称' }],
        },
      });
      const table = screen.container.querySelector('.clarity-xtable');
      const header = screen.container.querySelector(
        '.clarity-xtable--header-wrapper',
      );
      const row = screen.container.querySelector('tr[data-v-row-key="a"]');
      const group = screen.container.querySelector(
        '.clarity-xtable--row-group',
      );

      const styles = getComputedStyle(table);
      expect(
        styles.getPropertyValue('--clarity-xtable-row-height').trim(),
      ).toBe(`${rowHeight}px`);
      expect(
        styles.getPropertyValue('--clarity-xtable-header-cell-height').trim(),
      ).toBe(`${headerHeight}px`);
      expect(
        styles.getPropertyValue('--clarity-xtable-group-row-height').trim(),
      ).toBe(`${rowHeight}px`);
      expect(getComputedStyle(row).minHeight).toBe(`${rowHeight}px`);
      expect(getComputedStyle(group).minHeight).toBe(`${rowHeight}px`);

      /* 原生表格的行高是下限，内容可以撑高实际布局 */
      await expect
        .poll(() => row.getBoundingClientRect().height)
        .toBeGreaterThanOrEqual(rowHeight);
      await expect
        .poll(() => group.getBoundingClientRect().height)
        .toBeGreaterThanOrEqual(rowHeight);
      await expect
        .poll(() => header.getBoundingClientRect().height)
        .toBeGreaterThanOrEqual(headerHeight);
    },
  );

  it.each([
    ['default', 0.5],
    ['spreadsheet', 1],
  ])('%s 主题的列宽调整线居中并使用对应高度', async (theme, ratio) => {
    const screen = await mountTable({
      props: {
        theme,
        pager: false,
        data: [{ id: 'a', name: '产品A' }],
        columns: [{ prop: 'name', label: '名称' }],
      },
    });
    const handle = screen.container.querySelector(
      '.clarity-xtable--column-resize-handle',
    );

    /* 伪元素没有 DOM 节点，通过计算样式和变换计算实际位置 */
    await expect
      .poll(() => {
        const height = handle.getBoundingClientRect().height;
        const line = getComputedStyle(handle, '::after');
        const lineHeight = parseFloat(line.height);
        const top = parseFloat(line.top) + new DOMMatrix(line.transform).m42;

        return [lineHeight / height, (top + lineHeight / 2) / height];
      })
      .toEqual([ratio, 0.5]);
  });

  it.each(['default', 'spreadsheet'])(
    '%s 主题的多级表头调整线铺满各自手柄',
    async (theme) => {
      const screen = await mountTable({
        props: {
          theme,
          pager: false,
          data: [{ id: 'a', name: '产品A', model: 'M1' }],
          columns: [
            {
              label: '产品信息',
              children: [
                { prop: 'name', label: '名称' },
                { prop: 'model', label: '型号' },
              ],
            },
          ],
        },
      });
      const handles = screen.container.querySelectorAll(
        '.clarity-xtable--header-multi .clarity-xtable--column-resize-handle',
      );

      expect(handles.length).toBeGreaterThan(0);
      /* 多级表头中每条伪元素都应从手柄顶部延伸到底部 */
      for (const handle of handles) {
        await expect
          .poll(() => {
            const line = getComputedStyle(handle, '::after');
            return [
              parseFloat(line.top),
              parseFloat(line.height),
              handle.getBoundingClientRect().height,
              line.transform,
            ];
          })
          .toEqual([
            0,
            handle.getBoundingClientRect().height,
            handle.getBoundingClientRect().height,
            'none',
          ]);
      }
    },
  );

  it('覆盖样式变量后表头边框、排序图标、分组悬停和单元格尺寸同步变化', async () => {
    const screen = await mountTable({
      props: {
        theme: 'spreadsheet',
        pager: false,
        bordered: true,
        data: [{ id: 'a', name: '产品A', category: '数码' }],
        groupBy: { key: 'category', defaultExpandAll: true },
        columns: [
          {
            prop: 'name',
            label: '名称',
            sortable: true,
            render: ({ row }) => h('span', row.name),
          },
        ],
      },
    });
    const table = screen.container.querySelector('.clarity-xtable');
    const header = screen.container.querySelector(
      '.clarity-xtable--header-wrapper',
    );
    const headerCell = screen.container.querySelector(
      'th[data-v-col-key="name"]',
    );
    const cell = screen.container.querySelector(
      'tr:not(.clarity-xtable--row-group) td[data-v-col-key="name"]',
    );
    const content = cell.querySelector('.clarity-xtable--cell-content');
    const groupCell = screen.container.querySelector(
      '.clarity-xtable--body-cell-group',
    );

    table.style.setProperty(
      '--clarity-xtable-header-bottom-border',
      '3px solid rgb(12, 34, 56)',
    );
    table.style.setProperty(
      '--clarity-xtable-header-active-icon-color',
      'rgb(45, 67, 89)',
    );
    table.style.setProperty(
      '--clarity-xtable-group-hover-bg',
      'rgb(78, 90, 123)',
    );
    table.style.setProperty('--clarity-xtable-cell-line-height', '19px');
    table.style.setProperty('--clarity-xtable-editor-height', '30px');

    expect(getComputedStyle(header).borderBottomWidth).toBe('3px');
    expect(getComputedStyle(header).borderBottomColor).toBe('rgb(12, 34, 56)');
    expect(getComputedStyle(headerCell).lineHeight).toBe('19px');
    expect(getComputedStyle(cell).lineHeight).toBe('19px');
    /* 验证编辑区变量对实际内容高度的影响 */
    await expect.poll(() => content.getBoundingClientRect().height).toBe(30);
    await userEvent.hover(groupCell);
    await expect
      .poll(() => getComputedStyle(groupCell).backgroundColor)
      .toBe('rgb(78, 90, 123)');
    await userEvent.click(
      headerCell.querySelector('.clarity-xtable--sort-icon'),
    );
    const activeArrow = headerCell.querySelector(
      '.clarity-xtable--sort-arrow-active',
    );
    await expect
      .poll(() => getComputedStyle(activeArrow).color)
      .toBe('rgb(45, 67, 89)');
  });

  it('切换主题和尺寸后根节点与分页器保持对应样式', async () => {
    const screen = await mountTable({
      props: {
        theme: 'spreadsheet',
        size: 'small',
        pager: true,
        paginateSinglePage: true,
        data: [{ id: 'a', name: '产品A' }],
        columns: [{ prop: 'name', label: '名称' }],
      },
    });
    const table = screen.container.querySelector('.clarity-xtable');

    await expect
      .element(table)
      .toHaveAttribute('data-clarity-theme', 'spreadsheet');
    await expect.element(table).toHaveClass(/clarity-xtable--small/);
    await expect
      .element(screen.container.querySelector('.clarity-pager'))
      .toHaveClass(/clarity-pager--small/);

    await screen.rerender({ theme: 'default', size: 'large' });
    await expect
      .element(table)
      .toHaveAttribute('data-clarity-theme', 'default');
    await expect.element(table).toHaveClass(/clarity-xtable--large/);
    await expect
      .element(screen.container.querySelector('.clarity-pager'))
      .toHaveClass(/clarity-pager--large/);
  });

  it('斑马纹、空数据和自定义插槽显示正确内容', async () => {
    const screen = await mountTable({
      props: {
        bordered: true,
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
    await expect
      .element(screen.container.querySelector('.clarity-xtable--grid'))
      .toHaveClass(/clarity-xtable--bordered/);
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
    const data = [
      { id: 'a', name: '产品A', category: '数码' },
      { id: 'b', name: '产品B', category: '家具' },
    ];
    const headerRowClassName = vi.fn(() => 'custom-header-row');
    const headerCellClassName = vi.fn(() => 'custom-header-cell');
    const cellClassName = vi.fn(({ row, column }) =>
      column.prop === 'name' ? `cell-${row.id}` : '',
    );
    const cellStyle = vi.fn(({ column }) =>
      column.prop === 'name' ? { color: 'red' } : null,
    );
    const screen = await mountTable({
      props: {
        data,
        rowKey: 'id',
        rowClassName: ({ rowIndex }) => (rowIndex === 1 ? 'custom-row' : ''),
        rowStyle: ({ rowIndex }) =>
          rowIndex === 1 ? { backgroundColor: 'red' } : null,
        headerRowClassName,
        headerRowStyle: () => ({ borderBottom: '2px solid red' }),
        headerCellClassName,
        headerCellStyle: () => ({ color: 'green' }),
        columns: [
          { prop: 'name', label: '名称' },
          { prop: 'category', label: '品类' },
        ],
      },
    });
    const rows = screen.container.querySelectorAll('tr[data-v-row-key]');
    const targetCell = rows[1].querySelector('td[data-v-col-key="category"]');
    const headerRow = screen.container.querySelector('thead tr');
    const headerCell = screen.container.querySelector('thead th');

    await screen.rerender({
      cellClassName: ({ rowIndex, columnIndex }) =>
        rowIndex === 1 && columnIndex === 1 ? 'custom-cell' : '',
      cellStyle: ({ rowIndex, columnIndex }) =>
        rowIndex === 1 && columnIndex === 1 ? { color: 'blue' } : null,
    });
    expect(rows[0].classList.contains('custom-row')).toBe(false);
    expect(rows[1].classList.contains('custom-row')).toBe(true);
    expect(rows[1].style.backgroundColor).toBe('red');
    await expect.element(targetCell).toHaveClass('custom-cell');
    await expect.poll(() => targetCell.style.color).toBe('blue');
    expect(headerRow.classList.contains('custom-header-row')).toBe(true);
    expect(headerRow.style.borderBottom).toContain('2px solid red');
    expect(headerCell.classList.contains('custom-header-cell')).toBe(true);
    expect(headerCell.style.color).toBe('green');
    expect(headerRowClassName).toHaveBeenCalledWith({ rowIndex: 0 });
    for (const [columnIndex, prop] of ['name', 'category'].entries()) {
      expect(headerCellClassName).toHaveBeenCalledWith({
        row: [
          expect.objectContaining({ prop: 'name' }),
          expect.objectContaining({ prop: 'category' }),
        ],
        column: expect.objectContaining({ prop }),
        rowIndex: 0,
        columnIndex,
      });
      await expect
        .element(screen.container.querySelector(`th[data-v-col-key="${prop}"]`))
        .toHaveClass('custom-header-cell');
    }
    expect(
      rows[1]
        .querySelector('td[data-v-col-key="name"]')
        .classList.contains('custom-cell'),
    ).toBe(false);

    await screen.rerender({ cellClassName, cellStyle });
    const nameCells = Array.from(rows, (row) =>
      row.querySelector('td[data-v-col-key="name"]'),
    );

    for (const [index, cell] of nameCells.entries()) {
      await expect.element(cell).toHaveClass(`cell-${index === 0 ? 'a' : 'b'}`);
      await expect.poll(() => cell.style.color).toBe('red');
      expect(getComputedStyle(cell).color).toBe('rgb(255, 0, 0)');
    }
    for (const callback of [cellStyle, cellClassName]) {
      for (const [rowIndex, row] of data.entries()) {
        for (const [columnIndex, prop] of ['name', 'category'].entries()) {
          expect(callback).toHaveBeenCalledWith({
            row,
            column: expect.objectContaining({ prop }),
            rowIndex,
            columnIndex,
          });
        }
      }
    }
    cellStyle.mockClear();
    cellClassName.mockClear();
    await screen.rerender({ cellStyle: null, cellClassName: '' });
    for (const [index, cell] of nameCells.entries()) {
      await expect
        .element(cell)
        .not.toHaveClass(`cell-${index === 0 ? 'a' : 'b'}`);
      await expect.poll(() => cell.style.color).toBe('');
    }
    expect(cellStyle).not.toHaveBeenCalled();
    expect(cellClassName).not.toHaveBeenCalled();
  });
});
