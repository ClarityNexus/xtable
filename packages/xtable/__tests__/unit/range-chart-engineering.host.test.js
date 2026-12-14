import { ref } from 'vue';
import { RangePlugin } from '@claritynexus/plugin-range';
import { createPluginBindContext } from '../../src/plugins/plugin-bind-context';
import { mountTable, autoCleanupDom } from './helpers/mount-table';
import { flush } from './helpers/async';

describe('range chart engineering integration', () => {
  autoCleanupDom();

  const columns = [{ prop: 'amount', label: 'Amount' }];

  it('threads the host data revision ref through sheet plugin options', () => {
    const rowEpoch = ref(3);
    const context = createPluginBindContext({
      rowEpoch,
      host: { expose: vi.fn() },
      cellNav: {},
    });
    expect(context.table.rowEpoch).toBe(rowEpoch);
  });

  it('preserves explicit public stats queries when statistics are disabled', async () => {
    const wrapper = mountTable({
      plugins: [RangePlugin],
      rangeSelection: true,
      rangeStats: false,
      data: [
        { id: 'a', amount: 2 },
        { id: 'b', amount: 5 },
      ],
      columns,
    });
    await flush();
    const cells = wrapper.findAll('tbody td');
    await cells[0].trigger('mousedown', { button: 0 });
    document.dispatchEvent(new MouseEvent('mouseup'));
    await cells[1].trigger('mousedown', { button: 0, shiftKey: true });
    document.dispatchEvent(new MouseEvent('mouseup'));
    await flush();
    expect(wrapper.find('.clarity-xtable--range-status').exists()).toBe(false);
    expect(wrapper.vm.getSelectionStats()).toMatchObject({
      count: 2,
      numeric: 2,
      sum: 7,
    });
    wrapper.unmount();
  });
});
