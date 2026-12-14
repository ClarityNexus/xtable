import { RangePlugin } from '@claritynexus/plugin-range';
import { mountTable, autoCleanupDom } from './helpers/mount-table';
import { flush } from './helpers/async';

describe('Range P2 fill host integration', () => {
  autoCleanupDom();

  it('wires object configuration and double click through the table handle', async () => {
    const afterFill = vi.fn();
    const wrapper = mountTable({
      plugins: [RangePlugin],
      rangeSelection: true,
      rangeFill: { mode: 'linear', afterFill },
      data: [
        { id: 'a', label: 'a', amount: 10 },
        { id: 'b', label: 'b', amount: null },
      ],
      columns: [{ prop: 'label' }, { prop: 'amount' }],
    });
    await flush();
    await wrapper
      .find('td[data-v-col-key="amount"]')
      .trigger('mousedown', { button: 0 });
    document.dispatchEvent(new MouseEvent('mouseup'));
    await flush();
    await wrapper.find('.clarity-xtable--fill-handle').trigger('dblclick');
    await flush();
    expect(wrapper.vm.getFilteredAndSortedData()[1].amount).toBe(11);
    expect(afterFill).toHaveBeenCalledWith(
      expect.objectContaining({ trigger: 'doubleClick' }),
    );
    wrapper.unmount();
  });

  it('uses custom policies for both public API and keyboard handle fill', async () => {
    const afterFill = vi.fn();
    const wrapper = mountTable({
      plugins: [RangePlugin],
      rangeSelection: true,
      rangeFill: {
        mode: 'custom',
        custom: ({ trigger }) => (trigger === 'keyboard' ? 42 : 24),
        afterFill,
      },
      data: [
        { id: 'a', amount: 1 },
        { id: 'b', amount: 2 },
      ],
      columns: [{ prop: 'amount' }],
    });
    await flush();
    const cells = wrapper.findAll('td[data-v-col-key="amount"]');
    await cells[0].trigger('mousedown', { button: 0 });
    document.dispatchEvent(new MouseEvent('mouseup'));
    await cells[1].trigger('mousedown', { button: 0, shiftKey: true });
    document.dispatchEvent(new MouseEvent('mouseup'));
    await flush();
    wrapper.vm.fillSelection('down');
    await flush();
    expect(wrapper.vm.getFilteredAndSortedData()[1].amount).toBe(24);
    await wrapper
      .find('.clarity-xtable--fill-handle')
      .trigger('keydown', { key: 'Enter' });
    await flush();
    expect(wrapper.vm.getFilteredAndSortedData()[1].amount).toBe(42);
    expect(afterFill.mock.calls.map(([context]) => context.trigger)).toEqual([
      'api',
      'keyboard',
    ]);
    wrapper.unmount();
  });
});
