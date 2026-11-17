import { flush } from './helpers/async';
import {
  makeRows,
  baseColumns,
  mountTable,
  autoCleanupDom,
} from './helpers/mount-table';

describe('tbody 事件委托', () => {
  autoCleanupDom();

  it('点击 td 触发 row-click(row, column, event) 与 cell-click', async () => {
    const wrapper = mountTable({ data: makeRows(3), columns: baseColumns });

    await flush();

    const td = wrapper.findAll('tbody tr')[0].findAll('td')[1];

    await td.trigger('click');

    const rowClicks = wrapper.emitted('row-click');

    expect(rowClicks).toHaveLength(1);
    expect(rowClicks[0][0]).toMatchObject({ id: 'r0', name: 'n0' });
    expect(rowClicks[0][1]).toMatchObject({ prop: 'id' });

    const cellClicks = wrapper.emitted('cell-click');

    expect(cellClicks).toHaveLength(1);
    expect(cellClicks[0][0]).toMatchObject({ id: 'r0' });

    wrapper.unmount();
  });

  it('双击触发 row-dblclick，右键触发 row-contextmenu', async () => {
    const wrapper = mountTable({ data: makeRows(2), columns: baseColumns });

    await flush();

    const td = wrapper.findAll('tbody tr')[1].findAll('td')[0];

    await td.trigger('dblclick');
    await td.trigger('contextmenu');

    expect(wrapper.emitted('row-dblclick')[0][0]).toMatchObject({ id: 'r1' });
    expect(wrapper.emitted('row-contextmenu')[0][0]).toMatchObject({
      id: 'r1',
    });

    wrapper.unmount();
  });

  it('点击表头区域不触发行事件（委托仅挂在 tbody）', async () => {
    const wrapper = mountTable({ data: makeRows(2), columns: baseColumns });

    await flush();

    await wrapper.find('thead').trigger('click');

    expect(wrapper.emitted('row-click')).toBeUndefined();

    wrapper.unmount();
  });
});

describe('hover 高亮（直接 classList 操作，绕过响应式）', () => {
  autoCleanupDom();

  it('mouseover 行添加 hover class 并 emit update:hoverKey', async () => {
    const wrapper = mountTable({ data: makeRows(3), columns: baseColumns });

    await flush();

    const tr = wrapper.findAll('tbody tr')[1];

    await tr.trigger('mouseover');
    await flush();

    expect(tr.classes()).toContain('clarity-xtable--row-hover');

    const hoverKeys = wrapper.emitted('update:hoverKey');

    expect(hoverKeys[hoverKeys.length - 1][0]).toBe('r1');

    wrapper.unmount();
  });

  it('mouseleave tbody 移除 hover class 并 emit null', async () => {
    const wrapper = mountTable({ data: makeRows(3), columns: baseColumns });

    await flush();

    const tr = wrapper.findAll('tbody tr')[0];

    await tr.trigger('mouseover');
    await flush();
    await wrapper.find('tbody').trigger('mouseleave');
    await flush();

    expect(tr.classes()).not.toContain('clarity-xtable--row-hover');

    const hoverKeys = wrapper.emitted('update:hoverKey');

    expect(hoverKeys[hoverKeys.length - 1][0]).toBeNull();

    wrapper.unmount();
  });

  it('受控 hoverKey 由 prop 驱动 class，并仍 emit update:hoverKey', async () => {
    const wrapper = mountTable({
      data: makeRows(3),
      columns: baseColumns,
      hoverKey: 'r1',
    });

    await flush();

    expect(wrapper.findAll('tbody tr')[1].classes()).toContain(
      'clarity-xtable--row-hover',
    );
    expect(wrapper.findAll('tbody tr')[0].classes()).not.toContain(
      'clarity-xtable--row-hover',
    );

    await wrapper.findAll('tbody tr')[0].trigger('mouseover');
    await flush();

    const hoverKeys = wrapper.emitted('update:hoverKey');

    expect(hoverKeys[hoverKeys.length - 1][0]).toBe('r0');
    // 受控：在父级未回写前仍保持 prop 指定的高亮
    expect(wrapper.findAll('tbody tr')[1].classes()).toContain(
      'clarity-xtable--row-hover',
    );

    await wrapper.setProps({ hoverKey: 'r0' });
    await flush();

    expect(wrapper.findAll('tbody tr')[0].classes()).toContain(
      'clarity-xtable--row-hover',
    );
    expect(wrapper.findAll('tbody tr')[1].classes()).not.toContain(
      'clarity-xtable--row-hover',
    );

    wrapper.unmount();
  });
});

describe('根节点 attrs fallthrough', () => {
  autoCleanupDom();

  it('非 prop 属性落到 wrapper（inheritAttrs:false 仍透传）', async () => {
    const wrapper = mountTable(
      { data: makeRows(1), columns: baseColumns },
      {
        attrs: {
          id: 'xtable-root',
          'data-testid': 'clarity-table',
          class: 'extra-wrapper',
        },
      },
    );

    await flush();

    const root = wrapper.get('.clarity-xtable--wrapper');

    expect(root.attributes('id')).toBe('xtable-root');
    expect(root.attributes('data-testid')).toBe('clarity-table');
    expect(root.classes()).toContain('extra-wrapper');

    wrapper.unmount();
  });
});
