import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import {
  mountTable,
  mountTableWithApi,
} from '@claritynexus/devkit/helpers/browser/mount-table';
import { makeRows } from './helpers/table-fixtures';

describe('列级回调契约', () => {
  it('index 接收零基行号和行列作用域，并显示返回值', async () => {
    const index = vi.fn((i) => i * 10);
    const screen = await mountTable({
      props: {
        data: makeRows(3, (i) => ({ id: `r${i}`, name: `产品${i}` })),
        columns: [{ type: 'index', index }, { prop: 'name' }],
        pager: false,
      },
    });

    await expect
      .poll(() => screen.container.querySelectorAll('tbody tr'))
      .toHaveLength(3);
    for (const i of [0, 1, 2]) {
      expect(index).toHaveBeenCalledWith(
        i,
        expect.objectContaining({
          row: expect.objectContaining({ id: `r${i}` }),
          column: expect.objectContaining({ type: 'index' }),
          $index: i,
        }),
      );
    }
    expect(
      Array.from(screen.container.querySelectorAll('tbody tr'), (row) =>
        row.querySelector('td').textContent.trim(),
      ),
    ).toEqual(['0', '10', '20']);
  });

  it('renderHeader 接收列和索引，不包含旧版内部属性', async () => {
    const renderHeader = vi.fn(() => 'HDR');
    const screen = await mountTable({
      props: {
        data: makeRows(1),
        columns: [{ prop: 'name', label: 'Name', renderHeader }],
      },
    });

    await expect.element(screen.getByText('HDR')).toBeVisible();
    expect(renderHeader.mock.calls[0][0]).toMatchObject({
      column: expect.objectContaining({ prop: 'name' }),
      $index: expect.any(Number),
    });
    expect(renderHeader.mock.calls[0][0]).not.toHaveProperty('store');
    expect(renderHeader.mock.calls[0][0]).not.toHaveProperty('_self');
    expect(screen.container.querySelector('thead').textContent).toContain(
      'HDR',
    );
  });

  it('selectable 接收对应行与零基索引并控制复选框', async () => {
    const selectable = vi.fn((row) => row.id !== 'r1');
    const screen = await mountTable({
      props: {
        data: makeRows(3, (i) => ({ id: `r${i}`, name: `产品${i}` })),
        rowKey: 'id',
        columns: [{ type: 'selection', selectable }, { prop: 'name' }],
        pager: false,
      },
    });

    const checkboxes = screen.getByRole('checkbox');
    await expect.element(checkboxes.nth(1)).toBeEnabled();
    await expect.element(checkboxes.nth(2)).toBeDisabled();
    await expect.element(checkboxes.nth(3)).toBeEnabled();
    expect(selectable.mock.calls.length).toBeGreaterThan(0);
    expect(
      [...new Set(selectable.mock.calls.map(([, i]) => i))].sort(
        (a, b) => a - b,
      ),
    ).toEqual([0, 1, 2]);
    for (const [row, i] of selectable.mock.calls) {
      expect(row.id).toBe(`r${i}`);
    }
    await checkboxes.nth(1).click();
    await expect.element(checkboxes.nth(1)).toBeChecked();
    await expect.element(checkboxes.nth(2)).not.toBeChecked();
  });

  it('formatter 接收行、列、原始值和零基索引', async () => {
    const formatter = vi.fn(
      (_row, _column, value, index) => `${value}:${index}`,
    );
    const screen = await mountTable({
      props: {
        data: [{ id: '1', name: 'A' }],
        columns: [{ prop: 'name', formatter }],
      },
    });

    await expect.element(screen.getByText('A:0')).toBeVisible();
    expect(formatter.mock.calls[0]).toEqual([
      expect.objectContaining({ id: '1', name: 'A' }),
      expect.objectContaining({ prop: 'name' }),
      'A',
      0,
    ]);
  });

  it('filterMethod 接收筛选值、数据行和列并过滤显示', async () => {
    const filterMethod = vi.fn((value, row) => row.name.startsWith(value));
    const screen = await mountTable({
      props: {
        data: [
          { id: '1', name: 'Alice' },
          { id: '2', name: 'Bob' },
        ],
        columns: [
          {
            prop: 'name',
            filterOptions: [
              { label: 'A', value: 'A' },
              { label: 'B', value: 'B' },
            ],
            filterMethod,
          },
        ],
        filterOptionValues: { name: ['A'] },
      },
    });

    await expect.element(screen.getByText('Alice')).toBeVisible();
    expect(screen.container.querySelectorAll('tbody tr')).toHaveLength(1);
    expect(filterMethod.mock.calls).toEqual(
      expect.arrayContaining([
        [
          'A',
          expect.objectContaining({ id: '1', name: 'Alice' }),
          expect.objectContaining({ prop: 'name' }),
        ],
        [
          'A',
          expect.objectContaining({ id: '2', name: 'Bob' }),
          expect.objectContaining({ prop: 'name' }),
        ],
      ]),
    );
  });

  it('虚滚后 selectable 按每行的全局索引决定可选状态', async () => {
    const selectable = vi.fn((_row, index) => index % 2 === 0);
    const screen = await mountTableWithApi({
      props: {
        height: 220,
        buffer: 400,
        virtualScrollY: true,
        pager: false,
        rowKey: 'id',
        data: makeRows(120),
        columns: [{ type: 'selection', selectable }, { prop: 'name' }],
      },
      attrs: { style: { width: '360px' } },
    });

    const body = screen.container.querySelector(
      '.clarity-xtable--body-wrapper',
    );
    await userEvent.wheel(body, { delta: { y: 40 } });
    await expect.poll(() => body.scrollTop).toBeGreaterThan(0);
    screen.tableRef.value.scrollToRow('r51');
    await expect
      .poll(() => screen.container.querySelector('tr[data-v-index="50"]'))
      .not.toBeNull();
    for (const index of [50, 51]) {
      await expect
        .poll(() =>
          screen.container.querySelector(`tr[data-v-index="${index}"]`),
        )
        .not.toBeNull();
      const row = screen.container.querySelector(`tr[data-v-index="${index}"]`);
      expect(row.dataset.vRowKey).toBe(`r${index + 1}`);
      expect(row.textContent).toContain(`产品${index + 1}`);
      const checkbox = row.querySelector('input[type="checkbox"]');
      await expect.element(checkbox).toBeVisible();
      if (index % 2 === 0) {
        await expect.element(checkbox).toBeEnabled();
        await userEvent.click(checkbox);
        await expect.element(checkbox).toBeChecked();
      } else {
        await expect.element(checkbox).toBeDisabled();
        await expect.element(checkbox).not.toBeChecked();
      }
      expect(
        selectable.mock.calls
          .filter(([item]) => item.id === `r${index + 1}`)
          .map(([, i]) => i),
      ).toEqual(expect.arrayContaining([index]));
      expect(
        selectable.mock.calls
          .filter(([item]) => item.id === `r${index + 1}`)
          .every(([, i]) => i === index),
      ).toBe(true);
    }
  });

  it('虚滚后 formatter 与 render 使用每行全局索引', async () => {
    const formatter = vi.fn(
      (_row, _column, value, index) => `${value}:${index}`,
    );
    const render = vi.fn(({ row, $index }) => `${row.name}:${$index}`);
    const screen = await mountTableWithApi({
      props: {
        height: 220,
        buffer: 400,
        virtualScrollY: true,
        pager: false,
        rowKey: 'id',
        data: makeRows(120),
        columns: [
          { key: 'formatted', prop: 'name', formatter },
          { key: 'rendered', prop: 'name', render },
        ],
      },
      attrs: { style: { width: '500px' } },
    });

    const body = screen.container.querySelector(
      '.clarity-xtable--body-wrapper',
    );
    await userEvent.wheel(body, { delta: { y: 40 } });
    await expect.poll(() => body.scrollTop).toBeGreaterThan(0);
    screen.tableRef.value.scrollToRow('r51');
    await expect
      .poll(() => screen.container.querySelector('tr[data-v-index="50"]'))
      .not.toBeNull();
    for (const index of [50, 51]) {
      await expect
        .poll(() =>
          screen.container.querySelector(`tr[data-v-index="${index}"]`),
        )
        .not.toBeNull();
      const row = screen.container.querySelector(`tr[data-v-index="${index}"]`);
      const name = `产品${index + 1}`;
      expect(row.dataset.vRowKey).toBe(`r${index + 1}`);
      expect(
        row.querySelector('td[data-v-col-key="formatted"]').textContent.trim(),
      ).toBe(`${name}:${index}`);
      expect(
        row.querySelector('td[data-v-col-key="rendered"]').textContent.trim(),
      ).toBe(`${name}:${index}`);
      const formatCalls = formatter.mock.calls.filter(
        ([item]) => item.id === `r${index + 1}`,
      );
      expect(formatCalls.length).toBeGreaterThan(0);
      for (const call of formatCalls) {
        expect(call).toEqual([
          expect.objectContaining({ id: `r${index + 1}`, name }),
          expect.objectContaining({ key: 'formatted', prop: 'name' }),
          name,
          index,
        ]);
      }
      const renderCalls = render.mock.calls.filter(
        ([scope]) => scope.row.id === `r${index + 1}`,
      );
      expect(renderCalls.length).toBeGreaterThan(0);
      for (const [scope] of renderCalls) {
        expect(scope).toMatchObject({
          row: { id: `r${index + 1}`, name },
          column: { key: 'rendered', prop: 'name' },
          $index: index,
        });
      }
    }
  });
});
