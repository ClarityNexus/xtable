import { ref, h, Fragment } from 'vue';
import {
  resolveDisplayValue,
  resolveCellStyleAndClass,
} from '../../src/utils/cell';
import { renderDataCell } from '../../src/components/body-td-content';

describe('功能：renderProps', () => {
  it('skips empty decorations without bypassing configured callbacks', () => {
    const scope = {
      row: { name: 'plain' },
      col: { prop: 'name' },
      rowIndex: 2,
      columnIndex: 3,
    };
    expect(resolveCellStyleAndClass(scope)).toEqual({
      style: null,
      className: '',
    });
    const cellStyle = vi.fn(() => ({ color: 'red' }));
    const cellClassName = vi.fn(() => 'custom');
    expect(
      resolveCellStyleAndClass({ ...scope, cellStyle, cellClassName }),
    ).toEqual({ style: { color: 'red' }, className: 'custom' });
    expect(cellStyle).toHaveBeenCalledWith({
      row: scope.row,
      column: scope.col,
      rowIndex: 2,
      columnIndex: 3,
    });
    const decoration = { override: true, className: 'plugin' };
    cellStyle.mockClear();
    expect(resolveCellStyleAndClass({ ...scope, cellStyle, decoration })).toBe(
      decoration,
    );
    expect(cellStyle).not.toHaveBeenCalled();
  });

  it('returns undecorated content without an extra Fragment', () => {
    const ctx = {
      shell: { props: { cellEmptyText: '-' }, host: null, pagedData: ref([]) },
      layout: {
        bodyEllipsisPropsCache: ref(new Map([['name', { ellipsis: {} }]])),
        firstDataColumnIndex: ref(0),
      },
      expand: {
        isTreeMode: ref(false),
        childrenKey: ref('children'),
        hasChildrenKey: ref('hasChildren'),
      },
    };
    const options = {
      ctx,
      row: { name: 'plain' },
      column: { prop: 'name' },
      columnKey: 'name',
      rowIndex: 0,
      dataIndex: 0,
      columnIndex: 0,
    };

    const plain = renderDataCell(options);
    expect(plain).toBe('plain');

    const custom = h('button', 'custom');
    const customNode = renderDataCell({
      ...options,
      column: { render: () => custom },
    });
    expect(customNode.type.name).toBe('RenderCell');
    expect(customNode.props.renderer()).toBe(custom);

    const decorated = renderDataCell({
      ...options,
      column: { prop: 'name', drag: true },
    });
    expect(decorated.type).toBe(Fragment);
    expect(decorated.children[0].props.class).toBe(
      'clarity-xtable--drag-handle',
    );
  });

  describe('formatter', () => {
    it('resolveDisplayValue 调用列 formatter 格式化值', () => {
      const col = {
        formatter: (row, column, rawValue) => `${rawValue} 元`,
        label: '金额',
        prop: 'amount',
      };

      expect(resolveDisplayValue({ amount: 100 }, col, 100, 0)).toBe('100 元');
    });

    it('没有列 formatter 时使用表格级 formatter', () => {
      const tableFormatter = (row, column, value) => `${column.prop}:${value}`;

      expect(
        resolveDisplayValue({ name: 'A' }, { prop: 'name' }, 'A', {
          index: 0,
          tableFormatter,
        }),
      ).toBe('name:A');
    });

    it('列 formatter 优先于表格级 formatter', () => {
      const col = {
        prop: 'name',
        formatter: (_row, _column, value) => `列${value}`,
      };

      const tableFormatter = () => '表';

      expect(
        resolveDisplayValue({}, col, 'A', {
          index: 0,
          tableFormatter,
        }),
      ).toBe('列A');
    });
  });

  describe('cellEmptyText', () => {
    it('resolveDisplayValue preserves null without a formatter', () => {
      expect(resolveDisplayValue({}, {}, null, {})).toBeNull();
    });
  });
});
