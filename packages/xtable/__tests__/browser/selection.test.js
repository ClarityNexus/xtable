import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import {
  mountTable,
  mountTableWithApi,
} from '@claritynexus/devkit/helpers/browser/mount-table';

describe('行选择', () => {
  it('勾选单行后只选中这一行', async () => {
    const screen = await mountTable({
      props: {
        data: [
          { id: 'a', name: '产品A' },
          { id: 'b', name: '产品B' },
        ],
        rowKey: 'id',
        columns: [
          { type: 'selection', width: 48 },
          { prop: 'name', label: '名称' },
        ],
      },
    });
    const checkboxes = screen.getByRole('treegrid').getByRole('checkbox');

    await checkboxes.nth(1).click();
    await expect.element(checkboxes.nth(1)).toBeChecked();
    await expect.element(checkboxes.nth(2)).not.toBeChecked();
  });

  it('点击数据单元格后选中这一行，再点击一次取消选择', async () => {
    const screen = await mountTableWithApi({
      props: {
        rowKey: 'id',
        rowSelection: true,
        data: [
          { id: 'a', name: '产品A' },
          { id: 'b', name: '产品B' },
        ],
        columns: [
          { type: 'selection', width: 48 },
          { prop: 'name', label: '名称' },
        ],
      },
    });
    const cell = screen.getByRole('gridcell', { name: '产品A' });
    const checkbox = screen.getByRole('checkbox').nth(1);

    await cell.click();
    await expect.element(checkbox).toBeChecked();
    await cell.click();
    await expect.element(checkbox).not.toBeChecked();
  });

  it('点击行复选框后选中对应产品', async () => {
    const screen = await mountTable({
      props: {
        rowKey: 'id',
        rowSelection: true,
        data: [
          { id: 'a', name: '产品A' },
          { id: 'b', name: '产品B' },
        ],
        columns: [
          { type: 'selection', width: 48 },
          { prop: 'name', label: '名称' },
        ],
      },
    });
    const checkbox = screen.getByRole('checkbox').nth(2);

    await checkbox.click();
    await expect.element(checkbox).toBeChecked();
    await expect
      .element(screen.container.querySelectorAll('tbody tr')[1])
      .toHaveAttribute('aria-selected', 'true');
  });

  it('点击表头复选框全选后可调用 API 清除选择', async () => {
    const screen = await mountTableWithApi({
      props: {
        rowKey: 'id',
        rowSelection: true,
        data: [
          { id: 'a', name: '产品A' },
          { id: 'b', name: '产品B' },
          { id: 'c', name: '产品C' },
        ],
        columns: [
          { type: 'selection', width: 48 },
          { prop: 'name', label: '名称' },
        ],
      },
    });
    const checkboxes = screen.getByRole('checkbox');

    await checkboxes.nth(0).click();
    await expect.element(checkboxes.nth(1)).toBeChecked();
    await expect.element(checkboxes.nth(2)).toBeChecked();
    await expect.element(checkboxes.nth(3)).toBeChecked();

    screen.tableRef.value.clearSelection();
    await expect.element(checkboxes.nth(1)).not.toBeChecked();
    await expect.element(checkboxes.nth(2)).not.toBeChecked();
    await expect.element(checkboxes.nth(3)).not.toBeChecked();
  });

  it('翻页后保留选中行，关闭分页后仍能看到已选状态', async () => {
    const screen = await mountTable({
      props: {
        pager: true,
        pageSize: 2,
        pageSizes: [2],
        rowKey: 'id',
        data: [
          { id: 'a', name: '产品A' },
          { id: 'b', name: '产品B' },
          { id: 'c', name: '产品C' },
          { id: 'd', name: '产品D' },
        ],
        columns: [
          { type: 'selection', width: 48, reserveSelection: true },
          { prop: 'name', label: '名称' },
        ],
      },
    });

    await screen.getByRole('checkbox').nth(1).click();
    await screen.getByRole('button', { name: '下一页' }).click();
    await expect
      .element(screen.getByRole('gridcell', { name: '产品C' }))
      .toBeVisible();
    await screen.getByRole('checkbox').nth(1).click();
    await screen.getByRole('button', { name: '第一页' }).click();
    await expect.element(screen.getByRole('checkbox').nth(1)).toBeChecked();

    await screen.rerender({ pager: false });
    await expect.element(screen.getByRole('checkbox').nth(1)).toBeChecked();
    await expect.element(screen.getByRole('checkbox').nth(3)).toBeChecked();
  });

  it('用方向键和空格在行之间切换单选状态', async () => {
    const screen = await mountTable({
      props: {
        rowKey: 'id',
        rowSelection: true,
        data: [
          { id: 'a', name: '产品A' },
          { id: 'b', name: '产品B' },
        ],
        columns: [{ prop: 'name', label: '名称' }],
      },
    });
    const firstRow = screen.container.querySelector(
      'tbody tr[data-v-index="0"]',
    );
    const secondRadio = screen.getByRole('radio').nth(1);

    await screen.getByRole('gridcell', { name: '产品A' }).click();
    await expect.element(firstRow).toHaveAttribute('aria-selected', 'true');
    await userEvent.keyboard('{ArrowDown}{Space}');
    await expect.element(firstRow).toHaveAttribute('aria-selected', 'false');
    await expect.element(secondRadio).toBeChecked();
  });

  it('排序后全选仍能选中所有产品', async () => {
    const screen = await mountTable({
      props: {
        rowKey: 'id',
        rowSelection: true,
        data: [
          { id: 'a', name: '3' },
          { id: 'b', name: '1' },
          { id: 'c', name: '2' },
        ],
        columns: [
          { type: 'selection', width: 48 },
          { prop: 'name', label: '名称', sortable: true },
        ],
      },
    });
    const sortButton = screen.container.querySelector(
      '.clarity-xtable--sort-icon',
    );
    const checkboxes = screen.getByRole('checkbox');

    await userEvent.click(sortButton);
    await expect
      .poll(() =>
        Array.from(
          screen.container.querySelectorAll('tbody td[data-v-col-key="name"]'),
        ).map((cell) => cell.textContent.trim()),
      )
      .toEqual(['1', '2', '3']);
    await checkboxes.nth(0).click();

    await expect.element(checkboxes.nth(1)).toBeChecked();
    await expect.element(checkboxes.nth(2)).toBeChecked();
    await expect.element(checkboxes.nth(3)).toBeChecked();
  });

  it('没有选择列时点击行会切换单选项', async () => {
    const screen = await mountTable({
      props: {
        rowKey: 'id',
        rowSelection: true,
        data: [
          { id: 'a', name: '产品A' },
          { id: 'b', name: '产品B' },
        ],
        columns: [{ prop: 'name', label: '名称' }],
      },
    });
    const first = screen.getByRole('radio').nth(0);
    const second = screen.getByRole('radio').nth(1);

    await screen.getByRole('gridcell', { name: '产品B' }).click();
    await expect.element(second).toBeChecked();
    await expect.element(first).not.toBeChecked();

    await screen.getByRole('gridcell', { name: '产品A' }).click();
    await expect.element(first).toBeChecked();
    await expect.element(second).not.toBeChecked();

    await second.click();
    await expect.element(second).toBeChecked();
    await expect.element(first).not.toBeChecked();
  });
});
