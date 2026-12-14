import { readClipboard } from '@claritynexus/shared';
import { ExportPlugin } from '@claritynexus/plugin-export';
import { FindPlugin } from '@claritynexus/plugin-find';
import { RangePlugin } from '@claritynexus/plugin-range';
import { flush } from './helpers/async';
import {
  autoCleanupDom,
  baseColumns,
  makeRows,
  mountTable,
} from './helpers/mount-table';

autoCleanupDom();

describe('contextMenu', () => {
  it('themes both Teleported menu shells and reacts to theme switching', async () => {
    const wrapper = mountTable({
      data: makeRows(1),
      columns: baseColumns,
      theme: 'spreadsheet',
      contextMenu: [
        {
          key: 'parent',
          label: 'Parent',
          children: [{ key: 'child', label: 'Child' }],
        },
      ],
    });
    try {
      await flush();
      await wrapper.find('tbody td').trigger('contextmenu');
      await flush();
      document.querySelector('.clarity-xtable--context-menu button').click();
      await flush();
      const shells = document.querySelectorAll(
        '.clarity-xtable--context-menu-shell',
      );
      expect(shells).toHaveLength(2);
      for (const shell of shells) {
        expect(shell.getAttribute('data-clarity-theme')).toBe('spreadsheet');
        expect(wrapper.element.contains(shell)).toBe(false);
      }
      await wrapper.setProps({ theme: 'default' });
      for (const shell of shells) {
        expect(shell.getAttribute('data-clarity-theme')).toBe('default');
      }
    } finally {
      wrapper.unmount();
    }
  });

  it('右键打开默认菜单，点击后复制单元格并抛出 menu-select', async () => {
    document.execCommand = vi.fn(() => true);

    const wrapper = mountTable({
      data: makeRows(1),
      columns: baseColumns,
    });

    await flush();

    await wrapper.find('tbody td').trigger('contextmenu', {
      clientX: 24,
      clientY: 40,
    });
    await flush();

    const menu = document.querySelector('.clarity-xtable--context-menu');

    expect(menu?.textContent).toContain('复制单元格');
    expect(menu?.textContent).toContain('复制行');

    menu.querySelector('button').click();
    await flush();

    expect(document.execCommand).toHaveBeenCalledWith('copy');
    expect(wrapper.emitted('menu-select')[0][0]).toBe('copy-cell');
    expect(wrapper.emitted('menu-select')[0][1].value).toBe('n0');
    expect(document.querySelector('.clarity-xtable--context-menu')).toBeNull();
  });

  it('自定义菜单项替换默认项', async () => {
    const wrapper = mountTable({
      data: makeRows(1),
      columns: baseColumns,
      contextMenu: [{ key: 'remove', label: '删除此行' }],
    });

    await flush();

    await wrapper.find('tbody td').trigger('contextmenu', {
      clientX: 12,
      clientY: 16,
    });
    await flush();

    const button = document.querySelector(
      '.clarity-xtable--context-menu button',
    );

    expect(button.textContent).toContain('删除此行');

    button.click();
    await flush();

    expect(wrapper.emitted('menu-select')[0][0]).toBe('remove');
    expect(wrapper.emitted('menu-select')[0][1].row).toMatchObject({
      id: 'r0',
    });
  });

  it('默认菜单可以删行、隐藏列并打开查找', async () => {
    const wrapper = mountTable({
      plugins: [FindPlugin, ExportPlugin],
      data: makeRows(2),
      columns: baseColumns,
    });

    await flush();

    await wrapper.find('tbody td').trigger('contextmenu', {
      clientX: 20,
      clientY: 20,
    });
    await flush();

    const menu = document.querySelector('.clarity-xtable--context-menu');
    const labels = [...menu.querySelectorAll('button')].map(
      (button) => button.textContent,
    );

    expect(labels.join('')).toContain('粘贴');
    expect(labels.join('')).toContain('插入');
    expect(labels.join('')).toContain('删除');
    expect(labels.join('')).toContain('隐藏此列');
    expect(labels.join('')).toContain('列宽');
    expect(labels.join('')).toContain('冻结');
    expect(labels.join('')).toContain('查找');
    expect(labels.join('')).toContain('导出 Excel');
    expect(labels.join('')).toContain('导入 Excel');
    expect(labels.join('')).not.toContain('在上方插入行');
    expect(labels.join('')).not.toContain('自适应全部列宽');

    [...menu.querySelectorAll('button')]
      .find((button) => button.textContent.includes('隐藏此列'))
      .click();
    await flush();

    expect(wrapper.find('thead').text()).not.toContain('名称');
    expect(wrapper.find('thead').text()).toContain('ID');

    await wrapper.find('tbody td').trigger('contextmenu', {
      clientX: 20,
      clientY: 20,
    });
    await flush();

    [...document.querySelectorAll('.clarity-xtable--context-menu button')]
      .find((button) => button.textContent.includes('查找'))
      .click();
    await flush();

    expect(document.querySelector('.clarity-xtable--find')).toBeTruthy();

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

    expect(wrapper.emitted('menu-select').map((item) => item[0])).toEqual([
      'hide-column',
      'find',
      'delete-row',
    ]);

    const changes = wrapper.emitted('data-change') || [];

    expect(changes.at(-1)?.[0].map((row) => row.id)).toEqual(['r1']);
    expect(
      wrapper
        .find('.clarity-xtable--body-inner')
        .findAll('tr')
        .map((row) => row.text()),
    ).toEqual(['r1']);
  });

  it('圈选后 Delete 清空选区', async () => {
    const wrapper = mountTable({
      plugins: [RangePlugin],
      data: makeRows(1),
      columns: baseColumns,
      rangeSelection: true,
    });

    await flush();

    const cell = wrapper.find('tbody td').element;

    cell.dispatchEvent(
      new MouseEvent('mousedown', { bubbles: true, button: 0 }),
    );
    await flush();

    cell.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Delete', bubbles: true }),
    );
    await flush();

    expect(cell.textContent).not.toContain('n0');
  });

  it('contextMenu 为 false 时不打开菜单', async () => {
    const wrapper = mountTable({
      data: makeRows(1),
      columns: baseColumns,
      contextMenu: false,
    });

    await flush();

    await wrapper.find('tbody td').trigger('contextmenu');
    await flush();

    expect(document.querySelector('.clarity-xtable--context-menu')).toBeNull();
    expect(wrapper.emitted('cell-contextmenu')).toHaveLength(1);
  });

  it('隐藏列后可以从菜单重新显示', async () => {
    const wrapper = mountTable({
      data: makeRows(1),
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

    [...document.querySelectorAll('.clarity-xtable--context-menu button')]
      .find((button) => button.textContent.includes('显示【名称】'))
      .click();
    await flush();

    expect(wrapper.find('thead').text()).toContain('名称');
    expect(wrapper.emitted('menu-select').at(-1)[0]).toBe('show-column:name');
  });

  it('菜单粘贴使用表内刚复制的文本', async () => {
    document.execCommand = vi.fn(() => true);

    const wrapper = mountTable({
      data: makeRows(1),
      columns: baseColumns,
    });

    await flush();

    const cells = wrapper.findAll('tbody td');

    await cells[0].trigger('contextmenu', { clientX: 16, clientY: 16 });
    await flush();

    [...document.querySelectorAll('.clarity-xtable--context-menu button')]
      .find((button) => button.textContent.includes('复制单元格'))
      .click();
    await flush();

    await cells[1].trigger('contextmenu', { clientX: 40, clientY: 16 });
    await flush();

    [...document.querySelectorAll('.clarity-xtable--context-menu button')]
      .find((button) => button.textContent.includes('粘贴'))
      .click();
    await flush();

    expect(wrapper.findAll('tbody td')[1].text()).toContain('n0');
  });

  it('删除子菜单展开后可执行删除列', async () => {
    const wrapper = mountTable({
      data: makeRows(1),
      columns: baseColumns,
    });

    await flush();

    await wrapper.find('tbody td').trigger('contextmenu', {
      clientX: 24,
      clientY: 24,
    });
    await flush();

    const group = [
      ...document.querySelectorAll(
        '.clarity-xtable--context-menu-shell:not(.clarity-xtable--context-submenu) button',
      ),
    ].find(
      (button) =>
        button.getAttribute('aria-haspopup') === 'menu' &&
        button.textContent.includes('删除'),
    );

    expect(group).toBeTruthy();
    group.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }));
    group.click();
    await flush();

    const deleteCol = [
      ...document.querySelectorAll('.clarity-xtable--context-submenu button'),
    ].find((button) => button.textContent.includes('删除列'));

    expect(deleteCol).toBeTruthy();
    deleteCol.click();
    await flush();

    expect(wrapper.emitted('menu-select')[0][0]).toBe('delete-column');
    expect(wrapper.find('thead').text()).not.toContain('名称');
  });

  function openFreezeMenu() {
    const group = [
      ...document.querySelectorAll(
        '.clarity-xtable--context-menu-shell:not(.clarity-xtable--context-submenu) button',
      ),
    ].find(
      (button) =>
        button.getAttribute('aria-haspopup') === 'menu' &&
        button.textContent.includes('冻结'),
    );

    group.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }));
    group.click();
  }

  it('未冻结时不显示取消冻结，冻结后只取消对应方向', async () => {
    const wrapper = mountTable({
      data: makeRows(3),
      columns: baseColumns,
    });

    await flush();

    await wrapper.find('tbody td').trigger('contextmenu', {
      clientX: 20,
      clientY: 20,
    });
    await flush();
    openFreezeMenu();
    await flush();

    const before = [
      ...document.querySelectorAll('.clarity-xtable--context-submenu button'),
    ].map((button) => button.textContent);

    expect(before.join('')).toContain('冻结到此列');
    expect(before.join('')).toContain('冻结到此行');
    expect(before.join('')).not.toContain('取消冻结');

    [...document.querySelectorAll('.clarity-xtable--context-submenu button')]
      .find((button) => button.textContent.includes('冻结到此行'))
      .click();
    await flush();

    await wrapper.find('tbody td').trigger('contextmenu', {
      clientX: 20,
      clientY: 20,
    });
    await flush();
    openFreezeMenu();
    await flush();

    const after = [
      ...document.querySelectorAll('.clarity-xtable--context-submenu button'),
    ].map((button) => button.textContent);

    expect(after.join('')).toContain('取消冻结行');
    expect(after.join('')).not.toContain('取消冻结列');

    wrapper.unmount();
  });

  it('空单元格禁用清除，复制行按数据列而不是序号列', async () => {
    const wrapper = mountTable({
      data: [{ id: 'r0', name: '' }],
      columns: [
        { type: 'index', key: 'idx' },
        { prop: 'name', label: '名称', key: 'name' },
        { prop: 'id', label: 'ID', key: 'id' },
      ],
    });

    await flush();

    const nameCell = wrapper.findAll('tbody td')[1];

    await nameCell.trigger('contextmenu', { clientX: 30, clientY: 20 });
    await flush();

    const clear = [
      ...document.querySelectorAll('.clarity-xtable--context-menu button'),
    ].find((button) => button.textContent.includes('清除内容'));

    expect(clear.disabled).toBe(true);

    [...document.querySelectorAll('.clarity-xtable--context-menu button')]
      .find((button) => button.textContent.includes('复制行'))
      .click();
    await flush();

    expect(readClipboard()).toBe('\tr0');

    wrapper.unmount();
  });

  it('只剩一列时不能再隐藏，多列隐藏后收进子菜单并可全部显示', async () => {
    const columns = [
      { prop: 'name', label: '名称', key: 'name' },
      { prop: 'id', label: 'ID', key: 'id' },
      { prop: 'extra', label: '备注', key: 'extra' },
    ];
    const wrapper = mountTable({
      data: [{ id: 'r0', name: 'n0', extra: 'e0' }],
      columns,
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
    expect(wrapper.find('thead').text()).not.toContain('ID');

    await wrapper.find('tbody td').trigger('contextmenu', {
      clientX: 20,
      clientY: 20,
    });
    await flush();

    const hide = [
      ...document.querySelectorAll('.clarity-xtable--context-menu button'),
    ].find((button) => button.textContent.includes('隐藏此列'));

    expect(hide.disabled).toBe(true);

    const group = [
      ...document.querySelectorAll('.clarity-xtable--context-menu button'),
    ].find((button) => button.textContent.includes('显示隐藏列'));

    group.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }));
    group.click();
    await flush();

    [...document.querySelectorAll('.clarity-xtable--context-submenu button')]
      .find((button) => button.textContent.includes('显示全部列'))
      .click();
    await flush();

    expect(wrapper.find('thead').text()).toContain('名称');
    expect(wrapper.find('thead').text()).toContain('ID');
    expect(wrapper.find('thead').text()).toContain('备注');

    wrapper.unmount();
  });
});
