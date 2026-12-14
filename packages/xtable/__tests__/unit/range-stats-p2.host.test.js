import { RangePlugin } from '@claritynexus/plugin-range';
import { mountTable, autoCleanupDom } from './helpers/mount-table';
import { flush } from './helpers/async';

describe('range P2 statistics and chart host integration', () => {
  autoCleanupDom();

  const columns = [{ prop: 'amount', label: 'Amount' }];

  it('forwards reactive configuration to the public statistics API and overlay', async () => {
    const custom = vi.fn(() => ({ Distinct: 2 }));
    const wrapper = mountTable({
      plugins: [RangePlugin],
      rangeSelection: true,
      rangeStats: { countMode: 'numeric', minMax: true, custom },
      data: [
        { id: 'a', amount: 5 },
        { id: 'b', amount: '' },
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
    expect(wrapper.vm.getSelectionStats()).toMatchObject({
      count: 1,
      min: 5,
      max: 5,
      custom: { Distinct: 2 },
    });
    expect(wrapper.find('.clarity-xtable--range-status').text()).toContain(
      'Distinct',
    );
    await wrapper.setProps({ rangeStats: { countMode: 'nonEmpty' } });
    expect(wrapper.vm.getSelectionStats().count).toBe(1);
    await wrapper.setProps({ rangeStats: true });
    expect(wrapper.vm.getSelectionStats().count).toBe(2);
    expect(wrapper.findAll('.clarity-xtable--range-status-item')).toHaveLength(
      3,
    );
    wrapper.unmount();
  });

  it('opens the real table chart with row categories and interactive legend', async () => {
    const wrapper = mountTable({
      plugins: [RangePlugin],
      rangeSelection: true,
      rowKey: 'id',
      data: [
        { id: 'first', amount: 2 },
        { id: 'second', amount: 4 },
      ],
      columns,
    });
    await flush();
    const cells = wrapper.findAll('tbody td');
    await cells[0].trigger('mousedown', { button: 0 });
    document.dispatchEvent(new MouseEvent('mouseup'));
    await cells[1].trigger('mousedown', { button: 0, shiftKey: true });
    document.dispatchEvent(new MouseEvent('mouseup'));
    await cells[0].trigger('contextmenu', { clientX: 20, clientY: 20 });
    await flush();
    const chartButton = [
      ...document.querySelectorAll('.clarity-xtable--context-menu button'),
    ].find((button) => button.textContent.includes('选区图表'));
    expect(chartButton, 'missing 选区图表 action').toBeInstanceOf(
      HTMLButtonElement,
    );
    expect(chartButton.textContent).toContain('选区图表');
    chartButton.click();
    await flush();
    const chart = wrapper.find('.clarity-xtable--range-chart');
    expect(chart.exists()).toBe(true);
    await chart.findAll('circle')[1].trigger('focus');
    expect(chart.find('[role="tooltip"]').text()).toBe('second: Amount: 4');
    await chart
      .find('.clarity-xtable--range-chart-legend button')
      .trigger('click');
    expect(chart.find('svg').exists()).toBe(false);
    await chart
      .find('.clarity-xtable--range-chart-bar button')
      .trigger('click');
    expect(wrapper.find('.clarity-xtable--range-chart').exists()).toBe(false);
    wrapper.unmount();
  });
});
