import { ConditionalFormatPlugin } from '@claritynexus/plugin-format';
import { mountTable, autoCleanupDom } from './helpers/mount-table';
import { flush } from './helpers/async';

describe('conditional format host integration', () => {
  autoCleanupDom();

  it('column.rules path refreshes data bars after updateRow then updateDataSource', async () => {
    const wrapper = mountTable({
      pager: true,
      plugins: [ConditionalFormatPlugin],
      data: [
        { id: 'a', qty: 0 },
        { id: 'b', qty: 50 },
        { id: 'c', qty: 100 },
      ],
      columns: [
        {
          prop: 'qty',
          rules: [
            { type: 'dataBar', color: '#f56c6c' },
            {
              type: 'iconSet',
              icons: ['low', 'mid', 'high'],
              thresholds: [0.25, 0.75],
            },
          ],
        },
      ],
    });
    try {
      await flush();
      const widths = () =>
        wrapper
          .findAll('.clarity-xtable--data-bar-fill')
          .map((node) => node.element.style.width);
      expect(widths()).toEqual(['0%', '50%', '100%']);
      wrapper.vm.updateRow(wrapper.vm.getFilteredAndSortedData()[1], {
        qty: 100,
      });
      await flush();
      expect(widths()).toEqual(['0%', '100%', '100%']);
      wrapper.vm.updateDataSource('qty', 2, 200);
      await flush();
      expect(wrapper.vm.getFilteredAndSortedData()[2].qty).toBe(200);
      expect(wrapper.findAll('tbody td')[2].text()).toContain('200');
      expect(widths()).toEqual(['0%', '50%', '100%']);
    } finally {
      wrapper.unmount();
    }
  });

  it.each(['updateRow', 'updateDataSource'])(
    '%s updates data bar statistics and rendered values and removes disabled decorations',
    async (method) => {
      const wrapper = mountTable({
        plugins: [ConditionalFormatPlugin],
        data: [
          { id: 'a', qty: 0 },
          { id: 'b', qty: 10 },
          { id: 'c', qty: 20 },
        ],
        columns: [{ prop: 'qty' }],
        cellRules: [{ field: 'qty', op: 'dataBar' }],
      });
      try {
        await flush();
        expect(
          wrapper
            .findAll('.clarity-xtable--data-bar-fill')
            .map((node) => node.element.style.width),
        ).toEqual(['0%', '50%', '100%']);
        const row = wrapper.vm.getFilteredAndSortedData()[2];
        if (method === 'updateRow') wrapper.vm.updateRow(row, { qty: 40 });
        else wrapper.vm.updateDataSource('qty', 2, 40);
        await flush();
        expect(wrapper.vm.getFilteredAndSortedData()[2].qty).toBe(40);
        expect(wrapper.findAll('tbody td')[2].text()).toBe('40');
        expect(
          wrapper
            .findAll('.clarity-xtable--data-bar-fill')
            .map((node) => node.element.style.width),
        ).toEqual(['0%', '25%', '100%']);
        if (method === 'updateDataSource') {
          expect(wrapper.vm.undo()).toBe(true);
          await flush();
          expect(wrapper.vm.getFilteredAndSortedData()[2].qty).toBe(20);
          expect(wrapper.findAll('tbody td')[2].text()).toBe('20');
          expect(
            wrapper
              .findAll('.clarity-xtable--data-bar-fill')
              .map((node) => node.element.style.width),
          ).toEqual(['0%', '50%', '100%']);
          expect(wrapper.vm.redo()).toBe(true);
          await flush();
          expect(wrapper.findAll('tbody td')[2].text()).toBe('40');
          expect(
            wrapper
              .findAll('.clarity-xtable--data-bar-fill')
              .map((node) => node.element.style.width),
          ).toEqual(['0%', '25%', '100%']);
        }
        await wrapper.setProps({ cellRules: [] });
        expect(wrapper.find('.clarity-xtable--data-bar').exists()).toBe(false);
        expect(wrapper.findAll('tbody td').map((node) => node.text())).toEqual([
          '0',
          '10',
          '40',
        ]);
      } finally {
        wrapper.unmount();
      }
    },
  );
});
