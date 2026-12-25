import {
  mountTable,
  autoCleanupDom,
  makeRows,
  selColumns,
} from './helpers/mount-table';
import { flush } from './helpers/async';

describe('Expose 对齐', () => {
  autoCleanupDom();

  it('getSelectionRows / clearSelection / toggleRowSelection', async () => {
    const data = makeRows(3);

    const wrapper = mountTable({
      data,
      columns: selColumns,
    });

    await flush();

    expect(wrapper.vm.getSelectionRows()).toEqual([]);

    wrapper.vm.toggleRowSelection(data[1], true);
    await flush();

    expect(wrapper.vm.getSelectionRows()).toEqual([
      expect.objectContaining({ id: 'r1' }),
    ]);
    expect(wrapper.emitted('select')).toBeUndefined();

    wrapper.vm.clearSelection();
    await flush();

    expect(wrapper.vm.getSelectionRows()).toEqual([]);
    wrapper.unmount();
  });

  it('setCurrentRow 变化时发 current-change，重复调用抑制', async () => {
    const data = makeRows(2);

    const wrapper = mountTable({
      data,
      columns: [{ prop: 'name' }],
      highlightCurrentRow: true,
    });

    await flush();

    wrapper.vm.setCurrentRow(data[0]);
    await flush();

    expect(wrapper.emitted('current-change')?.at(-1)).toEqual([data[0], null]);

    const count = wrapper.emitted('current-change').length;

    wrapper.vm.setCurrentRow(data[0]);
    await flush();

    expect(wrapper.emitted('current-change').length).toBe(count);

    wrapper.vm.setCurrentRow();
    await flush();

    expect(wrapper.emitted('current-change')?.at(-1)).toEqual([null, data[0]]);
    wrapper.unmount();
  });

  it('公开 API 提供列配置、布局和滚动方法', async () => {
    const wrapper = mountTable({
      data: makeRows(5),
      columns: [
        { prop: 'id', label: 'ID', width: 80 },
        { prop: 'name', label: 'Name', width: 120 },
      ],
      height: 200,
    });

    await flush();

    expect(Array.isArray(wrapper.vm.columns)).toBe(true);
    expect(wrapper.vm.columns.length).toBeGreaterThan(0);
    expect(typeof wrapper.vm.doLayout).toBe('function');
    expect(typeof wrapper.vm.setScrollTop).toBe('function');
    expect(typeof wrapper.vm.setScrollLeft).toBe('function');

    wrapper.unmount();
  });
});
