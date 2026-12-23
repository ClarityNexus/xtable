import { ref, reactive, effectScope } from 'vue';
import { clarityTableProps } from '../../src/interface';
import { useTableData } from '../../src/hooks/use-table-data';
import { flush } from './helpers/async';
import {
  makeRows,
  baseColumns,
  mountTable,
  autoCleanupDom,
} from './helpers/mount-table';

describe('功能：paginationProps', () => {
  describe('remote', () => {
    autoCleanupDom();

    it('服务端单页数据不再次切片，并保留总数与分页通知', async () => {
      const rows = makeRows(10);
      const wrapper = mountTable({
        data: rows,
        columns: baseColumns,
        remote: true,
        pager: true,
        pageNo: 2,
        pageSize: 10,
        total: 35,
      });

      await flush();
      expect(wrapper.findAll('tbody tr[data-v-row-key]')).toHaveLength(10);
      expect(wrapper.find('.clarity-pager').exists()).toBe(true);

      wrapper.vm.page(3);
      await flush();
      expect(wrapper.findAll('tbody tr[data-v-row-key]')).toHaveLength(10);

      await wrapper.setProps({
        data: makeRows(5),
        pageNo: 4,
        pageSize: 5,
      });
      await flush();
      expect(wrapper.findAll('tbody tr[data-v-row-key]')).toHaveLength(5);
      wrapper.unmount();
    });

    it('远程分页使用服务端总数，切回本地后恢复切片', async () => {
      const scope = effectScope();
      const rows = makeRows(12);
      const props = reactive({
        remote: true,
        total: 50,
        pager: true,
        pageNo: 2,
        pageSize: 5,
        fields: { pageNo: 'currentPage', pageSize: 'perPage' },
        rowKey: 'id',
      });
      const emit = vi.fn();
      const groupPagination = ref(true);
      const leadingRows = ref([]);
      let api;

      scope.run(() => {
        api = useTableData({
          props,
          emit,
          dataSource: reactive({ data: rows }),
          filteredData: ref(rows),
          expandRows: ref([]),
          leadingRows,
          groupPagination,
          extension: { overlay: { paginationGroups: (data) => [data] } },
        });
      });

      expect(api.displayTotal.value).toBe(50);
      expect(api.pagedData.value).toHaveLength(12);
      api.onPageChange(4);
      expect(emit).toHaveBeenCalledWith('page-change', 4);
      expect(emit).toHaveBeenCalledWith('update:page', 4);
      expect(api.pagedData.value).toHaveLength(12);
      props.remote = false;
      api.setPageNo(1);
      await flush();
      expect(api.displayTotal.value).toBe(1);
      expect(api.pagedData.value).toHaveLength(12);
      groupPagination.value = false;
      leadingRows.value = null;
      api.setPageNo(2);
      expect(api.pagedData.value.map((row) => row.id)).toEqual(
        rows.slice(5, 10).map((row) => row.id),
      );
      scope.stop();
    });
  });

  describe('pager', () => {
    it('pager 为 false 时不显示分页且不分页切割数据', () => {
      const scope = effectScope();

      const rows = Array.from({ length: 25 }, (_, i) => ({
        id: `r${i}`,
        name: `name${i}`,
      }));

      const dataSource = reactive({ data: rows });

      let api;

      scope.run(() => {
        api = useTableData({
          props: {
            pager: false,
            pageNo: 1,
            pageSize: 10,
            pageSizes: [10, 20],
            fields: { pageNo: '__page', pageSize: '__pagesize' },
            paginateSinglePage: false,
            infiniteScroll: false,
            treeProps: undefined,
            rowKey: 'id',
          },
          emit: vi.fn(),
          dataSource,
          filteredData: ref(rows),
          expandRows: ref([]),
          insertComparisonSource: vi.fn(),
          initRowData: (r) => r,
          setDataSource: vi.fn(),
        });
      });
      expect(api.pagedData.value).toHaveLength(25);
      scope.stop();
    });

    it('pager 为 true 时按 pageSize 分页', () => {
      const scope = effectScope();

      const rows = Array.from({ length: 25 }, (_, i) => ({
        id: `r${i}`,
        name: `name${i}`,
      }));

      const dataSource = reactive({ data: rows });

      let api;

      scope.run(() => {
        api = useTableData({
          props: {
            pager: true,
            pageNo: 1,
            pageSize: 10,
            pageSizes: [10],
            fields: { pageNo: '__page', pageSize: '__pagesize' },
            paginateSinglePage: false,
            infiniteScroll: false,
            treeProps: undefined,
            rowKey: 'id',
          },
          emit: vi.fn(),
          dataSource,
          filteredData: ref(rows),
          expandRows: ref([]),
          insertComparisonSource: vi.fn(),
          initRowData: (r) => r,
          setDataSource: vi.fn(),
        });
      });
      expect(api.pagedData.value).toHaveLength(10);
      expect(api.showPager.value).toBe(true);
      scope.stop();
    });
  });

  describe('pageNo / pageSize', () => {
    it('onPageChange 更新页码并 emit page-change 和 update:page', () => {
      const scope = effectScope();

      const rows = Array.from({ length: 30 }, (_, i) => ({
        id: `r${i}`,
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
            pageSizes: [10],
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
      api.onPageChange(3);
      expect(emit).toHaveBeenCalledWith('page-change', 3);
      expect(emit).toHaveBeenCalledWith('update:page', 3);
      scope.stop();
    });

    it('pageNo 变化后切片切到对应页', async () => {
      const scope = effectScope();

      const rows = Array.from({ length: 30 }, (_, i) => ({
        id: `r${i}`,
      }));

      const dataSource = reactive({ data: rows });

      const props = reactive({
        pager: true,
        pageNo: 1,
        pageSize: 10,
        pageSizes: [10],
        fields: { pageNo: '__page', pageSize: '__pagesize' },
        paginateSinglePage: false,
        infiniteScroll: false,
        treeProps: undefined,
        rowKey: 'id',
      });

      let api;

      scope.run(() => {
        api = useTableData({
          props,
          emit: vi.fn(),
          dataSource,
          filteredData: ref(rows),
          expandRows: ref([]),
          insertComparisonSource: vi.fn(),
          initRowData: (r) => r,
          setDataSource: vi.fn(),
        });
      });

      expect(api.pagedData.value[0].id).toBe('r0');
      props.pageNo = 2;
      await flush();
      expect(api.pagedData.value[0].id).toBe('r10');
      scope.stop();
    });

    it('onSizeChange 更新每页条数并重置页码', () => {
      const scope = effectScope();

      const rows = Array.from({ length: 30 }, (_, i) => ({
        id: `r${i}`,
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
            pageSizes: [10],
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
      api.onPageChange(3);
      api.onSizeChange(20);
      expect(api.pagination.__page).toBe(1);
      expect(emit).toHaveBeenCalledWith('size-change', 20);
      expect(emit).toHaveBeenCalledWith('update:pageSize', 20);
      expect(emit).toHaveBeenCalledWith('page-change', 1);
      expect(emit).toHaveBeenCalledWith('update:page', 1);
      expect(api.pagedData.value).toHaveLength(20);
      scope.stop();
    });

    it('onSizeChange 已在第一页时只派发条数事件', () => {
      const scope = effectScope();

      const rows = Array.from({ length: 30 }, (_, i) => ({
        id: `r${i}`,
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
            pageSizes: [10],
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
      api.onSizeChange(20);
      expect(api.pagination.__page).toBe(1);
      expect(emit).toHaveBeenCalledWith('size-change', 20);
      expect(emit).toHaveBeenCalledWith('update:pageSize', 20);
      expect(emit).not.toHaveBeenCalledWith('page-change', 1);
      expect(emit).not.toHaveBeenCalledWith('update:page', 1);
      scope.stop();
    });
  });

  describe('fields', () => {
    it('fields 支持自定义分页字段名映射', () => {
      const scope = effectScope();

      const rows = Array.from({ length: 20 }, (_, i) => ({
        id: `r${i}`,
      }));

      const dataSource = reactive({ data: rows });

      let api;

      scope.run(() => {
        api = useTableData({
          props: {
            pager: true,
            pageNo: 1,
            pageSize: 5,
            pageSizes: [5],
            fields: {
              pageNo: 'currentPage',
              pageSize: 'perPage',
            },
            paginateSinglePage: false,
            infiniteScroll: false,
            treeProps: undefined,
            rowKey: 'id',
          },
          emit: vi.fn(),
          dataSource,
          filteredData: ref(rows),
          expandRows: ref([]),
          insertComparisonSource: vi.fn(),
          initRowData: (r) => r,
          setDataSource: vi.fn(),
        });
      });
      expect(api.pagination.currentPage).toBe(1);
      expect(api.pagination.perPage).toBe(5);
      expect(api.pagedData.value).toHaveLength(5);
      scope.stop();
    });
  });

  describe('paginateSinglePage', () => {
    it('paginateSinglePage 为 true 时单页数据也显示分页器', () => {
      const scope = effectScope();

      const rows = [{ id: 'r0' }, { id: 'r1' }];

      const dataSource = reactive({ data: rows });

      let api;

      scope.run(() => {
        api = useTableData({
          props: {
            pager: true,
            pageNo: 1,
            pageSize: 10,
            pageSizes: [10],
            fields: { pageNo: '__page', pageSize: '__pagesize' },
            paginateSinglePage: true,
            infiniteScroll: false,
            treeProps: undefined,
            rowKey: 'id',
          },
          emit: vi.fn(),
          dataSource,
          filteredData: ref(rows),
          expandRows: ref([]),
          insertComparisonSource: vi.fn(),
          initRowData: (r) => r,
          setDataSource: vi.fn(),
        });
      });
      expect(api.showPager.value).toBe(true);
      scope.stop();
    });
  });

  describe('paginationBehaviorOnFilter', () => {
    it('paginationBehaviorOnFilter validator 只允许 "first" 和 "current"', () => {
      const p = clarityTableProps.paginationBehaviorOnFilter;

      expect(p.validator('first')).toBe(true);
      expect(p.validator('current')).toBe(true);
      expect(p.validator('middle')).toBe(false);
    });
  });
});

describe('分页组件级行为', () => {
  autoCleanupDom();

  it('pager=true 时仅渲染当前页行，翻页后渲染下一页', async () => {
    const wrapper = mountTable({
      data: makeRows(25),
      columns: baseColumns,
      pager: true,
      total: 25,
      pageSize: 10,
    });

    await flush();

    expect(wrapper.findAll('tbody tr')).toHaveLength(10);

    const buttons = wrapper.findAll('.clarity-pager-buttons button');

    expect(buttons.map((button) => button.attributes('aria-label'))).toEqual([
      '第一页',
      '上一页',
      '下一页',
      '最后一页',
    ]);
    expect(buttons[0].attributes('disabled')).toBeDefined();
    expect(buttons[1].attributes('disabled')).toBeDefined();
    await buttons[2].trigger('click');
    await flush();
    expect(wrapper.find('tbody tr').text()).toContain('n10');

    // 通过 expose 的 page 方法翻页
    wrapper.vm.page(3);
    await flush();

    const rows = wrapper.findAll('tbody tr');

    expect(rows).toHaveLength(5);
    expect(rows[0].text()).toContain('n20');

    wrapper.unmount();
  });
});
