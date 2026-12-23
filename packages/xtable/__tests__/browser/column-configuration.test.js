import { describe, expect, it } from 'vitest';
import { mountTable } from '@claritynexus/devkit/helpers/browser/mount-table';

describe('列配置', () => {
  it('多级表头、条件列和枚举配置显示正确内容', async () => {
    const screen = await mountTable({
      props: {
        data: [
          {
            id: 'a',
            name: '产品A',
            model: 'M-1000',
            supplier: '供应商A',
            transportDays: 3,
            category: '数码',
          },
        ],
        columns: [
          {
            label: '产品信息',
            children: [
              { prop: 'name', label: '名称' },
              { prop: 'model', label: '型号' },
            ],
          },
          { prop: 'supplier', label: '供应商', vIf: false },
          { prop: 'transportDays', label: '运输天数', vIf: false },
          {
            prop: 'category',
            label: '品类',
            optionLabel: 'label',
            options: [{ value: '数码', label: '数码·枚举' }],
          },
        ],
      },
    });

    const groupHeader = screen.getByRole('columnheader', {
      name: /^产品信息/,
    });

    await expect.element(groupHeader).toBeVisible();
    await expect.element(groupHeader).toHaveAttribute('colspan', '2');
    await expect
      .element(screen.container.querySelector('td[data-v-col-key="supplier"]'))
      .not.toBeInTheDocument();
    await expect
      .element(
        screen.container.querySelector('td[data-v-col-key="transportDays"]'),
      )
      .not.toBeInTheDocument();
    await expect
      .element(screen.getByRole('gridcell', { name: '数码·枚举' }))
      .toBeVisible();
  });

  it('固定列开启后左列保持固定并显示右侧列', async () => {
    const screen = await mountTable({
      props: {
        fit: false,
        data: [{ id: 'a', name: '产品A', note: '右固定' }],
        columns: [
          { prop: 'name', label: '名称', width: 100, fixed: 'left' },
          { prop: 'id', label: '编号', width: 800 },
          { prop: 'note', label: '备注', width: 100, fixed: 'right' },
        ],
      },
      attrs: { style: { width: '500px' } },
    });

    expect(
      getComputedStyle(
        screen.container.querySelector('td[data-v-col-key="name"]'),
      ).position,
    ).toBe('sticky');
    await expect
      .element(screen.getByRole('gridcell', { name: '右固定' }))
      .toBeVisible();
  });
});
