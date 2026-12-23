import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { mountTable } from '@claritynexus/devkit/helpers/browser/mount-table';

describe('行展开', () => {
  it('点击展开按钮后显示详情，再点一次收起', async () => {
    const screen = await mountTable({
      props: {
        data: [{ id: 'a', name: '产品A' }],
        columns: [
          { type: 'expand', render: ({ row }) => `详情：${row.name}` },
          { prop: 'name', label: '名称' },
        ],
      },
    });
    const icon = screen.container.querySelector('.clarity-xtable--expand-icon');

    await userEvent.click(icon);
    await expect
      .element(screen.getByText('详情：产品A', { exact: true }))
      .toBeVisible();
    await userEvent.click(icon);
    await expect
      .element(screen.getByText('详情：产品A', { exact: true }))
      .not.toBeInTheDocument();
  });
});
