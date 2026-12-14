import { ref } from 'vue';
import { mount } from '@vue/test-utils';
import { RangePlugin, useCellRange } from '@claritynexus/plugin-range';
import { createEditHistory } from '../../src/utils/edit-history';
import { mountTable, autoCleanupDom } from './helpers/mount-table';
import { flush } from './helpers/async';

describe('range edit batches', () => {
  autoCleanupDom();

  function historyFixture() {
    const rows = [
      { id: 'a', x: 1, y: 2 },
      { id: 'b', x: 3, y: 4 },
    ];
    let history;
    const replace = (row, prop, value) => {
      const previous = row[prop];
      row[prop] = value;
      history.push({ id: row.id, prop, prev: previous, next: value });
      return row;
    };
    history = createEditHistory({
      getRow: (id) => rows.find((row) => row.id === id),
      replace,
    });
    return { rows, history, replace };
  }

  it('groups repeated field edits and preserves ordinary history order', () => {
    const { rows, history, replace } = historyFixture();
    replace(rows[0], 'x', 5);
    history.runBatch(() => {
      replace(rows[0], 'x', 6);
      replace(rows[0], 'x', 7);
      replace(rows[0], 'y', 8);
      replace(rows[1], 'x', 9);
    });
    expect(history.undo()).toBe(true);
    expect(rows).toEqual([
      { id: 'a', x: 5, y: 2 },
      { id: 'b', x: 3, y: 4 },
    ]);
    expect(history.undo()).toBe(true);
    expect(rows[0].x).toBe(1);
    expect(history.redo()).toBe(true);
    expect(history.redo()).toBe(true);
    expect(rows[0]).toMatchObject({ x: 7, y: 8 });
    expect(rows[1].x).toBe(9);
  });

  it.each(['undo', 'redo'])(
    'restores a failed %s and retains the entry for retry',
    (operation) => {
      const rows = [{ id: 'a', x: 1, y: 2 }];
      const onTransfer = vi.fn();
      let fail = false;
      let history;
      const replace = (row, prop, value) => {
        if (fail && prop === (operation === 'undo' ? 'x' : 'y'))
          throw new Error('replay failed');
        const prev = row[prop];
        row[prop] = value;
        history.push({ id: row.id, prop, prev, next: value });
        return row;
      };
      history = createEditHistory({
        getRow: () => rows[0],
        replace,
        onTransfer,
      });
      history.runBatch(() => {
        replace(rows[0], 'x', 10);
        replace(rows[0], 'y', 20);
      });
      if (operation === 'redo') history.undo();
      onTransfer.mockClear();
      const previous = { ...rows[0] };
      fail = true;
      expect(() => history[operation]()).toThrow('replay failed');
      expect(rows[0]).toEqual(previous);
      expect(onTransfer).not.toHaveBeenCalled();
      fail = false;
      expect(history[operation]()).toBe(true);
      expect(rows[0]).toMatchObject(
        operation === 'undo' ? { x: 1, y: 2 } : { x: 10, y: 20 },
      );
      expect(onTransfer).toHaveBeenCalledOnce();
    },
  );

  it('does not partially replay a batch with a missing row', () => {
    const { rows, history, replace } = historyFixture();
    history.runBatch(() => {
      replace(rows[0], 'x', 10);
      replace(rows[1], 'x', 20);
    });
    const removed = rows.pop();
    expect(history.undo()).toBe(false);
    expect(rows[0].x).toBe(10);
    rows.push(removed);
    expect(history.undo()).toBe(true);
    expect(rows.map((row) => row.x)).toEqual([1, 3]);
  });

  it('rolls back accepted replay writes when a later write is rejected', () => {
    const row = { id: 'a', x: 10, y: 20 };
    let reject = true;
    const onTransfer = vi.fn();
    const history = createEditHistory({
      getRow: () => row,
      replace: (current, prop, value) => {
        if (!(reject && prop === 'x')) current[prop] = value;
        return current;
      },
      onTransfer,
    });
    history.push([
      { id: 'a', prop: 'x', prev: 1, next: 10 },
      { id: 'a', prop: 'y', prev: 2, next: 20 },
    ]);
    expect(() => history.undo()).toThrow('write was not accepted');
    expect(row).toEqual({ id: 'a', x: 10, y: 20 });
    expect(onTransfer).not.toHaveBeenCalled();
    reject = false;
    expect(history.undo()).toBe(true);
    expect(row).toEqual({ id: 'a', x: 1, y: 2 });
  });

  it('keeps committed history when a replay notification throws', () => {
    const row = { id: 'a', x: 10 };
    const history = createEditHistory({
      getRow: () => row,
      replace: (current, prop, value) => {
        current[prop] = value;
        return current;
      },
      onTransfer: () => {
        throw new Error('notification failed');
      },
    });
    history.push({ id: 'a', prop: 'x', prev: 1, next: 10 });
    expect(() => history.undo()).toThrow('notification failed');
    expect(row.x).toBe(1);
    expect(history.undo()).toBe(false);
    expect(() => history.redo()).toThrow('notification failed');
    expect(row.x).toBe(10);
    expect(history.redo()).toBe(false);
  });

  it('restores a replay field when its writer mutates before throwing', () => {
    const row = { id: 'a', x: 10 };
    const history = createEditHistory({
      getRow: () => row,
      replace: (current, prop, value) => {
        current[prop] = value;
        if (value === 1) throw new Error('failed after mutation');
        return current;
      },
    });
    history.push({ id: 'a', prop: 'x', prev: 1, next: 10 });
    expect(() => history.undo()).toThrow('failed after mutation');
    expect(row.x).toBe(10);
    expect(history.redo()).toBe(false);
  });

  it('rolls back thrown batches without discarding prior redo history', () => {
    const { rows, history, replace } = historyFixture();
    replace(rows[0], 'x', 5);
    history.undo();
    expect(() =>
      history.runBatch(() => {
        replace(rows[0], 'x', 6);
        replace(rows[0], 'y', 7);
        throw new Error('write failed');
      }),
    ).toThrow('write failed');
    expect(rows[0]).toMatchObject({ x: 1, y: 2 });
    expect(history.redo()).toBe(true);
    expect(rows[0].x).toBe(5);
  });

  it('pastes multiple rows as one undo step and emits accepted changes once', async () => {
    const wrapper = mountTable({
      plugins: [RangePlugin],
      rangeSelection: true,
      data: [
        { id: 'a', x: 1, y: 2 },
        { id: 'b', x: 3, y: 4 },
      ],
      columns: [{ prop: 'x' }, { prop: 'y' }],
    });
    await flush();
    await wrapper
      .find('td[data-v-col-key="x"]')
      .trigger('mousedown', { button: 0 });
    document.dispatchEvent(new MouseEvent('mouseup'));
    await wrapper.vm.pasteToSelection('10\t20\n30\t40');
    await flush();
    const values = () => wrapper.vm.dataSource.data.map(({ x, y }) => [x, y]);
    expect(values()).toEqual([
      ['10', '20'],
      ['30', '40'],
    ]);
    const events = wrapper.emitted('range-change');
    expect(events).toHaveLength(1);
    expect(events[0][0]).toMatchObject({ source: 'range', operation: 'paste' });
    expect(
      events[0][0].changedCells.map(({ prop, previousValue, value }) => [
        prop,
        previousValue,
        value,
      ]),
    ).toEqual([
      ['x', 1, '10'],
      ['y', 2, '20'],
      ['x', 3, '30'],
      ['y', 4, '40'],
    ]);
    expect(wrapper.emitted('values-change')).toHaveLength(4);
    expect(wrapper.vm.undo()).toBe(true);
    await flush();
    expect(values()).toEqual([
      [1, 2],
      [3, 4],
    ]);
    expect(wrapper.vm.redo()).toBe(true);
    await flush();
    expect(values()).toEqual([
      ['10', '20'],
      ['30', '40'],
    ]);
    wrapper.unmount();
  });

  it.each(['fill', 'clear'])(
    'groups %s with readonly cells skipped',
    async (operation) => {
      const wrapper = mountTable({
        plugins: [RangePlugin],
        rangeSelection: true,
        data: [
          { id: 'a', x: 1, y: 2 },
          { id: 'b', x: 3, y: 4 },
          { id: 'c', x: 5, y: 6 },
        ],
        columns: [{ prop: 'x' }, { prop: 'y', readonly: true }],
      });
      await flush();
      const cells = wrapper.findAll('td[data-v-col-key="x"]');
      await cells[0].trigger('mousedown', { button: 0 });
      document.dispatchEvent(new MouseEvent('mouseup'));
      await cells[2].trigger('mousedown', { button: 0, shiftKey: true });
      document.dispatchEvent(new MouseEvent('mouseup'));
      expect(
        wrapper.vm.setSelectionBoxes([
          { rowStart: 0, rowEnd: 2, columnStart: 0, columnEnd: 1 },
        ]),
      ).toBe(true);
      if (operation === 'fill') wrapper.vm.fillSelection('down');
      else wrapper.vm.clearRangeValues();
      await flush();
      expect(wrapper.vm.dataSource.data.map(({ x, y }) => [x, y])).toEqual(
        operation === 'fill'
          ? [
              [1, 2],
              [1, 4],
              [1, 6],
            ]
          : [
              ['', 2],
              ['', 4],
              ['', 6],
            ],
      );
      expect(wrapper.emitted('range-change')).toHaveLength(1);
      expect(wrapper.emitted('range-change')[0][0].operation).toBe(operation);
      expect(
        wrapper
          .emitted('range-change')[0][0]
          .changedCells.map(({ prop }) => prop),
      ).toEqual(operation === 'fill' ? ['x', 'x'] : ['x', 'x', 'x']);
      expect(wrapper.vm.undo()).toBe(true);
      await flush();
      expect(wrapper.vm.dataSource.data.map(({ x, y }) => [x, y])).toEqual([
        [1, 2],
        [3, 4],
        [5, 6],
      ]);
      expect(wrapper.vm.undo()).toBe(false);
      wrapper.unmount();
    },
  );

  it('rolls back a failed range write and emits no partial success', () => {
    const original = [{ id: 'a', x: 1, y: 2 }];
    const rows = ref(original);
    const onValuesChange = vi.fn();
    const onRangeChange = vi.fn();
    let range;
    let history;
    const replace = (row, prop, value) => {
      if (prop === 'y' && value === '20') throw new Error('write failed');
      const next = { ...row, [prop]: value };
      rows.value[0] = next;
      history.push({ id: row.id, prop, prev: row[prop], next: value });
      return next;
    };
    history = createEditHistory({ getRow: () => rows.value[0], replace });
    const wrapper = mount({
      setup() {
        range = useCellRange({
          props: { rangeSelection: true },
          tableElRef: ref(null),
          pagedData: rows,
          columns: ref([{ prop: 'x' }, { prop: 'y' }]),
          replaceRowValue: replace,
          runEditBatch: history.runBatch,
          onValuesChange,
          onRangeChange,
        });
        return () => null;
      },
    });
    range.selectRow(0);
    expect(() => range.pasteText('10\t20')).toThrow('write failed');
    expect(rows.value[0]).toMatchObject({ x: 1, y: 2 });
    expect(onValuesChange).not.toHaveBeenCalled();
    expect(onRangeChange).not.toHaveBeenCalled();
    expect(history.undo()).toBe(false);
    wrapper.unmount();
  });
  it.each([true, false])(
    'creates no history or batch event for readonly=%s no-op writes',
    async (readonly) => {
      const wrapper = mountTable({
        plugins: [RangePlugin],
        rangeSelection: true,
        readonly,
        data: [{ id: 'a', x: '10' }],
        columns: [{ prop: 'x' }],
      });
      await flush();
      await wrapper.find('td').trigger('mousedown', { button: 0 });
      document.dispatchEvent(new MouseEvent('mouseup'));
      await wrapper.vm.pasteToSelection(readonly ? '20' : '10');
      expect(wrapper.vm.undo()).toBe(false);
      expect(wrapper.emitted('range-change')).toBeUndefined();
      expect(wrapper.emitted('values-change')).toBeUndefined();
      wrapper.unmount();
    },
  );

  it('restores core data and visible cells after a later permission check throws', async () => {
    let writing = false;
    const wrapper = mountTable({
      plugins: [RangePlugin],
      rangeSelection: true,
      data: [{ id: 'a', x: 1, y: 2 }],
      columns: [
        { prop: 'x' },
        {
          prop: 'y',
          readonly: () => {
            if (writing) throw new Error('permission failed');
            return false;
          },
        },
      ],
    });
    await flush();
    await wrapper
      .find('td[data-v-col-key="x"]')
      .trigger('mousedown', { button: 0 });
    document.dispatchEvent(new MouseEvent('mouseup'));
    writing = true;
    await expect(wrapper.vm.pasteToSelection('10\t20')).rejects.toThrow(
      'permission failed',
    );
    writing = false;
    await flush();
    expect(wrapper.vm.dataSource.data[0]).toMatchObject({ x: 1, y: 2 });
    expect(wrapper.find('td[data-v-col-key="x"]').text()).toBe('1');
    expect(wrapper.vm.undo()).toBe(false);
    expect(wrapper.emitted('range-change')).toBeUndefined();
    expect(wrapper.emitted('values-change')).toBeUndefined();
    wrapper.unmount();
  });

  it('refreshes difference rows and emits one history event per replay', async () => {
    const wrapper = mountTable({
      plugins: [RangePlugin],
      rangeSelection: true,
      editable: 'ALL',
      keepSource: true,
      data: [{ id: 'a', x: 1, y: 2 }],
      columns: [{ prop: 'x' }, { prop: 'y' }],
    });
    await flush();
    await wrapper
      .find('td[data-v-col-key="x"]')
      .trigger('mousedown', { button: 0 });
    document.dispatchEvent(new MouseEvent('mouseup'));
    await wrapper.vm.pasteToSelection('10\t20');
    await flush();
    expect(wrapper.vm.getDifferenceSource()).toHaveLength(1);
    expect(wrapper.vm.undo()).toBe(true);
    await flush();
    expect(wrapper.vm.getDifferenceSource()).toHaveLength(0);
    const undone = wrapper.emitted('edit-history-change')[0][0];
    expect(undone.operation).toBe('undo');
    expect(
      undone.changedCells.map(({ prop, previousValue, value }) => [
        prop,
        previousValue,
        value,
      ]),
    ).toEqual([
      ['y', '20', 2],
      ['x', '10', 1],
    ]);
    expect(
      undone.changedCells.every(({ row }) => row.x === 1 && row.y === 2),
    ).toBe(true);
    expect(wrapper.vm.redo()).toBe(true);
    await flush();
    expect(wrapper.vm.getDifferenceSource()).toHaveLength(1);
    expect(wrapper.emitted('edit-history-change')).toHaveLength(2);
    expect(wrapper.emitted('edit-history-change')[1][0].operation).toBe('redo');
    expect(wrapper.vm.getSelectionStats().sum).toBe(10);
    wrapper.unmount();
  });

  it('synchronizes both history stacks before notifying replay listeners', async () => {
    let wrapper;
    let replayed;
    wrapper = mountTable({
      plugins: [RangePlugin],
      rangeSelection: true,
      data: [{ id: 'a', x: 1 }],
      columns: [{ prop: 'x' }],
      onEditHistoryChange: ({ operation }) => {
        if (operation === 'undo') replayed = wrapper.vm.redo();
      },
    });
    await flush();
    await wrapper.find('td').trigger('mousedown', { button: 0 });
    document.dispatchEvent(new MouseEvent('mouseup'));
    await wrapper.vm.pasteToSelection('10');
    expect(wrapper.vm.undo()).toBe(true);
    expect(replayed).toBe(true);
    expect(wrapper.vm.dataSource.data[0].x).toBe('10');
    expect(wrapper.vm.redo()).toBe(false);
    wrapper.unmount();
  });
});
