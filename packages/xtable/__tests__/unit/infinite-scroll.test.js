import { ref, reactive, effectScope } from 'vue';
import { useTableData } from '../../src/hooks/use-table-data';

describe('功能：infiniteScrollProps', () => {
  describe('infiniteScroll', () => {
    it('infiniteScroll 为 true 时不显示分页器且不分页切割数据', () => {
      const scope = effectScope();

      const rows = Array.from({ length: 30 }, (_, i) => ({
        id: `r${i}`,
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
            infiniteScroll: true,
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
      expect(api.pagedData.value).toHaveLength(30);
      scope.stop();
    });

    it('onInfiniteScroll 递增页码并 emit infinite-load', () => {
      const scope = effectScope();

      const rows = Array.from({ length: 10 }, (_, i) => ({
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
            infiniteScroll: true,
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
      api.onInfiniteScroll();
      expect(emit).toHaveBeenCalledWith('infinite-load');
      expect(api.pagination.__page).toBe(2);
      scope.stop();
    });
  });
});
