import { mountTable, autoCleanupDom, makeRows } from './helpers/mount-table';
import { flush } from './helpers/async';
import {
  MERGED_CHECKED_KEY_SET,
  MERGED_INDETERMINATE_KEY_SET,
} from '../../src/constants/inject';
import { sortByField } from '../../src/utils/sort';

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
      wrapper
        .findAll('.clarity-xtable--row')
        .map((r) => r.find('td').text()),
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
    const { renderDataCell } = await import('../../src/components/body-td-content');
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
