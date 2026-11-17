import {
  flattenTreeByExpanded,
  collectDescendants,
  patchExpandedFlat,
  resolveKeyRowMap,
  resolveParentMap,
} from '../../src/utils/tree';

describe('功能：treeProps', () => {
  describe('flattenTreeByExpanded', () => {
    it('根据展开状态扁平化树形数据', () => {
      const treeData = [
        {
          id: '1',
          name: 'Parent',
          children: [
            { id: '1-1', name: 'Child1' },
            { id: '1-2', name: 'Child2' },
          ],
        },
        { id: '2', name: 'Sibling' },
      ];

      const expanded = new Set(['1']);

      const flat = flattenTreeByExpanded(treeData, 'children', expanded, 'id');

      expect(flat).toHaveLength(4);
      expect(flat.map((r) => r.name)).toEqual([
        'Parent',
        'Child1',
        'Child2',
        'Sibling',
      ]);
    });

    it('未展开时不包含子节点', () => {
      const treeData = [
        {
          id: '1',
          name: 'Parent',
          children: [{ id: '1-1', name: 'Child1' }],
        },
      ];

      const flat = flattenTreeByExpanded(treeData, 'children', new Set(), 'id');

      expect(flat).toHaveLength(1);
      expect(flat[0].name).toBe('Parent');
    });
  });

  describe('patchExpandedFlat', () => {
    const treeData = [
      {
        id: '1',
        name: 'Parent',
        children: [
          {
            id: '1-1',
            name: 'Child1',
            children: [{ id: '1-1-1', name: 'Grand' }],
          },
          { id: '1-2', name: 'Child2' },
        ],
      },
      { id: '2', name: 'Sibling' },
    ];

    const ctx = {
      childrenKey: 'children',
      rowKey: 'id',
      byKey: resolveKeyRowMap(treeData, 'children', 'id'),
      parentOf: resolveParentMap(treeData, 'children', 'id'),
    };

    it('展开只插入该节点的可见子树，顺序与整表扁平化一致', () => {
      const collapsed = flattenTreeByExpanded(
        treeData,
        'children',
        new Set(),
        'id',
      );

      const expanded = new Set(['1', '1-1']);

      const patched = patchExpandedFlat(collapsed, [], ['1', '1-1'], {
        ...ctx,
        expanded,
      });

      const rebuilt = flattenTreeByExpanded(
        treeData,
        'children',
        expanded,
        'id',
      );

      expect(patched.map((row) => row.id)).toEqual(
        rebuilt.map((row) => row.id),
      );
    });

    it('收起只删除该节点的后代，兄弟行保留', () => {
      const expanded = new Set(['1', '1-1']);

      const open = flattenTreeByExpanded(treeData, 'children', expanded, 'id');

      const patched = patchExpandedFlat(open, ['1'], [], {
        ...ctx,
        expanded: new Set(),
      });

      expect(patched.map((row) => row.id)).toEqual(['1', '2']);
    });
  });

  describe('collectDescendants', () => {
    it('收集节点的所有后代', () => {
      const node = {
        id: '1',
        children: [
          { id: '1-1', children: [{ id: '1-1-1' }, { id: '1-1-2' }] },
          { id: '1-2' },
        ],
      };

      const descendants = collectDescendants(node, 'children');

      expect(descendants).toHaveLength(4);
      expect(descendants.map((d) => d.id)).toEqual([
        '1-1',
        '1-1-1',
        '1-1-2',
        '1-2',
      ]);
    });
  });
});
