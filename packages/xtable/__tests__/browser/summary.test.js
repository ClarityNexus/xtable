import { describe, expect, it } from 'vitest';
import { mountTable } from '@claritynexus/devkit/helpers/browser/mount-table';

describe('合计行', () => {
  it('显示所有可见行的销量总和', async () => {
    const screen = await mountTable({
      props: {
        showSummary: true,
        summaryPlacement: 'top',
        data: [
          { id: 'a', name: '产品A', quantity: 3 },
          { id: 'b', name: '产品B', quantity: 7 },
        ],
        columns: [
          { prop: 'name', label: '名称' },
          { prop: 'quantity', label: '销量' },
        ],
        summaryMethod: ({ columns, data }) =>
          columns.map((column) =>
            column.prop === 'quantity'
              ? data.reduce((sum, row) => sum + row.quantity, 0)
              : '',
          ),
      },
    });

    expect(
      screen.container.querySelector('.clarity-xtable--row-summary')
        .textContent,
    ).toContain('10');
    await expect
      .element(screen.container.querySelector('.clarity-xtable--summary-top'))
      .toBeVisible();
    expect(
      screen.container
        .querySelector('.clarity-xtable--row-summary')
        .getBoundingClientRect().bottom,
    ).toBeLessThanOrEqual(
      screen.container
        .querySelector('tbody td[data-v-col-key="name"]')
        .getBoundingClientRect().top + 1,
    );

    await screen.rerender({ summaryPlacement: 'bottom' });
    await expect
      .element(
        screen.container.querySelector('.clarity-xtable--summary-bottom'),
      )
      .toBeVisible();
    await expect
      .element(screen.container.querySelector('.clarity-xtable--summary-top'))
      .not.toBeInTheDocument();

    await screen.rerender({
      summaryMethod: ({ columns, data }) =>
        columns.map((column) =>
          column.prop === 'quantity'
            ? data.reduce((sum, row) => sum + row.quantity, 0) / data.length
            : '',
        ),
    });
    await expect
      .poll(
        () =>
          screen.container.querySelector('.clarity-xtable--row-summary')
            .textContent,
      )
      .toContain('5');
  });
});
