import { mountTable, autoCleanupDom } from './helpers/mount-table';
import { flush } from './helpers/async';

describe('展开事件参数', () => {
  autoCleanupDom();

  it('expand-change 会带上当前仍展开的完整行列表', async () => {
    const data = [
      {
        id: 'p',
        name: '父行',
        children: [{ id: 'c', name: '子行' }],
      },
    ];
    const wrapper = mountTable({
      data,
      treeProps: { children: 'children' },
      columns: [
        { type: 'expand', render: ({ row }) => row.name },
        { prop: 'name' },
      ],
      defaultExpandAll: true,
      defaultExpandedRowKeys: ['p', 'c'],
    });

    try {
      await flush();
      await wrapper.vm.toggleRowExpansion(
        wrapper.vm.dataSource.data[0].children[0],
        false,
      );
      await flush();

      const payload = wrapper.emitted('expand-change')?.at(-1);

      expect(payload?.[1].map((row) => row.id)).toEqual(['p']);
      expect(payload?.[1][0]).toMatchObject({ id: 'p', name: '父行' });
    } finally {
      wrapper.unmount();
    }
  });
});
