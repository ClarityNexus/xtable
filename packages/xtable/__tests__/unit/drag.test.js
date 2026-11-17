import { h, effectScope } from 'vue';
import Sortable from 'sortablejs';
import { useDragSort } from '../../src/hooks/use-drag-sort';
import { flush } from './helpers/async';
import {
  makeRows,
  baseColumns,
  mountTable,
  autoCleanupDom,
} from './helpers/mount-table';

vi.mock('sortablejs', () => ({
  default: { create: vi.fn((el) => ({ el, destroy: vi.fn() })) },
}));

beforeEach(() => Sortable.create.mockClear());

describe('功能：dragProps', () => {
  describe('useDragSort', () => {
    it('不传 el 时不创建 Sortable 实例', async () => {
      const scope = effectScope();
      const { initRowDrag } = scope.run(() =>
        useDragSort({
          props: {
            rowDrag: true,
            sortableOptions: null,
          },
        }),
      );
      try {
        await initRowDrag();
        expect(Sortable.create).not.toHaveBeenCalled();
      } finally {
        scope.stop();
      }
    });
  });
});

describe('rowDrag 行拖拽（组件级）', () => {
  autoCleanupDom();

  it('rowDrag=true 自动注入拖拽列并渲染 drag-handle', async () => {
    const wrapper = mountTable({
      data: makeRows(3),
      columns: [{ prop: 'name', label: '名称', key: 'name' }],
      rowDrag: true,
    });

    await flush();

    const handles = wrapper.findAll('.clarity-xtable--drag-handle');

    expect(handles).toHaveLength(3);

    wrapper.unmount();
  });

  it('renderDragIcon 自定义拖拽图标', async () => {
    const wrapper = mountTable({
      data: makeRows(2),
      columns: [{ prop: 'name', label: '名称', key: 'name' }],
      rowDrag: true,
      renderDragIcon: () => h('i', { class: 'custom-drag-icon' }),
    });

    await flush();

    expect(wrapper.findAll('.custom-drag-icon')).toHaveLength(2);

    wrapper.unmount();
  });
});

describe('columnDrag 列拖拽（组件级）', () => {
  autoCleanupDom();

  it('columnDrag=true 时调用 initColumnDrag', async () => {
    const wrapper = mountTable({
      data: makeRows(2),
      columns: baseColumns,
      columnDrag: true,
    });

    await flush();

    const [element, options] = Sortable.create.mock.calls[0];
    expect(element).toBe(wrapper.find('thead tr').element);
    expect(options.draggable).toContain('th');
    const instance = Sortable.create.mock.results[0].value;
    wrapper.unmount();
    expect(instance.destroy).toHaveBeenCalledTimes(1);
  });

  it('sortableOptions 传入自定义 handle 选择器', async () => {
    const wrapper = mountTable({
      data: makeRows(3),
      columns: [{ prop: 'name', label: '名称', key: 'name' }],
      rowDrag: true,
      sortableOptions: { handle: '.custom-handle' },
    });

    await flush();

    const [element, options] = Sortable.create.mock.calls[0];
    expect(element).toBe(wrapper.find('tbody').element);
    expect(options.handle).toBe('.custom-handle');
    const rows = wrapper.findAll('tbody tr');
    options.onStart({ item: rows[0].element });
    expect(
      options.onMove({ related: rows[2].element, willInsertAfter: true }),
    ).toBe(false);
    options.onEnd();
    await flush();
    expect(wrapper.vm.getFilteredAndSortedData().map((row) => row.id)).toEqual([
      'r1',
      'r2',
      'r0',
    ]);
    expect(wrapper.emitted('row-drag-sort')).toEqual([['r0', 'r2', true]]);
    const instance = Sortable.create.mock.results[0].value;
    await wrapper.setProps({ rowDrag: false });
    await flush();
    expect(instance.destroy).toHaveBeenCalledTimes(1);
    wrapper.unmount();
    expect(instance.destroy).toHaveBeenCalledTimes(1);
  });
});
