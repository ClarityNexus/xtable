import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { mountTable } from '@claritynexus/devkit/helpers/browser/mount-table';

describe('行展开', () => {
  it('受控展开行变化后只显示指定行的详情', async () => {
    const screen = await mountTable({
      props: {
        rowKey: 'id',
        expandRowKeys: ['b'],
        data: [
          { id: 'a', name: '产品A' },
          { id: 'b', name: '产品B' },
        ],
        columns: [
          { type: 'expand', render: ({ row }) => `详情：${row.name}` },
          { prop: 'name', label: '名称' },
        ],
      },
    });

    await expect
      .element(screen.getByText('详情：产品B', { exact: true }))
      .toBeVisible();
    await expect
      .element(screen.getByText('详情：产品A', { exact: true }))
      .not.toBeInTheDocument();

    await screen.rerender({ expandRowKeys: ['a'] });
    await expect
      .element(screen.getByText('详情：产品A', { exact: true }))
      .toBeVisible();
    await expect
      .element(screen.getByText('详情：产品B', { exact: true }))
      .not.toBeInTheDocument();
  });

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

  it('行展开条件优先生效，只允许指定行展开', async () => {
    const screen = await mountTable({
      props: {
        rowKey: 'id',
        data: [
          { id: 'a', name: '产品A' },
          { id: 'b', name: '产品B' },
        ],
        columns: [
          { type: 'expand', render: ({ row }) => `详情：${row.name}` },
          { prop: 'name', label: '名称' },
        ],
        expandable: () => true,
        rowExpandable: (row) => row.id === 'a',
      },
    });
    const rowA = screen.container.querySelector('tr[data-v-row-key="a"]');
    const rowB = screen.container.querySelector('tr[data-v-row-key="b"]');
    const icon = rowA.querySelector('.clarity-xtable--expand-icon');

    await expect.element(icon).toBeVisible();
    expect(rowB.querySelector('.clarity-xtable--expand-icon')).toBeNull();
    await userEvent.click(icon);
    await expect.element(screen.getByText('详情：产品A')).toBeVisible();
    await expect
      .element(screen.getByText('详情：产品B'))
      .not.toBeInTheDocument();
  });
});
