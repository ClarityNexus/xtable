import { RangePlugin } from '@claritynexus/plugin-range';
import { mountTable, autoCleanupDom } from './helpers/mount-table';
import { flush } from './helpers/async';

describe('range operation governance', () => {
  autoCleanupDom();

  const data = () => [
    { id: 'a', x: 1, y: 2 },
    { id: 'b', x: 3, y: 4 },
  ];
  const columns = [{ prop: 'x' }, { prop: 'y' }];
  const box = { rowStart: 0, rowEnd: 1, columnStart: 0, columnEnd: 1 };

  it('reports bounded ragged paste and never pads missing fields', async () => {
    const wrapper = mountTable({
      plugins: [RangePlugin],
      rangeSelection: true,
      data: data(),
      columns,
    });
    await flush();
    expect(wrapper.vm.setSelectionBoxes([box])).toBe(true);
    const result =
      await wrapper.vm.pasteToSelectionResult('10\n20\t30\t40\n50');
    expect(result).toMatchObject({
      applied: true,
      truncated: true,
      inputRows: 3,
      inputColumns: 3,
    });
    expect(wrapper.vm.dataSource.data.map(({ x, y }) => [x, y])).toEqual([
      ['10', 2],
      ['20', '30'],
    ]);
    wrapper.unmount();
  });

  it('roundtrips a quoted single-cell value through public APIs', async () => {
    const value = 'a\tb\r\n"c"';
    const wrapper = mountTable({
      plugins: [RangePlugin],
      rangeSelection: true,
      data: [{ id: 'a', x: value }],
      columns: [{ prop: 'x' }],
    });
    await flush();
    wrapper.vm.setSelectionBoxes([
      { rowStart: 0, rowEnd: 0, columnStart: 0, columnEnd: 0 },
    ]);
    const text = wrapper.vm.copySelection({ write: false });
    wrapper.vm.clearRangeValues();
    await wrapper.vm.pasteToSelection(text);
    expect(wrapper.vm.dataSource.data[0].x).toBe(value);
    wrapper.unmount();
  });

  it('vetoes a whole operation before writes and reports cancellation', async () => {
    const afterWrite = vi.fn();
    const wrapper = mountTable({
      plugins: [RangePlugin],
      rangeSelection: true,
      data: data(),
      columns,
      rangeWrite: { beforeWrite: () => false, afterWrite },
    });
    await flush();
    wrapper.vm.setSelectionBoxes([box]);
    expect(await wrapper.vm.pasteToSelectionResult('10\t20')).toMatchObject({
      applied: false,
    });
    expect(wrapper.vm.dataSource.data).toMatchObject(data());
    expect(wrapper.vm.undo()).toBe(false);
    expect(wrapper.emitted('range-change')).toBeUndefined();
    expect(afterWrite).toHaveBeenCalledWith(
      expect.objectContaining({ operation: 'paste', status: 'cancelled' }),
    );
    wrapper.unmount();
  });

  it('rolls back earlier fields when synchronous validation rejects a later field', async () => {
    const onError = vi.fn();
    const wrapper = mountTable({
      plugins: [RangePlugin],
      rangeSelection: true,
      data: data(),
      columns,
      rangeWrite: {
        parser: ({ value }) => Number(value),
        validate: ({ value }) => value < 20,
        onError,
      },
    });
    await flush();
    wrapper.vm.setSelectionBoxes([box]);
    await expect(wrapper.vm.pasteToSelection('10\t20')).rejects.toThrow(
      'validation failed',
    );
    expect(wrapper.vm.dataSource.data).toMatchObject(data());
    expect(wrapper.vm.undo()).toBe(false);
    expect(wrapper.emitted('range-change')).toBeUndefined();
    expect(onError).toHaveBeenCalledOnce();
    wrapper.unmount();
  });

  it.each(['parser', 'beforePaste'])(
    'rejects asynchronous per-call %s before any writes',
    async (hook) => {
      const wrapper = mountTable({
        plugins: [RangePlugin],
        rangeSelection: true,
        data: data(),
        columns,
      });
      await flush();
      wrapper.vm.setSelectionBoxes([box]);
      await expect(
        wrapper.vm.pasteToSelectionResult('10\t20', {
          [hook]: () => Promise.resolve('10'),
        }),
      ).rejects.toThrow('synchronous');
      expect(wrapper.vm.dataSource.data).toMatchObject(data());
      expect(wrapper.vm.undo()).toBe(false);
      wrapper.unmount();
    },
  );

  it.each(['parser', 'beforePaste'])(
    'rejects %s changing selection during preparation',
    async (hook) => {
      const wrapper = mountTable({
        plugins: [RangePlugin],
        rangeSelection: true,
        data: data(),
        columns,
      });
      await flush();
      wrapper.vm.setSelectionBoxes([box]);
      await expect(
        wrapper.vm.pasteToSelectionResult('10\t20', {
          [hook]: ({ value }) => {
            wrapper.vm.setSelectionBoxes([]);
            return value;
          },
        }),
      ).rejects.toThrow('changed during paste hooks');
      expect(wrapper.vm.dataSource.data).toMatchObject(data());
      expect(wrapper.vm.undo()).toBe(false);
      wrapper.unmount();
    },
  );

  it('rejects beforePaste reordering row identities without committing a stale target', async () => {
    const wrapper = mountTable({
      plugins: [RangePlugin],
      rangeSelection: true,
      data: data(),
      columns,
    });
    await flush();
    wrapper.vm.setSelectionBoxes([box]);
    await expect(
      wrapper.vm.pasteToSelectionResult('10\t20', {
        beforePaste: () => {
          wrapper.vm.dataSource.data.reverse();
          return true;
        },
      }),
    ).rejects.toThrow('changed during paste hooks');
    expect(
      wrapper.vm.dataSource.data.map(({ id, x, y }) => ({ id, x, y })),
    ).toEqual(data().reverse());
    expect(wrapper.vm.undo()).toBe(false);
    wrapper.unmount();
  });

  it('reports a per-call beforePaste veto as not applied', async () => {
    const wrapper = mountTable({
      plugins: [RangePlugin],
      rangeSelection: true,
      data: data(),
      columns,
    });
    await flush();
    wrapper.vm.setSelectionBoxes([box]);
    expect(
      await wrapper.vm.pasteToSelectionResult('10\t20', {
        beforePaste: () => false,
      }),
    ).toMatchObject({ applied: false });
    expect(wrapper.vm.dataSource.data).toMatchObject(data());
    wrapper.unmount();
  });

  it('commits parsed values once and reports final operation lifecycle', async () => {
    const afterWrite = vi.fn();
    const wrapper = mountTable({
      plugins: [RangePlugin],
      rangeSelection: true,
      data: data(),
      columns,
      rangeWrite: { parser: ({ value }) => Number(value), afterWrite },
    });
    await flush();
    wrapper.vm.setSelectionBoxes([box]);
    await wrapper.vm.pasteToSelection('10\t20');
    expect(wrapper.vm.dataSource.data[0]).toMatchObject({ x: 10, y: 20 });
    expect(afterWrite).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'committed',
        changedCells: expect.any(Array),
      }),
    );
    expect(wrapper.vm.undo()).toBe(true);
    expect(wrapper.vm.dataSource.data[0]).toMatchObject({ x: 1, y: 2 });
    wrapper.unmount();
  });

  it('does not write covered merged cells', async () => {
    const wrapper = mountTable({
      plugins: [RangePlugin],
      rangeSelection: true,
      data: data(),
      columns,
      spanMethod: ({ columnIndex }) => (columnIndex === 0 ? [1, 2] : [0, 0]),
    });
    await flush();
    wrapper.vm.setSelectionBoxes([box]);
    await wrapper.vm.pasteToSelection('10\t20\n30\t40');
    expect(wrapper.vm.dataSource.data.map(({ x, y }) => [x, y])).toEqual([
      ['10', 2],
      ['30', 4],
    ]);
    expect(wrapper.vm.getSelectionStats().count).toBe(2);
    wrapper.unmount();
  });
});
