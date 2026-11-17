import {
  mountTable,
  autoCleanupDom,
  makeRows,
  selColumns,
} from './helpers/mount-table';
import { flush } from './helpers/async';

describe('Expose 对齐', () => {
  autoCleanupDom();

  it('getSelectionRows / clearSelection / toggleRowSelection', async () => {
    const data = makeRows(3);

    const wrapper = mountTable({
      data,
      columns: selColumns,
    });

    await flush();

    expect(wrapper.vm.getSelectionRows()).toEqual([]);

    wrapper.vm.toggleRowSelection(data[1], true);
    await flush();

    expect(wrapper.vm.getSelectionRows()).toEqual([
      expect.objectContaining({ id: 'r1' }),
    ]);
    expect(wrapper.emitted('select')).toBeUndefined();

    wrapper.vm.clearSelection();
    await flush();

    expect(wrapper.vm.getSelectionRows()).toEqual([]);
    wrapper.unmount();
  });

  it('setCurrentRow 变化时发 current-change，重复调用抑制', async () => {
    const data = makeRows(2);

    const wrapper = mountTable({
      data,
      columns: [{ prop: 'name' }],
      highlightCurrentRow: true,
    });

    await flush();

    wrapper.vm.setCurrentRow(data[0]);
    await flush();

    expect(wrapper.emitted('current-change')?.at(-1)).toEqual([data[0], null]);

    const count = wrapper.emitted('current-change').length;

    wrapper.vm.setCurrentRow(data[0]);
    await flush();

    expect(wrapper.emitted('current-change').length).toBe(count);

    wrapper.vm.setCurrentRow();
    await flush();

    expect(wrapper.emitted('current-change')?.at(-1)).toEqual([null, data[0]]);
    wrapper.unmount();
  });

  it('toggleRowExpansion(row, expanded) 可幂等设置', async () => {
    const data = [
      {
        id: 'p',
        name: 'parent',
        children: [
          { id: 'c1', name: 'child' },
        ],
      },
    ];

    const wrapper = mountTable({
      data,
      rowKey: 'id',
      columns: [{ prop: 'name' }],
      treeProps: { children: 'children' },
      defaultExpandAll: false,
    });

    await flush();

    expect(wrapper.findAll('.clarity-xtable--row')).toHaveLength(1);

    await wrapper.vm.toggleRowExpansion(data[0], true);
    await flush();

    expect(wrapper.findAll('.clarity-xtable--row').length).toBeGreaterThan(1);

    const rowsAfterExpand = wrapper.findAll('.clarity-xtable--row').length;

    await wrapper.vm.toggleRowExpansion(data[0], true);
    await flush();

    expect(wrapper.findAll('.clarity-xtable--row')).toHaveLength(rowsAfterExpand);

    await wrapper.vm.toggleRowExpansion(data[0], false);
    await flush();

    expect(wrapper.findAll('.clarity-xtable--row')).toHaveLength(1);
    wrapper.unmount();
  });

  it('updateKeyChildren 写入懒加载子行', async () => {
    const data = [{ id: 'p', name: 'parent', hasChildren: true }];

    const wrapper = mountTable({
      data,
      rowKey: 'id',
      lazy: true,
      treeProps: { children: 'children', hasChildren: 'hasChildren' },
      columns: [{ prop: 'name' }],
    });

    await flush();

    wrapper.vm.updateKeyChildren('p', [{ id: 'c1', name: 'child' }]);
    await flush();

    expect(data[0].children).toEqual([
      expect.objectContaining({ id: 'c1', name: 'child' }),
    ]);

    await wrapper.vm.toggleRowExpansion(data[0], true);
    await flush();

    expect(wrapper.findAll('.clarity-xtable--row').length).toBeGreaterThan(1);
    wrapper.unmount();
  });

  it('已展开时 updateKeyChildren 立即刷新可见子行', async () => {
    const data = [
      {
        id: 'p',
        name: 'parent',
        hasChildren: true,
        children: [{ id: 'c0', name: 'old' }],
      },
    ];

    const wrapper = mountTable({
      data,
      rowKey: 'id',
      lazy: true,
      defaultExpandAll: true,
      treeProps: { children: 'children', hasChildren: 'hasChildren' },
      columns: [{ prop: 'name' }],
    });

    await flush();
    expect(wrapper.findAll('.clarity-xtable--row').length).toBeGreaterThan(1);

    wrapper.vm.updateKeyChildren('p', [
      { id: 'c1', name: 'new-1' },
      { id: 'c2', name: 'new-2' },
    ]);
    await flush();

    const texts = wrapper
      .findAll('.clarity-xtable--row')
      .map((row) => row.text());

    expect(texts.some((text) => text.includes('new-1'))).toBe(true);
    expect(texts.some((text) => text.includes('new-2'))).toBe(true);
    expect(texts.some((text) => text.includes('old'))).toBe(false);
    wrapper.unmount();
  });

  it('scrollTo 数字重载与 setScrollTop / setScrollLeft / doLayout / columns', async () => {
    const wrapper = mountTable({
      data: makeRows(5),
      columns: [
        { prop: 'id', label: 'ID', width: 80 },
        { prop: 'name', label: 'Name', width: 120 },
      ],
      height: 200,
    });

    await flush();

    expect(Array.isArray(wrapper.vm.columns)).toBe(true);
    expect(wrapper.vm.columns.length).toBeGreaterThan(0);
    expect(typeof wrapper.vm.doLayout).toBe('function');
    expect(typeof wrapper.vm.setScrollTop).toBe('function');
    expect(typeof wrapper.vm.setScrollLeft).toBe('function');

    wrapper.vm.doLayout();
    wrapper.vm.setScrollTop(0);
    wrapper.vm.setScrollLeft(0);
    wrapper.vm.scrollTo(0, 0);

    await flush();
    wrapper.unmount();
  });

  it('scrollToRow / scrollToCell 兼容 index 与 row|field', async () => {
    const data = makeRows(8);
    const wrapper = mountTable({
      data,
      columns: [
        { prop: 'id', label: 'ID', width: 80 },
        { prop: 'name', label: 'Name', width: 120 },
      ],
      height: 160,
      pager: false,
    });

    await flush();

    expect(() => wrapper.vm.scrollToRow(3)).not.toThrow();
    expect(() => wrapper.vm.scrollToRow(data[5])).not.toThrow();
    expect(() => wrapper.vm.scrollToRow('r2', 'name')).not.toThrow();
    expect(() =>
      wrapper.vm.scrollToRow(3, { isAlignCenter: true }),
    ).not.toThrow();
    expect(() =>
      wrapper.vm.scrollToRow(3, 'name', { isAlignCenter: true }),
    ).not.toThrow();
    expect(() => wrapper.vm.scrollToCell(1, 0)).not.toThrow();
    expect(() => wrapper.vm.scrollToCell(data[4], 'name')).not.toThrow();
    expect(() => wrapper.vm.scrollToRow('missing-id')).not.toThrow();

    await flush();
    wrapper.unmount();
  });
});
