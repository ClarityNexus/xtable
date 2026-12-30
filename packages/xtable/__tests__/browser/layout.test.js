import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { h, ref } from 'vue';
import {
  mountTable,
  mountTableWithApi,
} from '@claritynexus/devkit/helpers/browser/mount-table';

function makeRows() {
  return [{ id: 'r1', name: '第一行' }];
}

function getColumn(container, key) {
  return container.querySelector(`col[data-v-col-key="${key}"]`);
}

function getBodyCell(container, key) {
  return container.querySelector(`td[data-v-col-key="${key}"]`);
}

function getWidth(container, key) {
  return getComputedStyle(getColumn(container, key)).width;
}

describe('表格布局', () => {
  it('设置高度、表头和滚动条选项后显示对应布局', async () => {
    const screen = await mountTable({
      props: {
        height: 300,
        minHeight: 100,
        maxHeight: 400,
        flexHeight: true,
        scrollbarAlwaysOn: true,
        reverseHorizontalScrollbar: true,
        data: makeRows(),
        columns: [{ prop: 'name', label: '名称' }],
      },
      attrs: { style: { width: '500px' } },
    });
    const grid = screen.container.querySelector('.clarity-xtable--grid');

    await expect.element(grid).toHaveClass(/clarity-xtable--flex-height/);
    await expect
      .element(grid)
      .toHaveClass(/clarity-xtable--scrollbar-always-on/);
    await expect.element(grid).toHaveClass(/clarity-xtable--scrollbar-x-top/);
    expect(grid.style.height).toBe('100%');
    expect(grid.style.minHeight).toBe('100px');
    expect(grid.style.maxHeight).toBe('400px');
    await expect.element(screen.getByRole('columnheader')).toBeVisible();

    await screen.rerender({ showHeader: false });
    await expect
      .element(screen.getByRole('columnheader'))
      .not.toBeInTheDocument();
  });

  it('按真实容器尺寸解析列宽和 CSS 变量', async () => {
    const screen = await mountTableWithApi({
      props: {
        fit: false,
        height: 200,
        data: makeRows(),
        columns: [
          {
            key: 'variable',
            prop: 'name',
            width: 'var(--test-column-width)',
            minWidth: 'var(--test-column-min)',
            maxWidth: 'var(--test-column-max)',
            fixed: 'left',
          },
          {
            key: 'fallback',
            prop: 'id',
            width: 'var(--test-missing-width, 90px)',
            fixed: 'left',
          },
          { key: 'rem', prop: 'id', width: '5rem' },
          {
            key: 'calc',
            prop: 'id',
            width: 'calc(20% + 10px)',
            minWidth: '4rem',
            maxWidth: '30%',
          },
          { key: 'tail', prop: 'id', width: 800 },
        ],
      },
      attrs: {
        style: {
          width: '600px',
          '--test-column-width': '25%',
          '--test-column-min': '100px',
          '--test-column-max': '200px',
        },
      },
    });

    const tableElement = screen.container.querySelector('.clarity-xtable');
    expect(tableElement.getBoundingClientRect().width).toBe(600);
    expect(tableElement.getBoundingClientRect().height).toBe(200);
    await expect
      .poll(() => getWidth(screen.container, 'variable'))
      .toBe('150px');
    expect(getWidth(screen.container, 'fallback')).toBe('90px');
    expect(getWidth(screen.container, 'rem')).toBe('80px');
    expect(getWidth(screen.container, 'calc')).toBe('130px');
    expect(
      getComputedStyle(getBodyCell(screen.container, 'fallback')).left,
    ).toBe('150px');

    tableElement.style.setProperty('--test-column-width', '50%');
    screen.tableRef.value.doLayout();
    await expect
      .poll(() => getWidth(screen.container, 'variable'))
      .toBe('200px');
    await expect
      .poll(
        () => getComputedStyle(getBodyCell(screen.container, 'fallback')).left,
      )
      .toBe('200px');

    tableElement.style.setProperty('--test-column-width', '10px');
    tableElement.style.setProperty('--test-column-min', '120px');
    screen.tableRef.value.doLayout();
    await expect
      .poll(() => getWidth(screen.container, 'variable'))
      .toBe('120px');
    await expect
      .poll(
        () => getComputedStyle(getBodyCell(screen.container, 'fallback')).left,
      )
      .toBe('120px');
  });

  it('表格从隐藏状态显示后重新计算相对列宽', async () => {
    const screen = await mountTableWithApi({
      props: {
        fit: false,
        data: makeRows(),
        columns: [
          { key: 'percent', prop: 'name', width: '25%', fixed: 'left' },
          { key: 'next', prop: 'id', width: 100, fixed: 'left' },
          { key: 'tail', prop: 'id', width: 800 },
        ],
      },
      attrs: { style: { display: 'none', width: '600px' } },
    });

    const tableElement = screen.container.querySelector('.clarity-xtable');
    const wrapper = tableElement.closest('.clarity-xtable');
    expect(tableElement.getBoundingClientRect().width).toBe(0);

    wrapper.style.display = '';
    await expect
      .poll(() => tableElement.getBoundingClientRect().width)
      .toBe(600);
    await expect
      .poll(() => getWidth(screen.container, 'percent'))
      .toBe('150px');
    await expect
      .poll(() => getComputedStyle(getBodyCell(screen.container, 'next')).left)
      .toBe('150px');

    wrapper.style.display = 'none';
    wrapper.style.width = '800px';
    screen.tableRef.value.doLayout();
    wrapper.style.display = '';

    await expect
      .poll(() => getWidth(screen.container, 'percent'))
      .toBe('200px');
    await expect
      .poll(() => getComputedStyle(getBodyCell(screen.container, 'next')).left)
      .toBe('200px');
  });

  it('容器变宽后按比例分配固定列和弹性列宽度', async () => {
    const screen = await mountTable({
      props: {
        fit: true,
        data: makeRows(),
        columns: [
          { key: 'fixed', prop: 'name', width: '25%', fixed: 'left' },
          {
            key: 'flex1',
            prop: 'id',
            flex: 1,
            minWidth: '10%',
            maxWidth: '50%',
          },
          { key: 'flex2', prop: 'id', flex: 2, minWidth: '10%' },
        ],
      },
      attrs: { style: { width: '600px' } },
    });

    const tableElement = screen.container.querySelector('.clarity-xtable');
    await expect.poll(() => getWidth(screen.container, 'fixed')).toBe('150px');
    await expect.poll(() => getWidth(screen.container, 'flex1')).toBe('150px');
    await expect.poll(() => getWidth(screen.container, 'flex2')).toBe('300px');

    tableElement.style.width = '800px';
    await expect.poll(() => getWidth(screen.container, 'fixed')).toBe('200px');
    await expect.poll(() => getWidth(screen.container, 'flex1')).toBe('200px');
    await expect.poll(() => getWidth(screen.container, 'flex2')).toBe('400px');
  });

  it.each([false, true])(
    '分组弹性列在容器变宽后保留调整宽度，重置后重新填充（横向虚拟滚动：%s）',
    async (virtualScrollX) => {
      const screen = await mountTableWithApi({
        props: {
          data: [
            { id: 'r1', name: '第一行', note: '备注一', actions: '操作一' },
            { id: 'r2', name: '第二行', note: '备注二', actions: '操作二' },
          ],
          virtualScrollX,
          showSummary: true,
          columns: [
            {
              label: '详情',
              children: [
                { prop: 'id', width: 100 },
                { prop: 'name', minWidth: 100, flex: 1 },
              ],
            },
            { prop: 'note', width: 120, fixed: 'right' },
            { prop: 'actions', width: 80, fixed: 'right' },
          ],
        },
        attrs: { style: { width: '600px' } },
      });

      /* 列宽和固定偏移需要读取表格各区域的真实布局样式 */
      const container = screen.container;
      const columns = () =>
        container.querySelectorAll('col[data-v-col-key="name"]');
      const header = container.querySelector('th[data-v-col-key="name"]');
      const rightHeader = container.querySelector('th[data-v-col-key="note"]');
      const tables = container.querySelectorAll('table');
      await expect.poll(() => getWidth(container, 'name')).toBe('300px');
      expect(
        container.querySelector('.clarity-xtable--header-wrapper'),
      ).toHaveClass('clarity-xtable--header-multi');
      expect(columns().length).toBeGreaterThanOrEqual(2);
      columns().forEach((col) => expect(col.style.width).toBe('300px'));
      expect(header.style.width).toBe('300px');
      expect(
        container.querySelector('td[data-v-col-key="name"]'),
      ).not.toBeNull();
      expect(rightHeader.style.right).toBe('80px');
      expect(tables.length).toBeGreaterThan(0);
      tables.forEach((table) => {
        expect(table.style.width).toBe('600px');
      });

      const nameColumn = screen.tableRef.value.getFullColumns()[0].children[1];
      screen.tableRef.value.onHeaderDragend(180, 300, nameColumn);
      await expect
        .poll(() => getColumn(container, 'name').style.width)
        .toBe('180px');
      screen.state.style = { width: '800px' };
      screen.state.stripe = true;
      await expect
        .poll(
          () =>
            container.querySelector('.clarity-xtable--body-wrapper')
              .clientWidth,
        )
        .toBe(800);
      await expect
        .poll(() => getColumn(container, 'name').style.width)
        .toBe('180px');

      screen.tableRef.value.resetColumnWidths();
      await expect
        .poll(() => getColumn(container, 'name').style.width)
        .toBe('500px');
    },
  );

  it('横向滚动后固定列仍贴住表格两侧', async () => {
    const screen = await mountTable({
      props: {
        fit: false,
        data: makeRows(),
        columns: [
          { key: 'left', prop: 'name', width: 100, fixed: 'left' },
          { key: 'middle', prop: 'id', width: 800 },
          { key: 'right', prop: 'id', width: 100, fixed: 'right' },
        ],
      },
      attrs: { style: { width: '600px' } },
    });

    const tableElement = screen.container.querySelector('.clarity-xtable');
    const body = screen.container.querySelector(
      '.clarity-xtable--body-wrapper',
    );
    const leftCell = getBodyCell(screen.container, 'left');
    const middleCell = getBodyCell(screen.container, 'middle');
    const rightCell = getBodyCell(screen.container, 'right');
    const bodyBounds = body.getBoundingClientRect();
    const initialLeft = leftCell.getBoundingClientRect().left;
    const initialMiddle = middleCell.getBoundingClientRect().left;
    const initialRight = rightCell.getBoundingClientRect().right;

    expect(Math.abs(initialLeft - bodyBounds.left)).toBeLessThan(2);
    expect(Math.abs(initialRight - bodyBounds.right)).toBeLessThan(2);

    await userEvent.wheel(body, { delta: { x: 240 } });
    await expect.poll(() => body.scrollLeft).toBeGreaterThan(0);
    await expect
      .poll(() => leftCell.getBoundingClientRect().left)
      .toBe(initialLeft);
    await expect
      .poll(() => middleCell.getBoundingClientRect().left)
      .toBeLessThan(initialMiddle);
    await expect
      .poll(() => rightCell.getBoundingClientRect().right)
      .toBe(initialRight);
    expect(tableElement.getBoundingClientRect().width).toBe(600);
  });

  it('调用布局更新后重新测量变化的单元格内容', async () => {
    const content = ref('短内容');
    const screen = await mountTableWithApi({
      props: {
        tableLayout: 'auto',
        fit: false,
        data: makeRows(),
        columns: [
          { prop: 'id', width: 100 },
          {
            key: 'content',
            label: '内容',
            render: () => h('span', content.value),
          },
        ],
      },
    });

    const contentColumn = getColumn(screen.container, 'content');
    await expect
      .poll(() => parseFloat(contentColumn.style.width))
      .toBeGreaterThan(0);
    const initialWidth = parseFloat(contentColumn.style.width);

    content.value = 'W'.repeat(40);
    await expect.element(screen.getByText('W'.repeat(40))).toBeVisible();
    expect(parseFloat(contentColumn.style.width)).toBe(initialWidth);

    screen.tableRef.value.doLayout();
    await expect
      .poll(() => parseFloat(contentColumn.style.width))
      .toBeGreaterThan(initialWidth + 100);

    const contentColumnConfig = screen.tableRef.value.getColumns()[1];
    screen.tableRef.value.onHeaderDragend(150, 400, contentColumnConfig);
    content.value = 'W'.repeat(60);
    screen.tableRef.value.doLayout();
    await expect.poll(() => contentColumn.style.width).toBe('150px');

    screen.tableRef.value.resetColumnWidths();
    await expect
      .poll(() => parseFloat(contentColumn.style.width))
      .toBeGreaterThan(400);
  });

  it('横向滚动后分组固定表头和两侧单元格保持对齐', async () => {
    const screen = await mountTable({
      props: {
        fit: false,
        data: [{ id: 'r1', a: 'A', b: 'B', tail: '末列' }],
        columns: [
          {
            key: 'fixed-group',
            label: '固定分组',
            fixed: 'left',
            children: [
              { prop: 'a', width: 90, fixed: 'left' },
              { prop: 'b', width: 110, fixed: 'left' },
            ],
          },
          ...Array.from({ length: 20 }, (_, index) => ({
            key: `middle-${index}`,
            prop: 'id',
            width: 100,
          })),
          { prop: 'tail', width: 100, fixed: 'right' },
        ],
      },
      attrs: { style: { width: '640px' } },
    });

    const body = screen.container.querySelector(
      '.clarity-xtable--body-wrapper',
    );
    const groupHeader = screen.container.querySelector(
      'th[data-v-col-key="fixed-group"]',
    );
    const firstFixedCell = getBodyCell(screen.container, 'a');
    const lastFixedCell = getBodyCell(screen.container, 'b');
    const rightHeader = screen.container.querySelector(
      'th[data-v-col-key="tail"]',
    );
    const rightCell = getBodyCell(screen.container, 'tail');
    const fixedShadows = () =>
      screen.container.querySelectorAll(
        '.clarity-xtable--header-cell-fixed-shadow-right, .clarity-xtable--body-cell-fixed-shadow-right',
      );
    const maxEdgeDifference = () => {
      const group = groupHeader.getBoundingClientRect();
      const first = firstFixedCell.getBoundingClientRect();
      const last = lastFixedCell.getBoundingClientRect();
      const tailHead = rightHeader.getBoundingClientRect();
      const tailBody = rightCell.getBoundingClientRect();

      return Math.max(
        Math.abs(group.left - first.left),
        Math.abs(group.right - last.right),
        Math.abs(group.width - 200),
        Math.abs(tailHead.right - tailBody.right),
      );
    };

    await expect.poll(() => fixedShadows().length).toBe(0);
    await userEvent.wheel(body, { delta: { x: 500 } });
    await expect.poll(() => body.scrollLeft).toBeGreaterThan(0);
    await expect
      .element(groupHeader)
      .toHaveClass(/clarity-xtable--header-cell-fixed-shadow-right/);
    await expect
      .element(lastFixedCell)
      .toHaveClass(/clarity-xtable--body-cell-fixed-shadow-right/);
    await expect.poll(maxEdgeDifference).toBeLessThan(1);

    await userEvent.wheel(body, { delta: { x: -500 } });
    await expect.poll(() => body.scrollLeft).toBe(0);
    await expect.poll(() => fixedShadows().length).toBe(0);
  });
});
