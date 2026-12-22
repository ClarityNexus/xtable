import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { mountTableWithApi } from '@claritynexus/devkit/helpers/browser/mount-table';
import { makeRows } from './helpers/table-fixtures';

// 挂载测量用的虚拟表格并定位到第 50 行
async function mountMeasuredTable() {
  const screen = await mountTableWithApi({
    props: {
      height: 320,
      buffer: 400,
      virtualScrollY: true,
      pager: false,
      rowKey: 'id',
      data: makeRows(120),
      columns: [{ prop: 'name', label: '名称', width: 240 }],
    },
    attrs: { style: { width: '360px' } },
  });
  const table = screen.container.querySelector('.clarity-xtable');
  const body = table.querySelector('.clarity-xtable--body-wrapper');

  await userEvent.wheel(body, { delta: { y: 40 } });
  await expect.poll(() => body.scrollTop).toBeGreaterThan(0);
  screen.tableRef.value.scrollToRow('r50');
  await expect
    .poll(() => table.querySelector('tr[data-v-index="50"]'))
    .not.toBeNull();
  await expect
    .poll(() => table.querySelector('tr[data-v-index="45"]'))
    .not.toBeNull();

  return { table, body };
}

describe('虚拟滚动', () => {
  it('滚动表格后显示后面的行并复用有限数量的行节点', async () => {
    const screen = await mountTableWithApi({
      props: {
        height: 220,
        virtualScrollY: true,
        pager: false,
        rowKey: 'id',
        data: makeRows(500),
        columns: [{ prop: 'name', label: '名称', width: 240 }],
      },
      attrs: { style: { width: '360px' } },
    });
    const body = screen.container.querySelector(
      '.clarity-xtable--body-wrapper',
    );
    const rows = () => screen.container.querySelectorAll('tr[data-v-row-key]');
    await userEvent.wheel(body, { delta: { y: 1200 } });
    await expect
      .poll(() => Number(rows()[0]?.dataset.vIndex))
      .toBeGreaterThan(0);
    expect(rows().length).toBeLessThan(100);
  });

  it('横向虚拟滚动后仍能显示固定列和定位到的列', async () => {
    const screen = await mountTableWithApi({
      props: {
        fit: false,
        height: 180,
        virtualScrollX: true,
        columnBuffer: 0,
        data: [
          Object.fromEntries([
            ['id', 'r1'],
            ['name', '产品1'],
            ...Array.from({ length: 12 }, (_, index) => [
              `column-${index}`,
              `单元格${index}`,
            ]),
          ]),
        ],
        rowKey: 'id',
        columns: [
          { key: 'fixed', prop: 'name', width: '25%', fixed: 'left' },
          ...Array.from({ length: 12 }, (_, index) => ({
            key: `column-${index}`,
            prop: `column-${index}`,
            width: 120,
          })),
          { key: 'tail', prop: 'name', width: 120, fixed: 'right' },
        ],
      },
      attrs: { style: { width: '600px' } },
    });
    const body = screen.container.querySelector(
      '.clarity-xtable--body-wrapper',
    );

    await userEvent.wheel(body, { delta: { x: 600 } });
    await expect.poll(() => body.scrollLeft).toBeGreaterThan(0);
    await expect
      .element(screen.container.querySelector('td[data-v-col-key="fixed"]'))
      .toBeVisible();
    screen.tableRef.value.scrollToCell('r1', 'column-10');
    await expect
      .poll(() =>
        screen.container.querySelector('td[data-v-col-key="column-10"]'),
      )
      .not.toBeNull();
  });

  it('横向滚到最后一列再返回后恢复原列窗口', async () => {
    const data = [
      Object.fromEntries([
        ['id', 'r1'],
        ...Array.from({ length: 40 }, (_, index) => [
          `column-${index}`,
          `单元格${index}`,
        ]),
      ]),
    ];
    const screen = await mountTableWithApi({
      props: {
        fit: false,
        height: 180,
        virtualScrollX: true,
        columnBuffer: 0,
        data,
        rowKey: 'id',
        columns: Array.from({ length: 40 }, (_, index) => ({
          key: `column-${index}`,
          prop: `column-${index}`,
          width: 120,
        })),
      },
      attrs: { style: { width: '600px' } },
    });
    const body = screen.container.querySelector(
      '.clarity-xtable--body-wrapper',
    );
    const columnKeys = () =>
      Array.from(
        screen.container.querySelectorAll('th[data-v-col-key]'),
        (header) => header.dataset.vColKey,
      );
    const initialColumns = columnKeys();

    await userEvent.wheel(body, { delta: { x: 10000 } });
    await expect.poll(() => body.scrollLeft).toBeGreaterThan(0);
    await expect.poll(() => columnKeys()).toContain('column-39');

    await userEvent.wheel(body, { delta: { x: -10000 } });
    await expect.poll(() => body.scrollLeft).toBe(0);
    await expect.poll(() => columnKeys()).toEqual(initialColumns);
  });

  it('视口上方行变高后保持当前行位置并回收行节点', async () => {
    const { table, body } = await mountMeasuredTable();
    const anchor = () => table.querySelector('tr[data-v-index="50"]');
    const measured = () => table.querySelector('tr[data-v-index="45"]');
    const before = {
      top: anchor().getBoundingClientRect().top,
      scrollTop: body.scrollTop,
    };
    const oldHeight = measured().getBoundingClientRect().height;

    measured().querySelector('td').style.borderBottom =
      '41px solid transparent';

    await expect
      .poll(() => measured().getBoundingClientRect().height)
      .toBeGreaterThan(oldHeight);
    await expect.poll(() => body.scrollTop).toBeGreaterThan(before.scrollTop);
    await expect
      .poll(() => Math.abs(anchor().getBoundingClientRect().top - before.top))
      .toBeLessThan(1);
    await expect
      .poll(() => table.querySelectorAll('tr[data-v-row-key]').length)
      .toBeLessThan(100);
  });

  it('隐藏期间的零尺寸观察不会覆盖已测行高', async () => {
    const { table, body } = await mountMeasuredTable();
    const anchor = () => table.querySelector('tr[data-v-index="50"]');
    const before = {
      top: Math.round(anchor().getBoundingClientRect().top),
      scrollTop: Math.round(body.scrollTop),
    };

    table.style.display = 'none';
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)),
    );
    table.style.display = '';

    await expect
      .poll(() => table.getBoundingClientRect().height)
      .toBeGreaterThan(0);
    await expect
      .poll(() => ({
        top: Math.round(anchor().getBoundingClientRect().top),
        scrollTop: Math.round(body.scrollTop),
      }))
      .toEqual(before);
  });
});
