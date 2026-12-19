import { h } from 'vue';
import { mountTable, autoCleanupDom } from './helpers/mount-table';
import { flush } from './helpers/async';

const makeExpandRows = (n) =>
  Array.from({ length: n }, (_, i) => ({ id: `e${i}`, name: `n${i}` }));

describe('展开行行为', () => {
  autoCleanupDom();

  it('renders default expanded content and responds to expand-all transitions', async () => {
    const scopes = [];
    const wrapper = mountTable({
      plugins: [],
      data: [
        { id: 'a', name: 'A' },
        { id: 'b', name: 'B' },
      ],
      columns: [
        {
          type: 'expand',
          render: (scope) => {
            scopes.push(scope);

            return h('span', `Detail ${scope.row.name}`);
          },
        },
        { prop: 'name' },
      ],
      defaultExpandedRowKeys: ['a'],
    });
    try {
      await flush();
      expect(
        wrapper.findAll('.clarity-xtable--row-expand').map((row) => row.text()),
      ).toEqual(['Detail A']);
      expect(scopes[0]).toMatchObject({
        row: expect.objectContaining({ id: 'a' }),
        column: expect.objectContaining({ type: 'expand' }),
        rowIndex: expect.any(Number),
        $index: expect.any(Number),
      });
      await wrapper.setProps({ defaultExpandAll: true });
      await flush();
      expect(
        wrapper.findAll('.clarity-xtable--row-expand').map((row) => row.text()),
      ).toEqual(['Detail A', 'Detail B']);
      await wrapper.setProps({ defaultExpandAll: false });
      await flush();
      expect(wrapper.findAll('.clarity-xtable--row-expand')).toHaveLength(0);
      expect(wrapper.emitted('update:expandedRowKeys').at(-1)).toEqual([[]]);
    } finally {
      wrapper.unmount();
    }
  });

  it('expand-change 第二参按展开键从索引收集完整行（含嵌套）', async () => {
    const data = [
      {
        id: 'p',
        name: 'parent',
        children: [{ id: 'c', name: 'child' }],
      },
    ];
    const wrapper = mountTable({
      plugins: [],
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
      expect(payload?.[1][0]).toMatchObject({ id: 'p', name: 'parent' });
    } finally {
      wrapper.unmount();
    }
  });

  it('controlled row keys override default state and update rendered detail', async () => {
    const wrapper = mountTable({
      plugins: [],
      data: [
        { id: 'a', name: 'A' },
        { id: 'b', name: 'B' },
      ],
      columns: [
        { type: 'expand', render: ({ row }) => row.name },
        { prop: 'name' },
      ],
      defaultExpandedRowKeys: ['a'],
      expandRowKeys: [],
    });
    try {
      await flush();
      expect(wrapper.findAll('.clarity-xtable--row-expand')).toHaveLength(0);
      await wrapper.setProps({ expandRowKeys: ['b'] });
      await flush();
      expect(wrapper.find('.clarity-xtable--row-expand').text()).toBe('B');
      await wrapper.setProps({ expandRowKeys: [] });
      await flush();
      expect(wrapper.findAll('.clarity-xtable--row-expand')).toHaveLength(0);
    } finally {
      wrapper.unmount();
    }
  });

  it('纵向虚滚时展开行计入父行高度', async () => {
    const wrapper = mountTable({
      plugins: [],
      data: makeExpandRows(40),
      columns: [
        {
          type: 'expand',
          render: () => h('div', { style: { height: '80px' } }, 'detail'),
        },
        { prop: 'name' },
      ],
      height: 240,
      virtualScrollY: true,
      defaultExpandedRowKeys: ['e0'],
    });
    try {
      await flush();
      const expandRow = wrapper.find('.clarity-xtable--row-expand');
      expect(expandRow.exists()).toBe(true);
      expect(expandRow.attributes('data-v-index')).toBe('0');
      expect(expandRow.attributes('data-v-expand')).toBeDefined();
    } finally {
      wrapper.unmount();
    }
  });

  it('数字 expandRowKeys 与字符串行 id 对齐后可展开', async () => {
    const wrapper = mountTable({
      plugins: [],
      data: [
        { id: 1, name: 'A' },
        { id: 2, name: 'B' },
      ],
      rowKey: 'id',
      columns: [
        { type: 'expand', render: ({ row }) => row.name },
        { prop: 'name' },
      ],
      expandRowKeys: [1],
    });
    try {
      await flush();
      expect(wrapper.find('.clarity-xtable--row-expand').text()).toBe('A');
    } finally {
      wrapper.unmount();
    }
  });
});
