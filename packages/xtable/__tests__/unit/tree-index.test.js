import { flush } from './helpers/async';
import { mountTable, autoCleanupDom } from './helpers/mount-table';

describe('treeIndex 层级序号渲染', () => {
  autoCleanupDom();

  const treeData = [
    {
      id: 'p1',
      name: 'P1',
      children: [
        { id: 'c1', name: 'C1' },
        { id: 'c2', name: 'C2' },
      ],
    },
    {
      id: 'p2',
      name: 'P2',
      children: [{ id: 'c3', name: 'C3' }],
    },
  ];

  const indexColumns = [
    { type: 'index', key: 'index' },
    { prop: 'name', label: '名称', key: 'name' },
  ];

  it('defaultExpandAll 渲染层级序号 1 / 1.1 / 1.2', async () => {
    const wrapper = mountTable({
      data: treeData,
      columns: indexColumns,
      treeIndex: true,
      treeProps: { children: 'children' },
      defaultExpandAll: true,
    });

    await flush();

    const rows = wrapper.findAll('.clarity-xtable--row');

    const indexCells = rows.map((r) => r.find('td').text());

    expect(indexCells).toEqual(['1', '1.1', '1.2', '2', '2.1']);

    wrapper.unmount();
  });

  it('defaultExpandAll 关闭后只保留父行', async () => {
    const wrapper = mountTable({
      data: treeData,
      columns: indexColumns,
      treeIndex: true,
      treeProps: { children: 'children' },
      defaultExpandAll: true,
    });

    await flush();

    expect(wrapper.findAll('.clarity-xtable--row')).toHaveLength(5);

    await wrapper.setProps({ defaultExpandAll: false });
    await flush();

    const indexCells = wrapper
      .findAll('.clarity-xtable--row')
      .map((r) => r.find('td').text());

    expect(indexCells).toEqual(['1', '2']);

    wrapper.unmount();
  });

  it('手动展开父行后渲染层级序号 1.1 / 1.2', async () => {
    const wrapper = mountTable({
      data: treeData,
      columns: indexColumns,
      treeIndex: true,
      treeProps: { children: 'children' },
    });

    await flush();

    // 初始只有父行
    let rows = wrapper.findAll('.clarity-xtable--row');

    expect(rows.length).toBe(2);

    let indexCells = rows.map((r) => r.find('td').text());

    expect(indexCells).toEqual(['1', '2']);

    // 点击第一个父行的展开按钮
    const firstExpandTrigger = wrapper.find('.clarity-xtable--expand-icon');

    await firstExpandTrigger.trigger('click');

    await flush();

    rows = wrapper.findAll('.clarity-xtable--row');

    indexCells = rows.map((r) => r.find('td').text());

    expect(indexCells).toEqual(['1', '1.1', '1.2', '2']);

    wrapper.unmount();
  });
});
