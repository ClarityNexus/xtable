import { ref, h, Fragment } from 'vue';
import {
  resolveDisplayValue,
  resolveCellStyleAndClass,
} from '../../src/utils/cell';
import { renderDataCell } from '../../src/components/body-td-content';
import { flush } from './helpers/async';
import {
  makeRows,
  baseColumns,
  mountTable,
  autoCleanupDom,
} from './helpers/mount-table';

describe('功能：renderProps', () => {
  it('uses the same centered selection container for grouped headers and rows', async () => {
    const wrapper = mountTable({
      data: [{ id: '1', name: 'A' }],
      columns: [
        { type: 'selection', fixed: 'left' },
        {
          label: 'Product',
          children: [{ prop: 'name', label: 'Name' }],
        },
      ],
    });
    await flush();
    const header = wrapper.find('th[rowspan="2"]');
    expect(
      header
        .find('.clarity-xtable--cell-content.clarity-xtable--cell-selection')
        .exists(),
    ).toBe(true);
    expect(wrapper.find('td .clarity-xtable--cell-selection').exists()).toBe(
      true,
    );
    expect(
      wrapper
        .find('th:not([rowspan]) .clarity-xtable--cell-selection')
        .exists(),
    ).toBe(false);
    wrapper.unmount();
  });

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

describe('渲染效果（组件级）', () => {
  autoCleanupDom();

  const columns = [
    { type: 'index', key: 'index' },
    { prop: 'name', label: '名称', key: 'name' },
  ];

  it('applies numeric column spans and numeric zero without a callback', async () => {
    const wrapper = mountTable({
      data: [{ id: '1', name: 'merged', hidden: 'covered', tail: 'tail' }],
      columns: [
        { prop: 'name', colSpan: 2, rowSpan: 8 },
        { prop: 'hidden', colSpan: 0, rowSpan: 0 },
        { prop: 'tail' },
      ],
    });
    await flush();
    const merged = wrapper.find('td[data-v-col-key="name"]');
    expect(merged.attributes('colspan')).toBe('2');
    expect(merged.attributes('rowspan')).toBe('1');
    expect(wrapper.find('td[data-v-col-key="hidden"]').exists()).toBe(false);
    expect(wrapper.find('td[data-v-col-key="tail"]').text()).toBe('tail');
    wrapper.unmount();
  });

  it('keeps duplicate-field headers aligned after column updates', async () => {
    const number = { prop: 'bookingDemandNo', label: 'Booking', width: 130 };
    const status = { prop: 'status', label: 'Status', width: 120 };
    const remark = {
      prop: 'bookingDemandNo',
      label: 'Remark',
      width: 180,
      formatter: () => 'View',
    };
    const wrapper = mountTable({
      data: [{ id: '1', bookingDemandNo: 'BO1', status: 'Submitted' }],
      columns: [status, number, remark],
    });

    await flush();
    await wrapper.setProps({ columns: [number, status, remark] });
    await flush();

    const headers = wrapper.findAll('th[data-v-col-key]');
    const cells = wrapper.findAll('tbody tr:first-child td[data-v-col-key]');
    const keys = headers.map((header) => header.attributes('data-v-col-key'));

    expect(new Set(keys).size).toBe(3);
    expect(headers.map((header) => header.text())).toEqual([
      'Booking',
      'Status',
      'Remark',
    ]);
    expect(cells.map((cell) => cell.attributes('data-v-col-key'))).toEqual(
      keys,
    );
    expect(cells.map((cell) => cell.text())).toEqual([
      'BO1',
      'Submitted',
      'View',
    ]);

    await headers[0].trigger('click');
    expect(wrapper.emitted('header-click').at(-1)[0].label).toBe('Booking');
    await headers[2].trigger('click');
    expect(wrapper.emitted('header-click').at(-1)[0].label).toBe('Remark');

    wrapper.unmount();
  });

  it('formatter 把后缀写进单元格', async () => {
    const wrapper = mountTable({
      data: [{ id: '1', name: '甲' }],
      columns,
      formatter: (_row, _column, value) =>
        value == null ? value : `${value}(格式化)`,
    });

    await flush();

    expect(wrapper.text()).toContain('甲(格式化)');

    wrapper.unmount();
  });

  it('cellProps 按列写入单元格样式', async () => {
    const wrapper = mountTable({
      data: [{ id: '1', name: '甲' }],
      columns,
      cellProps: (_row, column) =>
        column?.prop === 'name'
          ? { style: { backgroundColor: 'rgb(255, 244, 229)' } }
          : {},
    });

    await flush();

    const cell = wrapper.find('td[data-v-col-key="name"]');

    expect(cell.attributes('style') || '').toContain('255, 244, 229');

    wrapper.unmount();
  });

  it('列 index 偏移优先于 treeIndex', async () => {
    const wrapper = mountTable({
      data: [
        {
          id: 'p1',
          name: 'P',
          children: [{ id: 'c1', name: 'C' }],
        },
      ],
      columns,
      treeIndex: true,
      treeProps: { children: 'children' },
      defaultExpandAll: true,
    });

    await flush();

    await wrapper.setProps({
      columns: [
        { type: 'index', key: 'index', index: 10 },
        { prop: 'name', label: '名称', key: 'name' },
      ],
    });
    await flush();

    const indexes = wrapper
      .findAll('.clarity-xtable--row td')
      .map((cell) => cell.text());

    // number index 为 零基行号 + index → 0 + 10
    expect(indexes[0]).toBe('10');

    wrapper.unmount();
  });

  it('默认单行省略渲染文本，不在表体挂 Typography', async () => {
    const wrapper = mountTable({
      data: [{ id: '1', name: '甲' }],
      columns,
    });

    await flush();

    const body = wrapper.find('.clarity-xtable--body-wrapper');

    expect(body.find('.clarity-typography').exists()).toBe(false);
    const text = body.find('.clarity-xtable--cell-text');

    expect(text.exists()).toBe(true);
    expect(text.classes()).toContain('clarity-xtable--body-cell');
    expect(text.classes()).not.toContain('clarity-xtable--cell-content');
    expect(text.element.tagName).toBe('TD');
    expect(text.find('.clarity-xtable--cell-content').exists()).toBe(false);
    expect(text.text()).toBe('甲');

    wrapper.unmount();
  });

  it('滚动中多行 ellipsis 改走纯文本，停下后恢复 Typography', async () => {
    const wrapper = mountTable({
      data: Array.from({ length: 40 }, (_, i) => ({
        id: String(i),
        name: `row-${i}`,
      })),
      columns: [
        { prop: 'name', label: '名称', key: 'name', ellipsis: { rows: 2 } },
      ],
      height: 200,
      virtualScrollY: true,
    });

    await flush();

    const body = wrapper.find('.clarity-xtable--body-wrapper');

    expect(body.find('.clarity-typography').exists()).toBe(true);

    Object.defineProperty(body.element, 'clientHeight', { value: 200 });
    Object.defineProperty(body.element, 'clientWidth', { value: 600 });
    body.element.scrollTop = 80;
    await body.trigger('scroll');
    await flush();

    expect(wrapper.find('.clarity-xtable--grid').classes()).toContain(
      'clarity-xtable--scrolling',
    );
    expect(body.find('.clarity-typography').exists()).toBe(false);

    await new Promise((resolve) => setTimeout(resolve, 160));
    await flush();

    expect(body.find('.clarity-typography').exists()).toBe(true);

    wrapper.unmount();
  });

  it('滚动中自定义 render 改走展示文本，停下后恢复节点', async () => {
    const wrapper = mountTable({
      data: Array.from({ length: 40 }, (_, i) => ({
        id: String(i),
        status: 'on',
      })),
      columns: [
        {
          prop: 'status',
          label: '状态',
          key: 'status',
          render: ({ row }) =>
            h('span', { class: 'status-tag' }, `${row.status}-tag`),
        },
      ],
      height: 200,
      virtualScrollY: true,
    });

    await flush();

    const body = wrapper.find('.clarity-xtable--body-wrapper');

    expect(body.find('.status-tag').exists()).toBe(true);
    expect(body.find('td[data-v-col-key="status"]').text()).toBe('on-tag');

    Object.defineProperty(body.element, 'clientHeight', { value: 200 });
    Object.defineProperty(body.element, 'clientWidth', { value: 600 });
    body.element.scrollTop = 80;
    await body.trigger('scroll');
    await flush();

    expect(wrapper.find('.clarity-xtable--grid').classes()).toContain(
      'clarity-xtable--scrolling',
    );
    expect(body.find('.status-tag').exists()).toBe(false);
    expect(body.find('td[data-v-col-key="status"]').text()).toBe('on');

    await new Promise((resolve) => setTimeout(resolve, 160));
    await flush();

    expect(body.find('.status-tag').exists()).toBe(true);
    expect(body.find('td[data-v-col-key="status"]').text()).toBe('on-tag');

    wrapper.unmount();
  });

  it('滚动中 formatter 文本保持格式化结果', async () => {
    const wrapper = mountTable({
      data: Array.from({ length: 40 }, (_, i) => ({
        id: String(i),
        category: 'home',
      })),
      columns: [
        {
          prop: 'category',
          label: '品类',
          key: 'category',
          formatter: (_row, _col, val) => `${val}-label`,
        },
      ],
      height: 200,
      virtualScrollY: true,
    });

    await flush();

    const body = wrapper.find('.clarity-xtable--body-wrapper');

    expect(body.find('td[data-v-col-key="category"]').text()).toBe(
      'home-label',
    );

    Object.defineProperty(body.element, 'clientHeight', { value: 200 });
    Object.defineProperty(body.element, 'clientWidth', { value: 600 });
    body.element.scrollTop = 80;
    await body.trigger('scroll');
    await flush();

    expect(wrapper.find('.clarity-xtable--grid').classes()).toContain(
      'clarity-xtable--scrolling',
    );
    expect(body.find('td[data-v-col-key="category"]').text()).toBe(
      'home-label',
    );

    wrapper.unmount();
  });

  it('多行 ellipsis 仍挂 Typography', async () => {
    const wrapper = mountTable({
      data: [{ id: '1', name: '甲' }],
      columns: [
        { type: 'index', key: 'index' },
        { prop: 'name', label: '名称', key: 'name', ellipsis: { rows: 2 } },
      ],
    });

    await flush();

    expect(
      wrapper
        .find('.clarity-xtable--body-wrapper .clarity-typography')
        .exists(),
    ).toBe(true);

    wrapper.unmount();
  });

  it('列 colSpan / rowSpan 写到单元格上', async () => {
    const wrapper = mountTable({
      data: [
        { id: '1', name: '甲', city: '沪' },
        { id: '2', name: '乙', city: '京' },
      ],
      columns: [
        { prop: 'name', label: '名称', key: 'name', colSpan: () => 2 },
        { prop: 'city', label: '城市', key: 'city', colSpan: () => 0 },
        {
          prop: 'id',
          label: 'ID',
          key: 'id',
          rowSpan: (_row, rowIndex) => (rowIndex === 0 ? 2 : 0),
        },
      ],
    });

    await flush();

    expect(
      wrapper.find('td[data-v-col-key="name"]').attributes('colspan'),
    ).toBe('2');
    expect(wrapper.find('td[data-v-col-key="city"]').exists()).toBe(false);
    expect(wrapper.find('td[data-v-col-key="id"]').attributes('rowspan')).toBe(
      '2',
    );

    wrapper.unmount();
  });
});

describe('空状态（组件级）', () => {
  autoCleanupDom();

  it('data 为空时渲染 emptyText', async () => {
    const wrapper = mountTable({
      data: [],
      columns: baseColumns,
      emptyText: '暂无数据',
    });

    await flush();

    expect(wrapper.find('.clarity-xtable--empty').exists()).toBe(true);
    expect(wrapper.text()).toContain('暂无数据');

    wrapper.unmount();
  });

  it('empty 插槽覆盖默认空状态', async () => {
    const wrapper = mountTable(
      {
        data: [],
        columns: baseColumns,
      },
      {
        slots: { empty: '<div class="custom-empty">EMPTY</div>' },
      },
    );

    await flush();

    expect(wrapper.find('.custom-empty').exists()).toBe(true);

    wrapper.unmount();
  });
});

describe('加载状态（组件级）', () => {
  autoCleanupDom();

  it('loading 插槽在加载时覆盖表格，结束后移除并保留数据', async () => {
    const wrapper = mountTable(
      { data: makeRows(2), columns: baseColumns, loading: false },
      { slots: { loading: '<div class="custom-loading">LOADING</div>' } },
    );

    await flush();
    expect(wrapper.find('.custom-loading').exists()).toBe(false);

    await wrapper.setProps({ loading: true });
    await flush();
    expect(wrapper.find('.clarity-xtable--loading[role="status"]').text()).toBe(
      'LOADING',
    );
    expect(wrapper.findAll('tr[data-v-row-key]')).toHaveLength(2);

    await wrapper.setProps({ loading: false });
    await flush();
    expect(wrapper.find('.custom-loading').exists()).toBe(false);
    expect(wrapper.findAll('tr[data-v-row-key]')).toHaveLength(2);

    wrapper.unmount();
  });
});
