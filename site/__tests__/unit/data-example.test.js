import { ref, reactive, nextTick, h } from 'vue';
import { mount } from '@vue/test-utils';
import {
  mountTable,
  autoCleanupDom,
} from '@claritynexus/xtable/testing/helpers/mount-table';
import { flush } from '@claritynexus/xtable/testing/helpers/async';
import DataExample from '../../src/components/data.vue';
import { SITE_KEY } from '../../src/hooks/site-key';
import { createDataSourceActions } from '../../src/hooks/handlers/actions';

function mountExample() {
  const original = [{ id: 1, name: 'Original', salesQty: 1 }];
  const table = mountTable({
    data: original,
    total: 1,
    columns: [
      { prop: 'name', label: 'Name' },
      { prop: 'salesQty', label: 'Sales' },
    ],
  });
  const message = ref('');
  const log = vi.fn((value) => {
    message.value = value;
  });
  const context = reactive({
    tableRef: ref(table.vm),
    displayData: original,
    computedRowKey: 'id',
    showPager: false,
    paginateSinglePage: false,
    usePageNo: false,
    useFields: false,
    showLoading: false,
    useRowKeyFn: false,
    dataActionMessage: message,
    handlers: createDataSourceActions(
      {
        tableRef: ref(table.vm),
        tableData: ref(original),
        useInfiniteScroll: ref(false),
        infiniteData20: ref([]),
      },
      log,
    ),
  });
  const example = mount(DataExample, {
    global: {
      provide: { [SITE_KEY]: context },
      stubs: {
        Layout: {
          render: function () {
            return h('div', this.$slots.default?.());
          },
        },
        PanelGroup: {
          render: function () {
            return h('div', this.$slots.default?.());
          },
        },
        SwitchRow: true,
        'ui-input-number': true,
        'ui-button': {
          render: function () {
            return h('button', this.$slots.default?.());
          },
        },
      },
    },
  });
  const click = async (label) => {
    await example
      .findAll('button')
      .find((button) => button.text() === label)
      .trigger('click');
    await flush();
  };
  return { table, example, context, log, click };
}

describe('data site controls', () => {
  autoCleanupDom();

  it('updates and removes current rows after replacing the source', async () => {
    const { table, example, click } = mountExample();
    await click('setDataSource(10行)');
    expect(table.findAll('tbody tr')).toHaveLength(10);
    expect(example.text()).toContain('首行 key：501');
    await click('更新行');
    expect(table.find('tbody tr').text()).toContain('【已更新】【替换】产品1');
    expect(table.vm.dataSource.data[0].salesQty).toBe(999);
    await click('删除行');
    expect(table.findAll('tbody tr')).toHaveLength(9);
    await click('插入行');
    expect(table.findAll('tbody tr')).toHaveLength(10);
    expect(table.findAll('tbody tr').at(-1).text()).toContain('【新插入行】');
    await click('更新行');
    expect(table.vm.dataSource.data[0].name).toContain('【已更新】【已更新】');
    await click('insertRow(追加1行)');
    expect(table.findAll('tbody tr')).toHaveLength(11);
    expect(table.findAll('tbody tr').at(-1).text()).toContain('【追加】');
    example.unmount();
    table.unmount();
  });

  it('shows query and cleaning results for the current source without mutating it', async () => {
    const { table, example, context, click } = mountExample();
    await click('setDataSource(10行)');
    await click('查看 dataSource');
    expect(example.find('[role="status"]').text()).toBe(
      'dataSource: data=10 rows, total=10',
    );
    await click('清洗虚拟属性');
    expect(example.find('[role="status"]').text()).toContain('10 rows cleaned');
    expect(table.findAll('tbody tr')).toHaveLength(10);
    context.computedRowKey = (row) => `fn-${row.id}`;
    await nextTick();
    expect(example.text()).toContain('首行 key：fn-501');
    example.unmount();
    table.unmount();
  });

  it('clears the source, reports zero total and permits inserting again', async () => {
    const { table, example, log, click } = mountExample();
    await click('resetDataSource');
    expect(table.vm.dataSource).toMatchObject({ data: [], total: 0 });
    expect(example.text()).toContain('首行 key：无数据');
    await click('更新行');
    expect(log).toHaveBeenLastCalledWith('updateRow: no rows');
    await click('删除行');
    expect(log).toHaveBeenLastCalledWith('removeRow: no rows');
    await click('查看 dataSource');
    expect(example.find('[role="status"]').text()).toBe(
      'dataSource: data=0 rows, total=0',
    );
    await click('清洗虚拟属性');
    expect(example.find('[role="status"]').text()).toContain('0 rows cleaned');
    await click('插入行');
    await click('更新行');
    expect(table.find('tbody tr').text()).toContain('【已更新】【新插入行】');
    await click('删除行');
    expect(table.vm.dataSource.data).toHaveLength(0);
    example.unmount();
    table.unmount();
  });
});
