import { RangePlugin } from '@claritynexus/plugin-range';
import { FindPlugin } from '@claritynexus/plugin-find';
import { ConditionalFormatPlugin } from '@claritynexus/plugin-format';
import { mountTable, autoCleanupDom } from './helpers/mount-table';
import { flush } from './helpers/async';

describe('Range / Find / Format 数据修订', () => {
  autoCleanupDom();

  it.each(['plain', 'paged', 'tree'])(
    '%s 管线的写入与历史回放同步查询、统计和格式',
    async (mode) => {
      const rows = [
        { id: 'a', x: 10 },
        { id: 'b', x: 20 },
        { id: 'c', x: 30 },
      ];
      let pushTableSnapshot;
      const snapshotPlugin = {
        name: 'test.snapshot',
        apiVersion: 1,
        setup(ctx) {
          ctx.hook('table.bind', (api) => {
            pushTableSnapshot = api.table.pushTableSnapshot;
          });
        },
      };
      const wrapper = mountTable({
        plugins: [
          RangePlugin,
          FindPlugin,
          ConditionalFormatPlugin,
          snapshotPlugin,
        ],
        rangeSelection: true,
        find: true,
        data:
          mode === 'tree' ? [{ ...rows[0], children: rows.slice(1) }] : rows,
        columns: [{ prop: 'x', rules: [{ type: 'dataBar' }] }],
        ...(mode === 'paged' ? { pager: true, pageSize: 2 } : {}),
        ...(mode === 'tree'
          ? { treeProps: { children: 'children' }, defaultExpandAll: true }
          : {}),
      });

      try {
        await flush();
        expect(
          wrapper.vm.setSelectionBoxes([
            { rowStart: 0, rowEnd: 1, columnStart: 0, columnEnd: 0 },
          ]),
        ).toBe(true);
        wrapper.vm.openFind();
        await flush();
        await wrapper.find('.clarity-xtable--find-input').setValue('40');

        const check = async (sum, hits, widths) => {
          await flush();
          expect(wrapper.vm.getSelectionStats().sum).toBe(sum);
          expect(wrapper.find('.clarity-xtable--find-count').text()).toBe(hits);
          expect(
            wrapper
              .findAll('.clarity-xtable--data-bar-fill')
              .map((bar) => bar.element.style.width),
          ).toEqual(widths);
        };

        await check(
          30,
          '0 / 0',
          mode === 'paged' ? ['0%', '50%'] : ['0%', '50%', '100%'],
        );
        await wrapper.vm.pasteToSelection('20\n40');
        await check(
          60,
          '1 / 1',
          mode === 'paged' ? ['0%', '100%'] : ['0%', '100%', '50%'],
        );
        expect(
          wrapper
            .findAll('td[data-v-col-key="x"]')
            .slice(0, 2)
            .map((cell) => cell.text()),
        ).toEqual(['20', '40']);
        expect(wrapper.vm.undo()).toBe(true);
        await check(
          30,
          '0 / 0',
          mode === 'paged' ? ['0%', '50%'] : ['0%', '50%', '100%'],
        );
        expect(wrapper.vm.redo()).toBe(true);
        await check(
          60,
          '1 / 1',
          mode === 'paged' ? ['0%', '100%'] : ['0%', '100%', '50%'],
        );

        wrapper.vm.updateDataSource('x', 0, 40);
        await check(
          80,
          '1 / 2',
          mode === 'paged' ? ['100%', '100%'] : ['100%', '100%', '0%'],
        );
        expect(wrapper.vm.undo()).toBe(true);
        await check(
          60,
          '1 / 1',
          mode === 'paged' ? ['0%', '100%'] : ['0%', '100%', '50%'],
        );

        wrapper.vm.openFind('replace');
        await flush();
        const replacement = wrapper.findAll('.clarity-xtable--find-input')[1];

        await replacement.setValue('10');
        await replacement.trigger('keydown', { key: 'Enter' });
        await check(
          30,
          '0 / 0',
          mode === 'paged' ? ['50%', '0%'] : ['50%', '0%', '100%'],
        );
        expect(wrapper.vm.undo()).toBe(true);
        await check(
          60,
          '1 / 1',
          mode === 'paged' ? ['0%', '100%'] : ['0%', '100%', '50%'],
        );
        expect(wrapper.vm.redo()).toBe(true);
        await check(
          30,
          '0 / 0',
          mode === 'paged' ? ['50%', '0%'] : ['50%', '0%', '100%'],
        );

        wrapper.vm.fillSelection('down');
        await check(
          40,
          '0 / 0',
          mode === 'paged' ? ['0%', '0%'] : ['0%', '0%', '100%'],
        );
        expect(wrapper.vm.undo()).toBe(true);
        await check(
          30,
          '0 / 0',
          mode === 'paged' ? ['50%', '0%'] : ['50%', '0%', '100%'],
        );
        expect(wrapper.vm.redo()).toBe(true);
        await check(
          40,
          '0 / 0',
          mode === 'paged' ? ['0%', '0%'] : ['0%', '0%', '100%'],
        );
        wrapper.vm.clearRangeValues();
        await check(
          0,
          '0 / 0',
          mode === 'paged' ? ['0%', '0%'] : ['0%', '0%', '100%'],
        );
        expect(wrapper.vm.copySelection({ write: false })).toBe('\n');
        expect(wrapper.vm.undo()).toBe(true);
        await check(
          40,
          '0 / 0',
          mode === 'paged' ? ['0%', '0%'] : ['0%', '0%', '100%'],
        );
        expect(wrapper.vm.redo()).toBe(true);
        await check(
          0,
          '0 / 0',
          mode === 'paged' ? ['0%', '0%'] : ['0%', '0%', '100%'],
        );

        if (mode === 'paged') {
          await wrapper.setProps({ pageNo: 2 });
          await check(0, '0 / 0', ['100%']);
          expect(wrapper.vm.getSelectionBoxes()).toEqual([]);
          await wrapper.setProps({ pageNo: 1 });
        } else if (mode === 'tree') {
          await wrapper.setProps({ defaultExpandAll: false });
          await check(0, '0 / 0', ['0%']);
          expect(wrapper.vm.getSelectionBoxes()).toEqual([]);
          await wrapper.setProps({ defaultExpandAll: true });
        }

        pushTableSnapshot();
        await wrapper.setProps({
          data: [
            { id: 'd', x: 40 },
            { id: 'e', x: 80 },
          ],
        });
        await check(0, '1 / 1', ['0%', '100%']);
        expect(wrapper.vm.getSelectionBoxes()).toEqual([]);
        expect(wrapper.vm.undo()).toBe(true);
        await check(
          0,
          '0 / 0',
          mode === 'paged' ? ['0%', '0%'] : ['0%', '0%', '100%'],
        );
        expect(wrapper.vm.getSelectionBoxes()).toEqual([]);
        expect(
          wrapper.findAll('td[data-v-col-key="x"]').map((cell) => cell.text()),
        ).toEqual(mode === 'paged' ? ['', ''] : ['', '', '30']);
        expect(wrapper.vm.redo()).toBe(true);
        await check(0, '1 / 1', ['0%', '100%']);
        expect(wrapper.vm.getSelectionBoxes()).toEqual([]);
      } finally {
        wrapper.unmount();
      }
    },
  );
});
