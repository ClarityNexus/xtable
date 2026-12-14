import { RangePlugin } from '@claritynexus/plugin-range';
import { mountTable, autoCleanupDom } from './helpers/mount-table';
import { flush } from './helpers/async';

describe('range HTML clipboard integration', () => {
  autoCleanupDom();

  it('uses normal permission, truncation and single undo semantics for explicit HTML paste', async () => {
    const wrapper = mountTable({
      plugins: [RangePlugin],
      rangeSelection: true,
      data: [
        { id: 'a', x: 1, y: 2 },
        { id: 'b', x: 3, y: 4 },
      ],
      columns: [{ prop: 'x' }, { prop: 'y', readonly: true }],
    });
    await flush();
    wrapper.vm.setSelectionBoxes([
      { rowStart: 0, rowEnd: 1, columnStart: 0, columnEnd: 1 },
    ]);
    const html =
      '<table><tr><td>10</td><td>20</td><td>outside</td></tr><tr><td>30</td><td>40</td></tr></table>';
    const result = await wrapper.vm.pasteToSelectionResult(html, {
      format: 'html',
    });
    expect(result).toMatchObject({
      text: html,
      applied: true,
      truncated: true,
      inputRows: 2,
      inputColumns: 3,
    });
    expect(wrapper.vm.dataSource.data.map(({ x, y }) => [x, y])).toEqual([
      ['10', 2],
      ['30', 4],
    ]);
    expect(wrapper.vm.undo()).toBe(true);
    expect(wrapper.vm.dataSource.data.map(({ x, y }) => [x, y])).toEqual([
      [1, 2],
      [3, 4],
    ]);
    wrapper.unmount();
  });
});
