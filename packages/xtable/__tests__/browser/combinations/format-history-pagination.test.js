import { describe, expect, it } from 'vitest';
import { ref } from 'vue';
import { ConditionalFormatPlugin } from '@claritynexus/plugin-format';
import { mountTableWithApi } from '../helpers/mount-table';

describe('数据更新、历史记录和 dataBar 一起使用', () => {
  it.each([
    { pager: false, virtualScrollY: false, reactiveSource: false },
    { pager: false, virtualScrollY: false, reactiveSource: true },
    { pager: false, virtualScrollY: true, reactiveSource: false },
    { pager: false, virtualScrollY: true, reactiveSource: true },
    { pager: true, virtualScrollY: false, reactiveSource: false },
    { pager: true, virtualScrollY: false, reactiveSource: true },
    { pager: true, virtualScrollY: true, reactiveSource: false },
    { pager: true, virtualScrollY: true, reactiveSource: true },
  ])(
    '分页 $pager、纵向虚拟滚动 $virtualScrollY、响应式数据 $reactiveSource',
    async ({ pager, virtualScrollY, reactiveSource }) => {
      const rows = [
        { id: 'a', qty: 0 },
        { id: 'b', qty: 50 },
        { id: 'c', qty: 100 },
      ];
      const screen = await mountTableWithApi({
        props: {
          data: reactiveSource ? ref(rows).value : rows,
          columns: [{ prop: 'qty', rules: [{ type: 'dataBar' }] }],
          plugins: [ConditionalFormatPlugin],
          rowSelection: true,
          highlightCurrentRow: true,
          rowKey: 'id',
          pager,
          virtualScrollY,
        },
      });
      const cells = () =>
        screen.container.querySelectorAll('td[data-v-col-key="qty"]');
      const widths = () =>
        Array.from(
          screen.container.querySelectorAll('.clarity-xtable--data-bar-fill'),
          (node) => node.style.width,
        );

      await expect
        .poll(() => Array.from(cells(), (cell) => cell.textContent.trim()))
        .toEqual(['0', '50', '100']);
      await expect.poll(widths).toEqual(['0%', '50%', '100%']);

      const api = screen.tableRef.value;
      api.setCurrentRow(api.dataSource.data[1]);
      api.updateRow(api.dataSource.data[1], { qty: 100 });
      await expect
        .poll(() => Array.from(cells(), (cell) => cell.textContent.trim()))
        .toEqual(['0', '100', '100']);
      await expect.poll(widths).toEqual(['0%', '100%', '100%']);
      await expect
        .element(
          screen.container.querySelector(
            '.clarity-xtable--row-current td[data-v-col-key="qty"]',
          ),
        )
        .toHaveTextContent('100');

      api.updateDataSource('qty', 2, 200);
      await expect
        .poll(() => Array.from(cells(), (cell) => cell.textContent.trim()))
        .toEqual(['0', '100', '200']);
      await expect.poll(widths).toEqual(['0%', '50%', '100%']);
      expect(api.undo()).toBe(true);
      await expect
        .poll(() => Array.from(cells(), (cell) => cell.textContent.trim()))
        .toEqual(['0', '100', '100']);
      await expect.poll(widths).toEqual(['0%', '100%', '100%']);
      expect(api.redo()).toBe(true);
      await expect
        .poll(() => Array.from(cells(), (cell) => cell.textContent.trim()))
        .toEqual(['0', '100', '200']);
      await expect.poll(widths).toEqual(['0%', '50%', '100%']);
    },
  );
});
