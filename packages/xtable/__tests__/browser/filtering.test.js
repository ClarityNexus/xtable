import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { mountTableWithApi } from '@claritynexus/devkit/helpers/browser/mount-table';
import { getCells } from './helpers/table-locators';

describe('表格筛选', () => {
  // Antdv Next Popover 通过 Transition 生命周期完成定位，测试环境需要关闭 Transition stub
  it('设置品类筛选后只显示对应产品', async () => {
    const screen = await mountTableWithApi({
      global: { stubs: { transition: false } },
      props: {
        data: [
          { id: 'a', name: '产品A', category: '数码' },
          { id: 'b', name: '产品B', category: '家具' },
          { id: 'c', name: '产品C', category: '数码' },
        ],
        columns: [
          { prop: 'name', label: '名称' },
          {
            prop: 'category',
            label: '品类',
            filterOptions: [
              { label: '数码', value: '数码' },
              { label: '家具', value: '家具' },
            ],
          },
        ],
      },
    });

    const filterIcon = screen.container.querySelector(
      '.clarity-xtable--filter-icon',
    );

    await userEvent.click(filterIcon);
    const option = screen.getByRole('checkbox', {
      name: '数码',
      exact: true,
    });
    const confirm = screen.getByRole('button', {
      name: '确认',
      exact: true,
    });
    await expect.element(option).toBeVisible();
    await expect.element(confirm).toBeVisible();
    await option.click();
    await confirm.click();

    await expect
      .poll(() =>
        getCells(screen.container, 'name').map((cell) =>
          cell.textContent.trim(),
        ),
      )
      .toEqual(['产品A', '产品C']);
  });

  it('调用筛选 API、点击筛选项和修改受控值后显示对应产品', async () => {
    const screen = await mountTableWithApi({
      global: { stubs: { transition: false } },
      props: {
        data: [
          { id: 'a', name: '产品A', category: '数码', model: 'M-1000' },
          { id: 'b', name: '产品B', category: '家具', model: 'M-2000' },
          { id: 'c', name: '产品C', category: '数码', model: 'M-3000' },
        ],
        columns: [
          { prop: 'name', label: '名称' },
          {
            prop: 'category',
            label: '品类',
            filterOptions: [
              { label: '数码', value: '数码' },
              { label: '家具', value: '家具' },
            ],
          },
          { prop: 'model', label: '型号' },
        ],
      },
    });
    const api = screen.tableRef.value;

    api.filter({ category: ['数码'] });
    await expect
      .poll(() =>
        getCells(screen.container, 'name').map((cell) =>
          cell.textContent.trim(),
        ),
      )
      .toEqual(['产品A', '产品C']);

    api.clearFilter();
    await expect.poll(() => getCells(screen.container, 'name')).toHaveLength(3);

    await userEvent.click(
      screen.container.querySelector('.clarity-xtable--filter-icon'),
    );
    const option = screen.getByRole('checkbox', {
      name: '家具',
      exact: true,
    });
    const confirm = screen.getByRole('button', {
      name: '确认',
      exact: true,
    });
    await expect.element(option).toBeVisible();
    await expect.element(confirm).toBeVisible();
    await option.click();
    await confirm.click();
    await expect
      .poll(() =>
        getCells(screen.container, 'name').map((cell) =>
          cell.textContent.trim(),
        ),
      )
      .toEqual(['产品B']);

    api.clearFilter();
    await expect.poll(() => getCells(screen.container, 'name')).toHaveLength(3);

    screen.state.filterOptionValues = { model: ['M-1000'] };
    await expect
      .poll(() =>
        getCells(screen.container, 'model').map((cell) =>
          cell.textContent.trim(),
        ),
      )
      .toEqual(['M-1000']);
  });
});
