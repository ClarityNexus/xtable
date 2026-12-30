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

  it('汇总内容垂直居中并遵循各列文字对齐方式', async () => {
    const screen = await mountTable({
      props: {
        pager: false,
        showSummary: true,
        data: [{ id: 'a', left: '甲', center: '乙', right: '丙' }],
        columns: [
          { prop: 'left', label: '左对齐', align: 'left', width: 180 },
          { prop: 'center', label: '居中', align: 'center', width: 180 },
          { prop: 'right', label: '右对齐', align: 'right', width: 180 },
        ],
        summaryMethod: () => ['左侧', '中间', '右侧'],
      },
      attrs: { style: { width: '540px' } },
    });

    await expect.element(screen.getByText('中间')).toBeVisible();

    /* 文本范围反映真实文字位置，元素盒子可能铺满单元格 */
    for (const [index, text] of ['左侧', '中间', '右侧'].entries()) {
      const span = screen.getByText(text).element();
      const content = span.parentElement;
      const range = document.createRange();
      range.selectNodeContents(span);
      const textRect = range.getBoundingClientRect();
      const contentRect = content.getBoundingClientRect();

      expect(contentRect.height).toBeGreaterThan(textRect.height);
      expect(
        Math.abs(
          textRect.top +
            textRect.height / 2 -
            (contentRect.top + contentRect.height / 2),
        ),
      ).toBeLessThanOrEqual(1);

      const actual = [
        textRect.left,
        textRect.left + textRect.width / 2,
        textRect.right,
      ][index];
      const expected = [
        contentRect.left,
        contentRect.left + contentRect.width / 2,
        contentRect.right,
      ][index];
      expect(Math.abs(actual - expected)).toBeLessThanOrEqual(1);
    }
  });
});
