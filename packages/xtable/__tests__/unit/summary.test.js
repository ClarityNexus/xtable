import { h } from 'vue';
import { flush } from './helpers/async';
import {
  makeRows,
  baseColumns,
  mountTable,
  autoCleanupDom,
} from './helpers/mount-table';

describe('合计行（组件级）', () => {
  autoCleanupDom();

  it('showSummary=true 时渲染合计行，sumText 自定义首列文本', async () => {
    const wrapper = mountTable({
      data: makeRows(3),
      columns: baseColumns,
      showSummary: true,
      sumText: '合计',
    });

    await flush();

    const summaryCells = wrapper.findAll('.clarity-xtable--row-summary td');

    expect(summaryCells.length).toBeGreaterThan(0);
    expect(summaryCells[0].text()).toBe('合计');
    expect(
      summaryCells.every((cell) =>
        cell.find('.clarity-xtable--cell-content').exists(),
      ),
    ).toBe(true);

    wrapper.unmount();
  });

  it('showSummary=false 时不渲染合计行', async () => {
    const wrapper = mountTable({
      data: makeRows(3),
      columns: baseColumns,
      showSummary: false,
    });

    await flush();

    expect(wrapper.find('.clarity-xtable--row-summary').exists()).toBe(false);

    wrapper.unmount();
  });

  it('summaryMethod 自定义合计计算结果', async () => {
    const wrapper = mountTable({
      data: makeRows(3),
      columns: baseColumns,
      showSummary: true,
      summaryMethod: ({ data }) => [`共 ${data.length} 条`],
    });

    await flush();

    const summaryCells = wrapper.findAll('.clarity-xtable--row-summary td');

    expect(summaryCells[0].text()).toContain('共 3 条');

    wrapper.unmount();
  });

  it.each(['top', 'bottom'])(
    'shares minimum-height containers across multiple %s summary rows',
    async (summaryPlacement) => {
      const wrapper = mountTable({
        data: makeRows(3),
        columns: baseColumns,
        showSummary: true,
        summaryPlacement,
        summaryMethod: () => [
          [h('div', { style: { minHeight: '80px' } }, 'Tall summary')],
          ['Second summary'],
        ],
      });
      try {
        await flush();
        const rows = wrapper.findAll(
          `.clarity-xtable--row-summary-${summaryPlacement}`,
        );
        expect(rows).toHaveLength(2);
        for (const row of rows) {
          expect(row.classes()).toContain('clarity-xtable--row');
          for (const cell of row.findAll('td')) {
            expect(cell.element.firstElementChild.className).toBe(
              'clarity-xtable--cell-content',
            );
          }
        }
        expect(
          rows[0]
            .find('.clarity-xtable--cell-content > div')
            .attributes('style'),
        ).toContain('min-height: 80px');
        expect(rows[1].text()).toContain('Second summary');
      } finally {
        wrapper.unmount();
      }
    },
  );
});
