import {
  mountTable,
  autoCleanupDom,
  makeRows,
  selColumns,
} from './helpers/mount-table';
import { flush } from './helpers/async';
import { useFilter } from '../../src/hooks/use-filter';

describe('事件载荷对齐', () => {
  autoCleanupDom();

  it('filter-change 可枚举键为条件 Record，并附带非枚举 rows/datas', () => {
    const emit = vi.fn();

    const { execFilter, setFilterOptionValues } = useFilter({
      props: { remote: false },
      emit,
      getColumnByField: () => ({ prop: 'name', filterMode: 'or' }),
    });

    setFilterOptionValues('name', ['Alice']);

    const data = [{ name: 'Alice' }, { name: 'Bob' }];

    execFilter(data);

    const payload = emit.mock.calls[0][1];

    expect(Object.keys(payload)).toEqual(['name']);
    expect(payload.name).toEqual(['Alice']);
    expect(payload.rows).toEqual([{ name: 'Alice' }]);
    expect(payload.datas).toBe(payload.rows);
    expect(Object.prototype.propertyIsEnumerable.call(payload, 'rows')).toBe(
      false,
    );
    expect(Object.prototype.propertyIsEnumerable.call(payload, 'datas')).toBe(
      false,
    );
  });

  it('clearFilter 支持单列字符串键', () => {
    const emit = vi.fn();

    const { setFilterOptionValues, clearFilterState, controlledFilterMap } =
      useFilter({
        props: { remote: false },
        emit,
        getColumnByField: (field) => ({ prop: field }),
      });

    setFilterOptionValues('name', ['A']);
    setFilterOptionValues('age', [1]);
    clearFilterState('name');

    expect(controlledFilterMap.has('name')).toBe(false);
    expect(controlledFilterMap.get('age')).toEqual([1]);
  });

  it('toggleRowSelection 不派发 select，重复目标态不派发 selection-change', async () => {
    const data = makeRows(3);

    const wrapper = mountTable({
      data,
      columns: selColumns,
    });

    await flush();

    const target = data[0];

    wrapper.vm.toggleRowSelection(target, true);
    await flush();

    expect(wrapper.emitted('select')).toBeUndefined();
    expect(wrapper.emitted('selection-change')?.length).toBeGreaterThan(0);

    const afterFirst = wrapper.emitted('selection-change').length;

    wrapper.vm.toggleRowSelection(target, true);
    await flush();

    expect(wrapper.emitted('selection-change').length).toBe(afterFirst);

    wrapper.vm.clearSelection();
    await flush();

    const afterClear = wrapper.emitted('selection-change').length;

    wrapper.vm.clearSelection();
    await flush();

    expect(wrapper.emitted('selection-change').length).toBe(afterClear);

    wrapper.unmount();
  });

  it('clearSort 静默不发 sort-change', async () => {
    const wrapper = mountTable({
      data: [
        { id: '1', name: 'c' },
        { id: '2', name: 'a' },
        { id: '3', name: 'b' },
      ],
      columns: [{ prop: 'name', sortable: true }],
    });

    await flush();

    await wrapper.vm.sort('name', 'ascending');
    await flush();

    expect(wrapper.emitted('sort-change')?.length).toBeGreaterThan(0);

    const count = wrapper.emitted('sort-change').length;

    await wrapper.vm.clearSort();
    await flush();

    expect(wrapper.emitted('sort-change').length).toBe(count);
    wrapper.unmount();
  });

  it('scroll 事件仅含 scrollLeft / scrollTop', async () => {
    const { createScrollDispatch } = await import(
      '../../src/hooks/create-scroll-dispatch.js'
    );

    const emit = vi.fn();

    const { onScroll, disposeScroll } = createScrollDispatch({
      emit,
      updateScrollPosition: vi.fn(),
      onVirtualScroll: vi.fn(),
    });

    const raf = vi
      .spyOn(globalThis, 'requestAnimationFrame')
      .mockImplementation((cb) => {
        cb();

        return 1;
      });

    onScroll({
      scrollTop: 12,
      scrollLeft: 34,
      scrollWidth: 800,
      scrollHeight: 2000,
      clientWidth: 400,
      clientHeight: 300,
    });

    expect(emit).toHaveBeenCalledWith('scroll', {
      scrollLeft: 34,
      scrollTop: 12,
    });

    raf.mockRestore();
    disposeScroll();
  });
});
