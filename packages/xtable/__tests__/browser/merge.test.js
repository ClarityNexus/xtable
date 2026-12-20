import { h } from 'vue';
import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { RangePlugin } from '@claritynexus/plugin-range';
import { mountTable, mountTableWithApi } from './helpers/mount-table';

// 生成每个单元格内容都能识别行列位置的数据
function makeMergeRows(rowCount, columnCount) {
  return Array.from({ length: rowCount }, (_, rowIndex) => ({
    id: String(rowIndex),
    ...Object.fromEntries(
      Array.from({ length: columnCount }, (_, columnIndex) => [
        `c${columnIndex}`,
        `owner:${rowIndex}:${columnIndex}`,
      ]),
    ),
  }));
}

// 创建带左右固定列的虚拟合并测试列
function makeMergeColumns(columnCount) {
  return Array.from({ length: columnCount }, (_, columnIndex) => ({
    prop: `c${columnIndex}`,
    width: 100,
    fixed:
      columnIndex === 0
        ? 'left'
        : columnIndex === columnCount - 1
          ? 'right'
          : undefined,
  }));
}

describe('单元格合并', () => {
  it('相同内容的首列合并两行并隐藏被合并的单元格', async () => {
    const screen = await mountTable({
      props: {
        data: [
          { id: 'a', category: '数码', name: '产品A' },
          { id: 'b', category: '数码', name: '产品B' },
        ],
        columns: [
          { prop: 'category', label: '品类' },
          { prop: 'name', label: '名称' },
        ],
        spanMethod: ({ rowIndex, columnIndex }) =>
          columnIndex === 0 ? (rowIndex === 0 ? [2, 1] : [0, 0]) : [1, 1],
      },
    });
    const categoryCells = screen.container.querySelectorAll(
      'td[data-v-col-key="category"]',
    );

    await expect.element(categoryCells[0]).toHaveAttribute('rowspan', '2');
    await expect.element(categoryCells[1]).not.toBeInTheDocument();
  });

  it('横向合并后占据两列并从下一列边界结束', async () => {
    const screen = await mountTable({
      props: {
        fit: false,
        data: [{ id: 'a', category: '数码', name: '产品A', model: 'M-1000' }],
        columns: [
          { prop: 'category', label: '品类', width: 100 },
          { prop: 'name', label: '名称', width: 120 },
          { prop: 'model', label: '型号', width: 100 },
        ],
        spanMethod: ({ columnIndex }) => {
          if (columnIndex === 0) return [1, 2];
          if (columnIndex === 1) return [0, 0];
          return [1, 1];
        },
      },
      attrs: { style: { width: '320px' } },
    });
    const mergedCell = screen.container.querySelector(
      'td[data-v-col-key="category"]',
    );
    const nextColumnCell = screen.container.querySelector(
      'td[data-v-col-key="model"]',
    );

    await expect.element(mergedCell).toHaveAttribute('colspan', '2');
    await expect
      .element(screen.container.querySelector('td[data-v-col-key="name"]'))
      .not.toBeInTheDocument();
    expect(
      Math.abs(
        mergedCell.getBoundingClientRect().right -
          nextColumnCell.getBoundingClientRect().left,
      ),
    ).toBeLessThanOrEqual(1);
  });

  it.each([
    ['纵向', 'row'],
    ['横向', 'column'],
  ])('滚入%s合并区域后仍显示原单元格和固定边界', async (_, axis) => {
    const screen = await mountTableWithApi({
      props: {
        fit: false,
        height: 240,
        buffer: 0,
        columnBuffer: 0,
        virtualScrollX: true,
        virtualScrollY: true,
        pager: false,
        rowKey: 'id',
        data: makeMergeRows(80, 20),
        columns: makeMergeColumns(20),
        spanMethod: ({ rowIndex, columnIndex }) => {
          if (axis === 'row' && columnIndex === 1) {
            if (rowIndex === 0) return [40, 1];
            if (rowIndex < 40) return [0, 0];
          }
          if (axis === 'column') {
            if (columnIndex === 1) return [1, 12];
            if (columnIndex > 1 && columnIndex <= 12) return [0, 0];
          }
          return [1, 1];
        },
      },
      attrs: { style: { width: '720px' } },
    });
    const body = screen.container.querySelector(
      '.clarity-xtable--body-wrapper',
    );
    const bodyInner = screen.container.querySelector(
      '.clarity-xtable--body-inner',
    );

    await userEvent.wheel(body, { delta: { x: 80, y: 80 } });
    await expect.poll(() => body.scrollTop).toBeGreaterThan(0);
    await expect.poll(() => body.scrollLeft).toBeGreaterThan(0);
    screen.tableRef.value.scrollToCell('20', axis === 'row' ? 'c1' : 'c8');

    const ownerRowKey = axis === 'row' ? '0' : '20';
    const owner = () =>
      bodyInner.querySelector(
        `td[data-v-owner-row-key="${ownerRowKey}"][data-v-col-key="c1"]`,
      );
    await expect
      .poll(() => owner()?.textContent.trim())
      .toBe(`owner:${ownerRowKey}:1`);
    await expect
      .poll(() => {
        const cell = owner();
        const bounds = cell.getBoundingClientRect();
        const viewport = body.getBoundingClientRect();

        return (
          bounds.bottom > viewport.top &&
          bounds.top < viewport.bottom &&
          bounds.right > viewport.left + 100
        );
      })
      .toBe(true);
    await expect
      .poll(() =>
        bodyInner
          .querySelector('tr[data-v-row-key="20"] td[data-v-col-key="c19"]')
          ?.textContent.trim(),
      )
      .toBe('owner:20:19');
    await expect
      .poll(() => bodyInner.querySelectorAll('tr[data-v-row-key]').length)
      .toBeLessThan(30);
    await expect
      .poll(() => bodyInner.querySelectorAll('td').length)
      .toBeLessThan(600);
  });

  it.each([false, true])(
    '横向虚拟滚动往返后保留合并列索引，纵向虚拟滚动为 %s',
    async (virtualScrollY) => {
      const screen = await mountTableWithApi({
        props: {
          fit: false,
          height: 240,
          virtualScrollX: true,
          virtualScrollY,
          pager: false,
          rowKey: 'id',
          data: makeMergeRows(40, 20),
          columns: makeMergeColumns(20),
          spanMethod: ({ columnIndex }) =>
            columnIndex === 13 ? [1, 2] : columnIndex === 14 ? [0, 0] : [1, 1],
        },
        attrs: { style: { width: '600px' } },
      });
      const body = screen.container.querySelector(
        '.clarity-xtable--body-wrapper',
      );
      const bodyInner = screen.container.querySelector(
        '.clarity-xtable--body-inner',
      );

      await userEvent.wheel(body, { delta: { x: 80, y: 40 } });
      await expect.poll(() => body.scrollLeft).toBeGreaterThan(0);

      for (const id of ['20', '0', '39', '20']) {
        screen.tableRef.value.scrollToCell(id, 'c13');
        const row = () => bodyInner.querySelector(`tr[data-v-row-key="${id}"]`);
        await expect
          .poll(() => row()?.querySelector('td[data-v-col-key="c13"]'))
          .toHaveAttribute('colspan', '2');
        await expect
          .poll(
            () => row()?.querySelectorAll('td[data-v-col-key="c14"]').length,
          )
          .toBe(0);
        await expect
          .poll(() =>
            row()?.querySelector('td[data-v-col-key="c0"]')?.textContent.trim(),
          )
          .toBe(`owner:${id}:0`);
        await expect
          .poll(() =>
            row()
              ?.querySelector('td[data-v-col-key="c19"]')
              ?.textContent.trim(),
          )
          .toBe(`owner:${id}:19`);

        screen.tableRef.value.scrollToCell(id, 'c3');
        await expect
          .poll(() =>
            row()?.querySelector('td[data-v-col-key="c3"]')?.textContent.trim(),
          )
          .toBe(`owner:${id}:3`);
      }
    },
  );

  it('双向虚拟滚动经过大范围合并时限制节点数量并复用合并规则', async () => {
    let mergeCalls = 0;
    const screen = await mountTableWithApi({
      props: {
        fit: false,
        height: 240,
        buffer: 0,
        columnBuffer: 0,
        virtualScrollX: true,
        virtualScrollY: true,
        pager: false,
        rowKey: 'id',
        data: makeMergeRows(120, 30),
        columns: makeMergeColumns(30),
        spanMethod: ({ rowIndex, columnIndex }) => {
          mergeCalls += 1;
          if (rowIndex === 0 && columnIndex === 1) return [40, 12];
          if (rowIndex < 40 && columnIndex > 1 && columnIndex <= 12) {
            return [0, 0];
          }
          if (rowIndex > 0 && rowIndex < 40 && columnIndex === 1) {
            return [0, 0];
          }
          return [1, 1];
        },
      },
      attrs: { style: { width: '600px' } },
    });
    const body = screen.container.querySelector(
      '.clarity-xtable--body-wrapper',
    );
    const bodyInner = screen.container.querySelector(
      '.clarity-xtable--body-inner',
    );

    await userEvent.wheel(body, { delta: { x: 80, y: 80 } });
    await expect.poll(() => body.scrollTop).toBeGreaterThan(0);
    await expect.poll(() => body.scrollLeft).toBeGreaterThan(0);
    screen.tableRef.value.scrollToCell('20', 'c8');

    const owner = () =>
      bodyInner.querySelector(
        'td[data-v-owner-row-key="0"][data-v-col-key="c1"]',
      );
    await expect.poll(() => owner()?.textContent.trim()).toBe('owner:0:1');
    await expect.poll(() => owner()?.getAttribute('aria-rowspan')).toBe('40');
    await expect.poll(() => owner()?.getAttribute('aria-colspan')).toBe('12');
    await expect
      .poll(() => bodyInner.querySelectorAll('tr[data-v-row-key]').length)
      .toBeLessThan(30);
    await expect
      .poll(() => bodyInner.querySelectorAll('td').length)
      .toBeLessThan(600);
    const callsAfterMergeRendered = mergeCalls;

    for (const [rowKey, columnKey] of [
      ['70', 'c20'],
      ['110', 'c25'],
      ['20', 'c8'],
    ]) {
      screen.tableRef.value.scrollToCell(rowKey, columnKey);
      await expect
        .poll(() => bodyInner.querySelector(`tr[data-v-row-key="${rowKey}"]`))
        .not.toBeNull();
      await expect
        .poll(() => bodyInner.querySelectorAll('tr[data-v-row-key]').length)
        .toBeLessThan(30);
      await expect
        .poll(() => bodyInner.querySelectorAll('td').length)
        .toBeLessThan(600);
      expect(mergeCalls).toBe(callsAfterMergeRendered);
    }
  });

  it('滚动到不同行后仍能识别行合并主单元格', async () => {
    const screen = await mountTableWithApi({
      props: {
        height: 240,
        buffer: 0,
        virtualScrollY: true,
        pager: false,
        rowKey: 'id',
        data: Array.from({ length: 60 }, (_, rowIndex) => ({
          id: String(rowIndex),
          value: `value:${rowIndex}`,
        })),
        columns: [
          { prop: 'id', width: 100, fixed: 'left' },
          { prop: 'value', width: 180 },
        ],
        spanMethod: ({ column, rowIndex }) =>
          column.prop === 'value'
            ? rowIndex % 5 === 0
              ? [5, 1]
              : [0, 0]
            : [1, 1],
      },
    });
    const body = screen.container.querySelector(
      '.clarity-xtable--body-wrapper',
    );
    const bodyInner = screen.container.querySelector(
      '.clarity-xtable--body-inner',
    );

    await userEvent.wheel(body, { delta: { y: 40 } });
    await expect.poll(() => body.scrollTop).toBeGreaterThan(0);

    for (const id of ['0', '25', '50', '55', '0']) {
      screen.tableRef.value.scrollToRow(id);
      const row = () => bodyInner.querySelector(`tr[data-v-row-key="${id}"]`);
      await expect
        .poll(() => row()?.querySelector('td[data-v-col-key="value"]'))
        .toHaveAttribute('aria-rowspan', '5');
      await expect(
        bodyInner.querySelector(
          `tr[data-v-row-key="${Number(id) + 1}"] td[data-v-col-key="value"]`,
        ),
      ).not.toBeInTheDocument();
      await expect
        .poll(() => bodyInner.querySelectorAll('tr[data-v-row-key]').length)
        .toBeLessThan(30);
    }
  });

  it('视口外的合并主单元格仍可点击、选择和键盘编辑', async () => {
    const Editor = {
      props: ['modelValue'],
      emits: ['update:modelValue'],
      setup:
        (props, { emit }) =>
        () =>
          h('input', {
            value: props.modelValue,
            onInput: (event) => emit('update:modelValue', event.target.value),
          }),
    };
    const events = [];
    const screen = await mountTableWithApi({
      props: {
        height: 240,
        buffer: 0,
        columnBuffer: 0,
        virtualScrollX: true,
        virtualScrollY: true,
        pager: false,
        rowKey: 'id',
        data: Array.from({ length: 60 }, (_, rowIndex) => ({
          id: String(rowIndex),
          value: `owner:${rowIndex}`,
        })),
        columns: Array.from({ length: 14 }, (_, columnIndex) => ({
          key: `c${columnIndex}`,
          prop: 'value',
          width: 100,
          component: () => Editor,
        })),
        cellFocus: true,
        editable: 'DBLCLICK',
        plugins: [RangePlugin],
        rangeSelection: true,
        onCellClick: (row, column) =>
          events.push(['click', row.id, column.key]),
        onCellContextmenu: (row, column) =>
          events.push(['context', row.id, column.key]),
        spanMethod: ({ rowIndex, columnIndex }) =>
          rowIndex === 0 && columnIndex === 1 ? [30, 8] : [1, 1],
      },
      attrs: { style: { width: '600px' } },
    });
    const body = screen.container.querySelector(
      '.clarity-xtable--body-wrapper',
    );

    await userEvent.wheel(body, { delta: { x: 80, y: 40 } });
    await expect.poll(() => body.scrollLeft).toBeGreaterThan(0);
    await expect.poll(() => body.scrollTop).toBeGreaterThan(0);
    screen.tableRef.value.scrollToCell('20', 'c5');
    const owner = () =>
      screen.container.querySelector(
        '.clarity-xtable--body-inner td[data-v-owner-row-key="0"][data-v-col-key="c1"]',
      );
    await expect.poll(() => owner()?.textContent.trim()).toBe('owner:0');

    await userEvent.click(owner());
    expect(events.at(-1)).toEqual(['click', '0', 'c1']);
    expect(screen.tableRef.value.getSelectionBox()).toMatchObject({
      rowStart: 0,
      columnStart: 1,
    });
    await expect
      .element(
        screen.container.querySelector('.clarity-xtable--selection-frame'),
      )
      .toBeVisible();

    await userEvent.click(owner(), { button: 'right' });
    expect(events.at(-1)).toEqual(['context', '0', 'c1']);
    await userEvent.keyboard('{Escape}');
    await userEvent.click(owner());
    await userEvent.keyboard('{Enter}');
    const editor = owner().querySelector('input');
    await expect.poll(() => owner().querySelector('input')).not.toBeNull();
    await userEvent.click(editor);
    await userEvent.keyboard('{Control>}a{/Control}edited owner');
    await userEvent.keyboard('{Tab}');
    await expect
      .poll(() => screen.tableRef.value.dataSource.data[0].value)
      .toBe('edited owner');
    expect(screen.tableRef.value.dataSource.data[20].value).toBe('owner:20');
  });

  it('冻结行中的合并片段按冻结范围裁剪并复用合并规则', async () => {
    let mergeCalls = 0;
    const screen = await mountTableWithApi({
      props: {
        height: 240,
        buffer: 0,
        virtualScrollY: true,
        pager: false,
        rowKey: 'id',
        data: Array.from({ length: 80 }, (_, rowIndex) => ({
          id: String(rowIndex),
          value: `owner:${rowIndex}`,
        })),
        columns: [
          { prop: 'id', width: 100 },
          { prop: 'value', width: 180 },
        ],
        spanMethod: ({ rowIndex, columnIndex }) => {
          mergeCalls += 1;
          return rowIndex === 0 && columnIndex === 1 ? [40, 1] : [1, 1];
        },
      },
    });
    const body = screen.container.querySelector(
      '.clarity-xtable--body-wrapper',
    );
    const bodyInner = screen.container.querySelector(
      '.clarity-xtable--body-inner',
    );

    await expect
      .poll(() => bodyInner.querySelector('tr[data-v-row-key="0"]'))
      .not.toBeNull();
    await userEvent.wheel(body, { delta: { y: 40 } });
    await expect.poll(() => body.scrollTop).toBeGreaterThan(0);
    screen.tableRef.value.freezeRows(1);
    screen.tableRef.value.scrollToRow('60');

    const frozenRows = () =>
      screen.container.querySelectorAll(
        '.clarity-xtable--body-table tbody tr.clarity-xtable--row-frozen',
      );
    const owner = () =>
      screen.container.querySelector(
        '.clarity-xtable--body-table tbody tr.clarity-xtable--row-frozen[data-v-row-key="0"] td[data-v-col-key="value"]',
      );
    await expect.poll(() => frozenRows().length).toBe(2);
    await expect.poll(() => owner()?.textContent.trim()).toBe('owner:0');
    await expect.poll(() => owner()?.getAttribute('rowspan')).toBe('2');
    await expect.poll(() => owner()?.getAttribute('aria-rowspan')).toBe('40');
    const calls = mergeCalls;

    screen.tableRef.value.scrollToRow('70');
    await expect
      .poll(() => bodyInner.querySelector('tr[data-v-row-key="70"]'))
      .not.toBeNull();
    expect(mergeCalls).toBe(calls);
  });

  it('固定边界处的合并片段保持位置并只有一个键盘停靠点', async () => {
    const columnCount = 16;
    const screen = await mountTableWithApi({
      props: {
        fit: false,
        height: 240,
        virtualScrollX: true,
        pager: false,
        columnBuffer: 0,
        cellFocus: true,
        rowKey: 'id',
        data: [{ id: '0', value: '共同的合并内容' }],
        columns: Array.from({ length: columnCount }, (_, columnIndex) => ({
          key: `c${columnIndex}`,
          prop: 'value',
          width: 80,
          fixed:
            columnIndex === 0
              ? 'left'
              : columnIndex === columnCount - 1
                ? 'right'
                : undefined,
        })),
        spanMethod: ({ columnIndex }) =>
          columnIndex === 0 ? [1, columnCount] : [1, 1],
      },
      attrs: { style: { width: '600px' } },
    });
    const body = screen.container.querySelector(
      '.clarity-xtable--body-wrapper',
    );
    const bodyInner = screen.container.querySelector(
      '.clarity-xtable--body-inner',
    );

    await userEvent.wheel(body, { delta: { x: 40 } });
    await expect.poll(() => body.scrollLeft).toBeGreaterThan(0);
    screen.tableRef.value.scrollToCell('0', 'c8');
    await expect
      .poll(() => bodyInner.querySelectorAll('td[data-v-owner-row-key]').length)
      .toBe(3);

    const left = bodyInner.querySelector(
      '.clarity-xtable--body-cell-fixed-left',
    );
    const right = bodyInner.querySelector(
      '.clarity-xtable--body-cell-fixed-right',
    );
    await expect
      .poll(() =>
        Math.abs(
          left.getBoundingClientRect().left - body.getBoundingClientRect().left,
        ),
      )
      .toBeLessThan(2);
    await expect
      .poll(() =>
        Math.abs(
          right.getBoundingClientRect().right -
            body.getBoundingClientRect().right,
        ),
      )
      .toBeLessThan(2);
    await userEvent.click(right);
    await expect
      .poll(() => bodyInner.querySelectorAll('td[tabindex="0"]').length)
      .toBe(1);
  });
});
