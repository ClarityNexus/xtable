import { ref, reactive, computed, effectScope, nextTick } from 'vue';
import { useTableData } from '../../src/hooks/use-table-data';
import { useTableState } from '../../src/hooks/use-table-state';
import { getRowId, isSameRowByKey } from '../../src/utils/row';
import {
  COLUMN_INDEX,
  UI_ADAPTER_KEY,
  getRowLevel,
  getRowTreeIndex,
} from '@claritynexus/shared';
import { globalConfig, testUiAdapter } from './helpers/stubs';
import { getRowsAndCols } from '../../src/utils/header';
import { flush } from './helpers/async';
import {
  makeRows,
  baseColumns,
  mountTable,
  autoCleanupDom,
} from './helpers/mount-table';

describe('功能：dataProps', () => {
  describe('rowKey', () => {
    it('历史占位 rowKey $v_id 时使用旁路内部 id', () => {
      const row = { $v_id: 'abc123', name: 'test' };
      const id = getRowId(row, '$v_id');

      expect(id).toBeTruthy();
      expect(id).not.toBe('abc123');
      expect(getRowId(row, '$v_id')).toBe(id);
    });

    it('支持函数形式提取 key', () => {
      const row = { id: 1, name: 'test' };

      const keyFn = (r) => r.id;

      expect(getRowId(row, keyFn)).toBe('1');
    });

    it('支持字符串字段名提取 key', () => {
      const row = { customId: 'x-99', name: 'test' };

      expect(getRowId(row, 'customId')).toBe('x-99');
    });

    it('isSameRowByKey 通过 rowKey 比较行是否相等', () => {
      const a = { id: 1, name: 'a' };

      const b = { id: 2, name: 'b' };

      const c = { id: 1, name: 'different name' };

      expect(isSameRowByKey(a, b, 'id')).toBe(false);
      expect(isSameRowByKey(a, c, 'id')).toBe(true);
    });
  });

  describe('columns', () => {
    it('getRowsAndCols 将列配置解析为多级表头行和叶子列', () => {
      const cols = [
        { label: '姓名', prop: 'name', width: 120 },
        { label: '年龄', prop: 'age', width: 80 },
      ];

      const { rows, cols: leafCols } = getRowsAndCols(cols);

      expect(rows).toHaveLength(1);
      expect(leafCols).toHaveLength(2);
      expect(leafCols[0][COLUMN_INDEX]).toBe(0);
      expect(leafCols[1][COLUMN_INDEX]).toBe(1);
    });

    it('getRowsAndCols 支持多级表头（children）', () => {
      const cols = [
        {
          label: '基本信息',
          children: [
            { label: '姓名', prop: 'name', width: 120 },
            { label: '年龄', prop: 'age', width: 80 },
          ],
        },
      ];

      const { rows } = getRowsAndCols(cols);

      expect(rows).toHaveLength(2);
      expect(rows[0][0].colspan).toBe(2);
    });

    it('多级表头在序号列之后仍显示分组标题', async () => {
      const wrapper = mountTable({
        data: makeRows(1),
        columns: [
          { type: 'selection' },
          { type: 'index' },
          {
            label: '产品信息',
            children: [
              { prop: 'name', label: '产品名称' },
              {
                label: '分类',
                children: [{ prop: 'id', label: '品类' }],
              },
            ],
          },
          {
            label: '销售数据',
            children: [{ prop: 'qty', label: '销量' }],
          },
        ],
      });

      await flush();

      const text = wrapper.find('.clarity-xtable--header-wrapper').text();

      expect(text).toContain('产品信息');
      expect(text).toContain('分类');
      expect(text).toContain('销售数据');
      expect(text).not.toMatch(/产品信息[\s\S]*产品信息/);

      wrapper.unmount();
    });
  });

  describe('data', () => {
    it('useTableData 的 pagedData 根据 pagination 对数据进行分页切片', () => {
      const scope = effectScope();

      const rows = Array.from({ length: 25 }, (_, i) => ({
        id: `r${i}`,
        name: `name${i}`,
      }));

      const dataSource = reactive({ data: rows });

      const emit = vi.fn();

      let api;

      scope.run(() => {
        api = useTableData({
          props: {
            pager: true,
            pageNo: 1,
            pageSize: 10,
            pageSizes: [10, 20],
            fields: { pageNo: '__page', pageSize: '__pagesize' },
            paginateSinglePage: false,
            infiniteScroll: false,
            treeProps: undefined,
            rowKey: 'id',
          },
          emit,
          dataSource,
          filteredData: ref(rows),
          expandRows: ref([]),
          insertComparisonSource: vi.fn(),
          initRowData: (r) => r,
          setDataSource: vi.fn(),
        });
      });
      expect(api.pagedData.value).toHaveLength(10);
      expect(api.pagedData.value[0].name).toBe('name0');
      api.onPageChange(2);
      expect(api.pagedData.value[0].name).toBe('name10');
      expect(api.pagedData.value).toHaveLength(10);
      scope.stop();
    });
  });
});

describe('功能：stateProps', () => {
  autoCleanupDom();

  describe('loading', () => {
    it.each([false, true])(
      'loading=%s binds the directive and reacts to state changes',
      async (loading) => {
        const update = vi.fn((el, binding) => {
          el.toggleAttribute('data-test-loading', binding.value);
        });
        const wrapper = mountTable(
          {
            data: makeRows(2),
            columns: baseColumns,
            loading,
          },
          {
            global: {
              ...globalConfig,
              provide: { [UI_ADAPTER_KEY]: testUiAdapter },
              directives: { loading: { mounted: update, updated: update } },
            },
          },
        );

        await flush();
        const root = wrapper.find('.clarity-xtable--grid').element;
        expect(update).toHaveBeenCalled();
        expect(root.hasAttribute('data-test-loading')).toBe(loading);
        update.mockClear();
        await wrapper.setProps({ loading: !loading });
        await flush();
        expect(update.mock.calls.at(-1)[1].value).toBe(!loading);
        expect(update.mock.calls.at(-1)[1].oldValue).toBe(loading);
        expect(root.hasAttribute('data-test-loading')).toBe(!loading);
        wrapper.unmount();
      },
    );
  });

  describe('highlightCurrentRow', () => {
    it('highlightCurrentRow 为 true 且 currentRowKey 匹配时行有 current class', async () => {
      const wrapper = mountTable({
        data: makeRows(3),
        columns: baseColumns,
        highlightCurrentRow: true,
        currentRowKey: 'r1',
      });

      await flush();

      const currentRows = wrapper.findAll('.clarity-xtable--row-current');

      expect(currentRows).toHaveLength(1);

      wrapper.unmount();
    });

    it('highlightCurrentRow 为 false 时无 current class', async () => {
      const wrapper = mountTable({
        data: makeRows(3),
        columns: baseColumns,
        highlightCurrentRow: false,
        currentRowKey: 'r1',
      });

      await flush();

      expect(wrapper.findAll('.clarity-xtable--row-current')).toHaveLength(0);

      wrapper.unmount();
    });

    it('currentRowKey 受控时高亮跟 prop；setCurrentRow 不改高亮直到 prop 更新', async () => {
      const wrapper = mountTable({
        data: makeRows(3),
        columns: baseColumns,
        highlightCurrentRow: true,
        currentRowKey: 'r0',
      });

      await flush();

      expect(
        wrapper.find('.clarity-xtable--row-current').attributes('data-v-row-key'),
      ).toBe('r0');

      wrapper.vm.setCurrentRow(wrapper.vm.dataSource.data[1]);
      await flush();

      expect(
        wrapper.find('.clarity-xtable--row-current').attributes('data-v-row-key'),
      ).toBe('r0');
      expect(wrapper.emitted('current-change')?.at(-1)?.[0]?.id).toBe('r1');

      await wrapper.setProps({ currentRowKey: 'r1' });
      await flush();

      expect(
        wrapper.find('.clarity-xtable--row-current').attributes('data-v-row-key'),
      ).toBe('r1');

      wrapper.unmount();
    });
  });
});

describe('initRowData 行数据初始化', () => {
  function setup({ columns, propsOverrides = {} }) {
    const props = reactive({
      rowKey: 'id',
      virtualized: false,
      virtualScrollY: false,
      ...propsOverrides,
    });

    const tableColumns = ref(columns);

    const emit = vi.fn();

    const scope = effectScope();

    let state;

    scope.run(() => {
      state = useTableState({
        props,
        emit,
        tableColumns,
      });
    });

    return { props, emit, scope, state };
  }

  it('initRowData 注入旁路 level，treeIndex 注入旁路 treeIndex', () => {
    const { props, scope, state } = setup({ columns: [] });

    props.treeIndex = true;

    const rows = [{ id: 'p', children: [{ id: 'c' }] }];

    state.setDataSource({ data: rows });

    expect(getRowLevel(rows[0])).toBe(0);
    expect(getRowTreeIndex(rows[0])).toBe('1');
    expect(rows[0].$v_level).toBeUndefined();
    expect(rows[0].$v_index).toBeUndefined();
    expect(getRowLevel(rows[0].children[0])).toBe(1);
    expect(getRowTreeIndex(rows[0].children[0])).toBe('1.1');

    scope.stop();
  });

  it('initRowData 平铺根行复用行对象并换新数组引用', () => {
    const { scope, state } = setup({ columns: [] });
    const rows = [{ id: 'a' }, { id: 'b' }];

    state.setDataSource({ data: rows });

    expect(state.dataSource.data).not.toBe(rows);
    expect(state.dataSource.data[0]).toBe(rows[0]);
    expect(state.dataSource.data[1]).toBe(rows[1]);
    expect(state.dataSource.data).toHaveLength(2);

    scope.stop();
  });

  it('treeIndex switching defers index injection until data is reinitialized', async () => {
    const { props, scope, state } = setup({ columns: [] });

    props.treeIndex = false;

    const rows = [{ id: 'p', children: [{ id: 'c1' }, { id: 'c2' }] }];

    state.setDataSource({ data: rows });

    expect(getRowTreeIndex(rows[0])).toBeUndefined();
    expect(getRowTreeIndex(rows[0].children[0])).toBeUndefined();

    props.treeIndex = true;

    await nextTick();

    // treeIndex 动态切换不会重新注入（已处理数据不会重复注入）
    expect(getRowTreeIndex(rows[0])).toBeUndefined();
    expect(getRowTreeIndex(rows[0].children[0])).toBeUndefined();
    expect(getRowTreeIndex(rows[0].children[1])).toBeUndefined();
    state.setDataSource({ data: rows });
    expect(getRowTreeIndex(rows[0])).toBe('1');
    expect(rows[0].children.map((row) => getRowTreeIndex(row))).toEqual([
      '1.1',
      '1.2',
    ]);
    expect(rows[0].$v_index).toBeUndefined();

    scope.stop();
  });
});
