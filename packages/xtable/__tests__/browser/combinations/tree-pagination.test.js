import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { mountTable } from '@claritynexus/devkit/helpers/browser/mount-table';

describe('树形数据和分页一起使用', () => {
  it.fails('分页时展开父行后显示它的子行', async () => {
    const screen = await mountTable({
      props: {
        pager: true,
        pageSize: 1,
        pageSizes: [1],
        rowKey: 'id',
        treeProps: { children: 'children' },
        data: [
          {
            id: 'a',
            name: '父产品A',
            children: [{ id: 'a1', name: '子产品A' }],
          },
          {
            id: 'b',
            name: '父产品B',
            children: [{ id: 'b1', name: '子产品B' }],
          },
        ],
        columns: [{ prop: 'name', label: '名称' }],
      },
    });

    // 开启分页后展开当前页的父行
    // 当前实现只标记父行展开，子行没有进入当前页展示
    // 预期当前页仍显示父行下的子行，依据不分页时相同树数据的展开行为
    await userEvent.click(
      screen.container.querySelector('.clarity-xtable--expand-icon'),
    );
    // 子行未出现是当前分页实现的已知失败，缩短断言等待以免占满测试超时
    await expect
      .element(screen.getByRole('gridcell', { name: '子产品A' }), {
        timeout: 500,
      })
      .toBeVisible();
  });
});
