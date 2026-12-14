import { defineComponent, ref, nextTick, h } from 'vue';
import { mount } from '@vue/test-utils';
import { useSort } from '@claritynexus/xtable/internal/hooks/use-sort';

const worker = vi.hoisted(() => ({ exec: vi.fn() }));
vi.mock('@claritynexus/xtable/internal/hooks/use-filter-worker', () => ({
  useFilterWorker: () => ({
    execWorkerFilter: worker.exec,
    releaseWorker: vi.fn(),
  }),
}));

const source = [
  { region: '东', category: 'A', amount: 10, quantity: 1 },
  { region: '西', category: 'A', amount: 20, quantity: 2 },
  { region: '东', category: 'B', amount: 30, quantity: 3 },
  { region: '西', category: 'B', amount: 40, quantity: 4 },
];

describe('core ordinary sort view', () => {
  it('普通表格无排序保留数组引用与可写入口', async () => {
    const dataSource = { data: source };
    let hook;
    const wrapper = mount(
      defineComponent({
        setup() {
          hook = useSort({
            props: {},
            emit: vi.fn(),
            dataSource,
            execFilter: (rows) => ({ result: rows }),
            filterMap: new Map(),
            controlledFilterMap: new Map(),
            tableColumns: ref([]),
            getColumnByField: () => null,
            orderRows: (rows) => rows,
          });
          return () => h('div');
        },
      }),
    );
    try {
      hook.runFilterSortPipeline(false);
      expect(hook.filteredData.value).toBe(source);
      hook.filteredData.value = source.slice(0, 1);
      await nextTick();
      expect(hook.getFilteredAndSortedData()).toHaveLength(1);
    } finally {
      wrapper.unmount();
    }
  });
});
