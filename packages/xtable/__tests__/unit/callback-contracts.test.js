// 回调参数和列级函数契约
import { mountTable, autoCleanupDom, makeRows } from './helpers/mount-table';
import { flush, drainTimers } from './helpers/async';
import { toHeaderRowScope, toHeaderCellScope } from '../../src/utils/header';
import { resolveTooltipFormatterContent } from '../../src/utils/cell';
import { setRowLevel } from '@claritynexus/shared';
import { toLazyTreeNode } from '../../src/utils/tree';
import { getRowId, effectiveDataIndex } from '../../src/utils/row';
import {
  MERGED_CHECKED_KEY_SET,
  MERGED_INDETERMINATE_KEY_SET,
} from '../../src/constants/inject';
import { sortByField } from '../../src/utils/sort';

describe('回调参数对齐', () => {
  autoCleanupDom();

  describe('utils', () => {
    it('effectiveDataIndex 虚滚优先 dataIndex', () => {
      expect(effectiveDataIndex(0, 42)).toBe(42);
      expect(effectiveDataIndex(3, undefined)).toBe(3);
      expect(effectiveDataIndex(3, null)).toBe(3);
    });

    it('headerRow 作用域仅含 rowIndex', () => {
      expect(toHeaderRowScope(2)).toEqual({ rowIndex: 2 });
    });

    it('headerCell.row 为列配置数组而非描述符', () => {
      const colA = { prop: 'a' };
      const colB = { prop: 'b' };
      const scope = toHeaderCellScope({
        cells: [
          { col: colA, rowspan: 1, colspan: 1, level: 0 },
          { col: colB, rowspan: 1, colspan: 1, level: 0 },
        ],
        column: colB,
        rowIndex: 0,
        columnIndex: 1,
      });

      expect(scope.row).toEqual([colA, colB]);
      expect(scope.column).toBe(colB);
      expect(scope.rowIndex).toBe(0);
      expect(scope.columnIndex).toBe(1);
    });

    it('tooltipFormatter 列级优先并传入 {row,column,cellValue}', () => {
      const row = { id: 1, name: 'n' };
      const column = { prop: 'name' };
      const calls = [];

      const root = (scope) => {
        calls.push(['root', scope]);

        return 'root';
      };

      const colFn = (scope) => {
        calls.push(['col', scope]);

        return `col:${scope.cellValue}`;
      };

      expect(
        resolveTooltipFormatterContent({
          columnFormatter: colFn,
          tableFormatter: root,
          row,
          column,
          cellValue: 'n',
        }),
      ).toBe('col:n');

      expect(calls).toEqual([['col', { row, column, cellValue: 'n' }]]);
    });

    it('未配置 rowKey 时生成内部标识且不读取 undefined 路径', () => {
      const row = { name: 'x' };

      const id = getRowId(row, undefined);

      expect(id).toBeTruthy();
      expect(row.$v_id).toBeUndefined();
      expect(getRowId(row, undefined)).toBe(id);
    });

    it('toLazyTreeNode 暴露 expanded/loading/level', () => {
      const row = {};

      setRowLevel(row, 2);
      expect(
        toLazyTreeNode({
          row,
          expanded: true,
          loading: true,
          indent: 16,
        }),
      ).toEqual({
        expanded: true,
        loading: true,
        level: 2,
        indent: 16,
      });
    });
  });

  describe('组件调用点', () => {
    it('动态单元格样式与类名回调收到完整行列作用域，停用后不再调用', async () => {
      const data = [
        { id: 1, name: 'a' },
        { id: 2, name: 'b' },
      ];
      const cellStyle = vi.fn(({ column }) =>
        column.prop === 'name' ? { color: 'red' } : null,
      );
      const cellClassName = vi.fn(({ row, column }) =>
        column.prop === 'name' ? `cell-${row.id}` : '',
      );
      const wrapper = mountTable({
        data,
        columns: [
          { prop: 'id', label: 'ID' },
          { prop: 'name', label: 'Name' },
        ],
      });

      try {
        await flush();
        await wrapper.setProps({ cellStyle, cellClassName });
        await flush();

        for (const callback of [cellStyle, cellClassName]) {
          for (const [rowIndex, row] of data.entries()) {
            for (const [columnIndex, prop] of ['id', 'name'].entries()) {
              expect(callback).toHaveBeenCalledWith({
                row,
                column: expect.objectContaining({ prop }),
                rowIndex,
                columnIndex,
              });
            }
          }
        }
        cellStyle.mockClear();
        cellClassName.mockClear();
        await wrapper.setProps({ cellStyle: null, cellClassName: '' });
        await flush();
        expect(cellStyle).not.toHaveBeenCalled();
        expect(cellClassName).not.toHaveBeenCalled();
      } finally {
        wrapper.unmount();
      }
    });

    it('headerRowClassName 函数只依赖 rowIndex', async () => {
      const seen = [];

      const wrapper = mountTable({
        data: [{ id: 1, name: 'a' }],
        columns: [{ prop: 'name', label: 'Name' }],
        headerRowClassName: (scope) => {
          seen.push(scope);

          return scope.rowIndex === 0 ? 'hr0' : '';
        },
      });

      await flush();

      expect(seen[0]).toEqual({ rowIndex: 0 });
      wrapper.unmount();
    });

    it('headerCellClassName.row 为列配置列表', async () => {
      const seen = [];

      const cols = [
        { prop: 'id', label: 'ID' },
        { prop: 'name', label: 'Name' },
      ];

      const wrapper = mountTable({
        data: [{ id: 1, name: 'a' }],
        columns: cols,
        headerCellClassName: (scope) => {
          seen.push(scope);

          return '';
        },
      });

      await flush();

      expect(seen.length).toBeGreaterThan(0);
      expect(seen[0].row.map((c) => c.prop)).toEqual(['id', 'name']);
      expect(seen[0].column.prop).toBeDefined();
      expect(seen[0]).toMatchObject({
        rowIndex: 0,
        columnIndex: expect.any(Number),
      });
      wrapper.unmount();
    });

    it('rowExpandable 优先于 expandable', async () => {
      const wrapper = mountTable({
        data: [
          { id: 'a', name: 'A' },
          { id: 'b', name: 'B' },
        ],
        columns: [
          { type: 'expand', render: ({ row }) => row.name },
          { prop: 'name' },
        ],
        expandable: () => true,
        rowExpandable: (row) => row.id === 'a',
      });

      await flush();

      const icons = wrapper.findAll('.clarity-xtable--expand-icon');

      expect(icons.length).toBe(1);
      wrapper.unmount();
    });

    it('load(row, treeNode, resolve) 由 resolve 安装子行', async () => {
      const treeNodes = [];

      const data = [{ id: 'p', name: 'parent', hasChildren: true }];

      const wrapper = mountTable({
        data,
        rowKey: 'id',
        lazy: true,
        treeProps: { children: 'children', hasChildren: 'hasChildren' },
        columns: [{ prop: 'name' }],
        load: (_row, treeNode, resolve) => {
          treeNodes.push(treeNode);
          resolve([{ id: 'c1', name: 'child' }]);
        },
      });

      await flush();

      await wrapper.vm.toggleRowExpansion(data[0], true);
      await flush();

      expect(treeNodes[0]).toMatchObject({
        loading: true,
        level: expect.any(Number),
      });
      expect(data[0].children).toEqual([
        expect.objectContaining({ id: 'c1', name: 'child' }),
      ]);
      wrapper.unmount();
    });

    it('load Promise 无兑现值时保留已写入的 children（兼容旧写法）', async () => {
      const data = [{ id: 'p', name: 'parent', hasChildren: true }];

      const wrapper = mountTable({
        data,
        rowKey: 'id',
        lazy: true,
        treeProps: { children: 'children', hasChildren: 'hasChildren' },
        columns: [{ prop: 'name' }],
        load: (row) =>
          new Promise((resolve) => {
            setTimeout(() => {
              row.children = [{ id: 'legacy', name: 'legacy-child' }];
              resolve();
            }, 0);
          }),
      });

      await flush();
      await wrapper.vm.toggleRowExpansion(data[0], true);
      await drainTimers();
      await flush();

      expect(data[0].children).toEqual([
        expect.objectContaining({ id: 'legacy', name: 'legacy-child' }),
      ]);
      wrapper.unmount();
    });
  });
});

describe('列级 Function 属性对齐', () => {
  autoCleanupDom();

  it('index 函数接收零基行号与 { row, column, $index }', async () => {
    const seen = [];

    const wrapper = mountTable({
      data: makeRows(3),
      columns: [
        {
          type: 'index',
          index: (i, scope) => {
            seen.push([i, scope]);

            return i * 10;
          },
        },
        { prop: 'name' },
      ],
      pager: false,
    });

    await flush();

    expect(seen.map(([i]) => i)).toEqual([0, 1, 2]);
    expect(seen[0][1]).toMatchObject({
      row: expect.objectContaining({ id: 'r0' }),
      column: expect.objectContaining({ type: 'index' }),
      $index: 0,
    });
    expect(
      wrapper.findAll('.clarity-xtable--row').map((r) => r.find('td').text()),
    ).toEqual(['0', '10', '20']);

    wrapper.unmount();
  });

  it('renderHeader 收到 { column, $index }', async () => {
    const seen = [];

    const wrapper = mountTable({
      data: makeRows(1),
      columns: [
        {
          prop: 'name',
          label: 'Name',
          renderHeader: (scope) => {
            seen.push(scope);

            return 'HDR';
          },
        },
      ],
    });

    await flush();

    expect(seen[0]).toMatchObject({
      column: expect.objectContaining({ prop: 'name' }),
      $index: expect.any(Number),
    });
    expect(seen[0]).not.toHaveProperty('store');
    expect(seen[0]).not.toHaveProperty('_self');
    expect(wrapper.find('thead').text()).toContain('HDR');
    wrapper.unmount();
  });

  it('selectable 构建索引时传入零基 index', async () => {
    const indexes = [];

    const wrapper = mountTable({
      data: makeRows(3),
      columns: [
        {
          type: 'selection',
          selectable: (row, index) => {
            indexes.push(index);

            return row.id !== 'r1';
          },
        },
        { prop: 'name' },
      ],
      pager: false,
    });

    await flush();

    // 索引构建 / 可选行过滤 / 单元格渲染均会调用；入参须为零基
    expect(indexes.length).toBeGreaterThan(0);
    expect([...new Set(indexes)].sort((a, b) => a - b)).toEqual([0, 1, 2]);
    wrapper.unmount();
  });

  it('虚滚窗口内 selectable 优先使用 dataIndex 而非窗口 rowIndex', async () => {
    const { defineComponent, ref } = await import('vue');
    const { mount } = await import('@vue/test-utils');
    const { renderSelectionCell } = await import(
      '../../src/components/body-td-selection'
    );
    const seen = [];

    const Host = defineComponent({
      setup() {
        return () =>
          renderSelectionCell({
            ctx: {
              shell: { props: { rowKey: 'id', selectable: null } },
              selection: {
                currentRow: ref(null),
                onCurrentChange() {},
              },
            },
            row: { id: 'r42' },
            column: {
              type: 'selection',
              selectable: (_row, index) => {
                seen.push(index);

                return true;
              },
            },
            rowIndex: 0,
            dataIndex: 42,
            onSelect() {},
          });
      },
    });

    const host = mount(Host, {
      global: {
        provide: {
          [MERGED_CHECKED_KEY_SET]: ref(new Set()),
          [MERGED_INDETERMINATE_KEY_SET]: ref(new Set()),
        },
      },
    });

    await flush();
    expect(seen).toContain(42);
    expect(seen).not.toContain(0);
    host.unmount();
  });

  it('虚滚下 formatter / render 的 index、$index 优先使用 dataIndex', async () => {
    const { defineComponent } = await import('vue');
    const { mount } = await import('@vue/test-utils');
    const { renderDataCell } = await import(
      '../../src/components/body-td-content'
    );
    const formatterIndexes = [];
    const renderIndexes = [];

    const ctx = {
      shell: {
        props: { formatter: null, cellEmptyText: '', indent: 16 },
        host: null,
        pagedData: { value: [] },
      },
      layout: {
        bodyEllipsisPropsCache: { value: new Map() },
        firstDataColumnIndex: { value: 0 },
      },
      expand: {
        isTreeMode: { value: false },
        childrenKey: { value: 'children' },
        hasChildrenKey: { value: 'hasChildren' },
      },
    };

    renderDataCell({
      ctx,
      row: { id: 'r42', name: 'A' },
      column: {
        prop: 'name',
        formatter: (_row, _col, _val, index) => {
          formatterIndexes.push(index);

          return String(index);
        },
      },
      rowIndex: 0,
      columnIndex: 0,
      columnKey: 'name',
      dataIndex: 42,
    });

    expect(formatterIndexes).toEqual([42]);

    // render 经 RenderCell 包裹，需挂载后才会执行业务函数
    const vnode = renderDataCell({
      ctx,
      row: { id: 'r42', name: 'A' },
      column: {
        prop: 'name',
        render: ({ $index }) => {
          renderIndexes.push($index);

          return String($index);
        },
      },
      rowIndex: 0,
      columnIndex: 0,
      columnKey: 'name',
      dataIndex: 42,
    });

    expect(vnode.type.name).toBe('RenderCell');
    expect(vnode.props.index).toBe(42);

    const Host = defineComponent({
      setup: () => () => vnode,
    });
    const host = mount(Host);

    await flush();
    expect(renderIndexes).toEqual([42]);
    host.unmount();
  });

  it('formatter 四参 (row, column, cellValue, index)', async () => {
    const calls = [];

    const wrapper = mountTable({
      data: [{ id: '1', name: 'A' }],
      columns: [
        {
          prop: 'name',
          formatter: (row, column, cellValue, index) => {
            calls.push({ row, column, cellValue, index });

            return `${cellValue}:${index}`;
          },
        },
      ],
    });

    await flush();

    expect(calls[0]).toMatchObject({
      cellValue: 'A',
      index: expect.any(Number),
      column: expect.objectContaining({ prop: 'name' }),
    });
    expect(wrapper.find('.clarity-xtable--body-wrapper').text()).toContain(
      'A:',
    );
    wrapper.unmount();
  });

  it('filterMethod 签名 (value, row, column)', async () => {
    const seen = [];

    const wrapper = mountTable({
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
          filterMethod: (value, row, column) => {
            seen.push({ value, row, column });

            return row.name.startsWith(value);
          },
        },
      ],
      filterOptionValues: { name: ['A'] },
    });

    await flush();

    expect(wrapper.findAll('.clarity-xtable--row')).toHaveLength(1);
    expect(seen[0]).toMatchObject({
      value: 'A',
      column: expect.objectContaining({ prop: 'name' }),
    });
    wrapper.unmount();
  });

  it('sortMethod / sortBy 行比较与多字段取值', () => {
    const rows = [
      { name: 'b', meta: { n: 2 } },
      { name: 'a', meta: { n: 1 } },
    ];

    expect(
      sortByField(rows, 'name', 'ascending', {
        sortMethod: (a, b) => a.name.localeCompare(b.name),
      }).map((r) => r.name),
    ).toEqual(['a', 'b']);

    expect(
      sortByField(rows, 'name', 'ascending', {
        sortBy: 'meta.n',
      }).map((r) => r.name),
    ).toEqual(['a', 'b']);
  });
});
