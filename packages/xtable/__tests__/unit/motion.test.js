import { flush } from './helpers/async';
import {
  autoCleanupDom,
  baseColumns,
  makeRows,
  mountTable,
} from './helpers/mount-table';
import { shouldSkipMotion } from '@claritynexus/shared';
import { playColumnExit, playRowExit } from '../../src/utils/motion';
import { createMenuActions } from '../../src/hooks/create-menu-actions';

autoCleanupDom();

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

  it('右键隐藏列、删除行在真实表格上仍可用', async () => {
    const wrapper = mountTable({
      data: makeRows(2),
      columns: baseColumns,
    });

    await flush();

    await wrapper.find('tbody td').trigger('contextmenu', {
      clientX: 20,
      clientY: 20,
    });
    await flush();

    [...document.querySelectorAll('.clarity-xtable--context-menu button')]
      .find((button) => button.textContent.includes('隐藏此列'))
      .click();
    await flush();

    expect(wrapper.find('thead').text()).not.toContain('名称');

    await wrapper.find('tbody td').trigger('contextmenu', {
      clientX: 20,
      clientY: 20,
    });
    await flush();

    const deleteGroup = [
      ...document.querySelectorAll(
        '.clarity-xtable--context-menu-shell:not(.clarity-xtable--context-submenu) button',
      ),
    ].find(
      (button) =>
        button.getAttribute('aria-haspopup') === 'menu' &&
        button.textContent.includes('删除'),
    );

    deleteGroup.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }));
    deleteGroup.click();
    await flush();

    [...document.querySelectorAll('.clarity-xtable--context-submenu button')]
      .find((button) => button.textContent.includes('删除行'))
      .click();
    await flush();

    const changes = wrapper.emitted('data-change') || [];

    expect(changes.at(-1)?.[0].map((row) => row.id)).toEqual(['r1']);
  });
});
