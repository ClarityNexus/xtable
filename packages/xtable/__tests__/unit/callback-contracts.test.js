// 回调参数和列级函数契约
import { flush } from './helpers/async';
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
});

describe('列级 Function 属性对齐', () => {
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

  it('sortMethod / sortBy 行比较与嵌套字段取值', () => {
    const rows = [
      { name: 'b', meta: { n: 1 } },
      { name: 'a', meta: { n: 2 } },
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
    ).toEqual(['b', 'a']);
  });
});
