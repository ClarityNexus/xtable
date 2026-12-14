import { RangePlugin } from '@claritynexus/plugin-range';
import { mountTable, autoCleanupDom } from './helpers/mount-table';
import { flush } from './helpers/async';

describe('range P2 interaction host integration', () => {
  autoCleanupDom();

  it('Ctrl drags subtract from all overlapping selections and Delete leaves the hole intact', async () => {
    const wrapper = mountTable({
      plugins: [RangePlugin],
      rangeSelection: true,
      data: Array.from({ length: 3 }, (_, id) => ({ id, a: 1, b: 2, c: 3 })),
      columns: [{ prop: 'a' }, { prop: 'b' }, { prop: 'c' }],
    });

    await flush();
    const cells = wrapper.findAll('tbody td');

    await cells[0].trigger('mousedown', { button: 0 });
    document.dispatchEvent(new MouseEvent('mouseup'));
    await cells[8].trigger('mousedown', { button: 0, shiftKey: true });
    document.dispatchEvent(new MouseEvent('mouseup'));
    await cells[4].trigger('mousedown', { button: 0, ctrlKey: true });
    await cells[7].trigger('mousemove', { clientX: 20, clientY: 20 });
    document.dispatchEvent(new MouseEvent('mouseup'));
    await flush();

    const boxes = wrapper.vm.getSelectionBoxes();

    expect(boxes).toHaveLength(3);
    expect(wrapper.vm.getSelectionStats().count).toBe(7);
    wrapper.vm.clearRangeValues();
    await flush();
    expect(
      wrapper.vm.getFilteredAndSortedData().map(({ a, b, c }) => [a, b, c]),
    ).toEqual([
      ['', '', ''],
      ['', 2, ''],
      ['', 2, ''],
    ]);
    wrapper.unmount();
  });

  it('removes a single selected cell and keeps Ctrl outside the range additive', async () => {
    const wrapper = mountTable({
      plugins: [RangePlugin],
      rangeSelection: true,
      data: [{ id: 0, a: 1, b: 2 }],
      columns: [{ prop: 'a' }, { prop: 'b' }],
    });

    await flush();
    const cells = wrapper.findAll('tbody td');

    await cells[0].trigger('mousedown', { button: 0 });
    document.dispatchEvent(new MouseEvent('mouseup'));
    await cells[1].trigger('mousedown', { button: 0, ctrlKey: true });
    document.dispatchEvent(new MouseEvent('mouseup'));
    expect(wrapper.vm.getSelectionBoxes()).toHaveLength(2);
    await cells[0].trigger('mousedown', { button: 0, ctrlKey: true });
    document.dispatchEvent(new MouseEvent('mouseup'));
    await cells[1].trigger('mousedown', { button: 0, ctrlKey: true });
    document.dispatchEvent(new MouseEvent('mouseup'));
    await flush();
    expect(wrapper.vm.getSelectionBoxes()).toEqual([]);
    wrapper.unmount();
  });
});
