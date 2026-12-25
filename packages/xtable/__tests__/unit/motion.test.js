import { shouldSkipMotion } from '@claritynexus/shared';
import { playColumnExit, playRowExit } from '../../src/utils/motion';
import { createMenuActions } from '../../src/hooks/create-menu-actions';

describe('motion feedback', () => {
  it('jsdom 无 WAAPI 时 shouldSkipMotion 为 true，退出动画立即 resolve', async () => {
    const row = document.createElement('tr');

    const cell = document.createElement('td');

    row.appendChild(cell);
    document.body.appendChild(row);

    expect(shouldSkipMotion(row)).toBe(true);
    await expect(playRowExit(row)).resolves.toBeUndefined();
    await expect(
      playColumnExit(document.body, 'name', 'hide'),
    ).resolves.toBeUndefined();
  });

  it('结构类菜单操作在跳过动效时仍立即改数据', async () => {
    const removeRow = vi.fn();

    const setColumnVisible = vi.fn();

    const insertRow = vi.fn();

    const insertColumn = vi.fn(() => 'column_x');

    const freezeColumns = vi.fn();

    const replaceRowValue = vi.fn();

    const actions = createMenuActions({
      removeRow,
      setColumnVisible,
      insertRow,
      insertColumn,
      freezeColumns,
      replaceRowValue,
    });

    const row = { id: 'r0' };

    const rowEl = document.createElement('tr');

    const cell = document.createElement('td');

    cell.setAttribute('data-v-col-key', 'name');
    rowEl.appendChild(cell);

    const ctx = { row, rowEl, cell, column: { prop: 'name' } };

    await actions['delete-row'](ctx);
    expect(removeRow).toHaveBeenCalledWith(row);

    await actions['hide-column'](ctx);
    expect(setColumnVisible).toHaveBeenCalledWith('name', false);

    await actions['insert-row-above'](ctx);
    expect(insertRow).toHaveBeenCalled();

    await actions['insert-column-left'](ctx);
    expect(insertColumn).toHaveBeenCalledWith('name', 'before');

    await actions['freeze-column'](ctx);
    expect(freezeColumns).toHaveBeenCalledWith('name');

    await actions.clear(ctx);
    expect(replaceRowValue).toHaveBeenCalledWith(row, 'name', '');
  });
});
