import { RangePlugin } from '@claritynexus/plugin-range';
import { mountTable, autoCleanupDom } from './helpers/mount-table';
import { flush } from './helpers/async';

const all = { rowStart: 0, rowEnd: 1, columnStart: 0, columnEnd: 1 };
const cell = { rowStart: 0, rowEnd: 0, columnStart: 0, columnEnd: 0 };

describe('range selection safety integration', () => {
  autoCleanupDom();

  it('exposes validated state APIs and prevents stale coordinates after public data changes', async () => {
    const wrapper = mountTable({
      plugins: [RangePlugin],
      rangeSelection: true,
      rowKey: 'id',
      data: [
        { id: 1, a: 1, b: 2 },
        { id: 2, a: 3, b: 4 },
      ],
      columns: [{ prop: 'a' }, { prop: 'b' }],
    });

    await flush();
    expect(wrapper.vm.setSelectionBoxes([all])).toBe(true);
    wrapper.vm.cancelRangeSelection();
    expect(wrapper.vm.getSelectionBoxes()).toHaveLength(1);
    await wrapper.setProps({
      data: [
        { id: 3, a: 8, b: 9 },
        { id: 4, a: 10, b: 11 },
      ],
    });
    expect(wrapper.vm.getSelectionBoxes()).toEqual([]);
    wrapper.vm.clearRangeValues();
    await wrapper.vm.pasteToSelection('99');
    expect(wrapper.vm.getFilteredAndSortedData().map((row) => row.a)).toEqual([
      8, 10,
    ]);
    expect(wrapper.vm.setSelectionBoxes([cell])).toBe(true);
    wrapper.vm.resetRangeSelection();
    expect(wrapper.vm.getSelectionBoxes()).toEqual([]);
    wrapper.unmount();
  });
});
