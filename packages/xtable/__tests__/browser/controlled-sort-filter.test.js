import { describe, expect, it, vi } from 'vitest';
import { h, nextTick, onMounted, shallowRef } from 'vue';
import { render } from 'vitest-browser-vue';
import { UI_ADAPTER_KEY } from '@claritynexus/shared';
import { XTable } from '@claritynexus/xtable';
import { createAdapter } from '@claritynexus/ui-antdv-next';
import { mountTableWithApi } from '@claritynexus/devkit/helpers/browser/mount-table';

const rows = [
  { id: '1', qty: 3, category: 'fruit' },
  { id: '2', qty: 1, category: 'veg' },
  { id: '3', qty: 2, category: 'fruit' },
];

const columns = [
  { prop: 'qty', key: 'quantity', label: '数量', sortable: true },
  { prop: 'category', key: 'category', label: '分类' },
];

/** 挂载受控排序筛选表格 */
function mountControlledTable(props) {
  return mountTableWithApi({
    props: { rowKey: 'id', pager: false, data: rows, columns, ...props },
  });
}

/** 同步记录表格挂载时的首屏数据 */
async function mountInitialTable(props) {
  const tableRef = shallowRef(null);
  let initialRows;
  const component = {
    setup() {
      onMounted(() => {
        initialRows = tableRef.value
          .getFilteredAndSortedData()
          .map((row) => row.id);
      });
      return () =>
        h(XTable, {
          rowKey: 'id',
          pager: false,
          data: rows,
          columns,
          ...props,
          ref: tableRef,
        });
    },
  };
  const screen = await render(component, {
    global: { provide: { [UI_ADAPTER_KEY]: createAdapter() } },
  });

  return { ...screen, tableRef, initialRows };
}

/** 等待可见行和公开数据结果一致 */
async function expectRows(screen, ids) {
  await nextTick();
  await expect
    .poll(() =>
      Array.from(
        screen.container.querySelectorAll('tbody tr[data-v-row-key]'),
      ).map((row) => row.getAttribute('data-v-row-key')),
    )
    .toEqual(ids);
  expect(
    screen.tableRef.value.getFilteredAndSortedData().map((row) => row.id),
  ).toEqual(ids);
}

describe('受控排序和筛选', () => {
  it.each([
    [{ sortOrders: { qty: 'ascending' } }, ['2', '3', '1']],
    [{ filterOptionValue: { category: 'fruit' } }, ['1', '3']],
    [{ filterOptionValues: { category: ['fruit'] } }, ['1', '3']],
    [
      {
        sortOrders: { quantity: 'ascending' },
        filterOptionValue: { category: 'fruit' },
      },
      ['3', '1'],
    ],
    [
      {
        sortOrders: { quantity: 'descending' },
        filterOptionValues: { category: ['fruit'] },
      },
      ['1', '3'],
    ],
    [
      {
        filterOptionValue: { category: 'veg' },
        filterOptionValues: { category: ['fruit'] },
      },
      ['1', '3'],
    ],
    [
      { sortOrders: { category: 'ascending', quantity: 'ascending' } },
      ['3', '1', '2'],
    ],
    [
      {
        remote: true,
        sortOrders: { quantity: 'ascending' },
        filterOptionValues: { category: ['fruit'] },
      },
      ['1', '2', '3'],
    ],
  ])('初始配置 %j 显示对应结果且不触发事件', async (controlled, ids) => {
    const onSortChange = vi.fn();

    const onFilterChange = vi.fn();

    const screen = await mountInitialTable({
      ...controlled,
      onSortChange,
      onFilterChange,
    });

    expect(screen.initialRows).toEqual(ids);
    await expectRows(screen, ids);
    expect(onSortChange).not.toHaveBeenCalled();
    expect(onFilterChange).not.toHaveBeenCalled();
  });

  it.each(['filterOptionValue', 'filterOptionValues'])(
    '更新和清空 %s 及排序后显示最新数据',
    async (filterProp) => {
      const valueOf = (value) =>
        filterProp === 'filterOptionValues' ? [value] : value;

      const screen = await mountControlledTable({
        sortOrders: { quantity: 'ascending' },
        [filterProp]: { category: valueOf('fruit') },
      });

      screen.state.sortOrders = { quantity: 'descending' };
      screen.state[filterProp] = { category: valueOf('veg') };
      await expectRows(screen, ['2']);

      screen.state[filterProp] = { category: null };
      await expectRows(screen, ['1', '3', '2']);

      screen.state.data = [{ id: '4', qty: 0 }, ...rows];
      await expectRows(screen, ['1', '3', '2', '4']);

      screen.state.sortOrders = null;
      await expectRows(screen, ['4', '1', '2', '3']);
    },
  );

  it('列设置初始排序后按真实字段显示', async () => {
    const screen = await mountInitialTable({
      columns: [{ ...columns[0], sortOrder: 'ascending' }],
    });

    expect(screen.initialRows).toEqual(['2', '3', '1']);
    await expectRows(screen, ['2', '3', '1']);
  });

  it('筛选值不变时更换筛选函数和模式会更新显示', async () => {
    const screen = await mountControlledTable({
      columns: [{ ...columns[1], filter: () => true }],
      filterOptionValues: { category: ['fruit', 'veg'] },
    });

    await expectRows(screen, ['1', '2', '3']);
    screen.state.columns = [{ ...columns[1], filterMode: 'and' }];
    await expectRows(screen, []);
    screen.state.columns = [{ ...columns[1], filterMode: 'or' }];
    await expectRows(screen, ['1', '2', '3']);
    screen.state.columns = [
      { ...columns[1], filterMethod: (_value, row) => row.id === '2' },
    ];
    await expectRows(screen, ['2']);
    screen.state.columns = [columns[1]];
    await expectRows(screen, ['1', '2', '3']);
  });

  it('移除表格排序后恢复列的初始排序', async () => {
    const screen = await mountControlledTable({
      columns: [{ ...columns[0], sortOrder: 'descending' }],
      sortOrders: { quantity: 'ascending' },
    });

    await expectRows(screen, ['2', '3', '1']);
    screen.state.sortOrders = null;
    await expectRows(screen, ['1', '3', '2']);
  });

  it.each([null, {}])('单值筛选替换为 %j 后显示全部数据', async (empty) => {
    const screen = await mountControlledTable({
      filterOptionValue: { category: 'fruit', qty: 3 },
    });

    screen.state.filterOptionValue = { category: 'veg' };
    await expectRows(screen, ['2']);
    screen.state.filterOptionValue = empty;
    await expectRows(screen, ['1', '2', '3']);
  });

  it('同时设置两种筛选值时优先多值，移除后恢复最新单值', async () => {
    const screen = await mountControlledTable({
      filterOptionValue: { category: 'veg' },
      filterOptionValues: { category: ['fruit'] },
    });

    screen.state.filterOptionValue = { qty: 1 };
    await expectRows(screen, ['1', '3']);
    screen.state.filterOptionValues = {};
    await expectRows(screen, ['1', '2', '3']);
    screen.state.filterOptionValues = null;
    await expectRows(screen, ['2']);
    screen.state.filterOptionValue = null;
    await expectRows(screen, ['1', '2', '3']);
  });

  it.each([true, false])(
    '初始 remote=%s 时往返切换模式后显示最新结果',
    async (remote) => {
      const screen = await mountControlledTable({
        remote,
        sortOrders: { quantity: 'ascending' },
        filterOptionValues: { category: ['fruit'] },
      });

      screen.state.remote = true;
      await expectRows(screen, ['1', '2', '3']);
      screen.state.sortOrders = { quantity: 'descending' };
      await nextTick();
      screen.state.remote = false;
      await expectRows(screen, ['1', '3']);
      screen.state.remote = true;
      await expectRows(screen, ['1', '2', '3']);
    },
  );

  it.each([false, true])(
    '更换列后更新比较方式和字段绑定，多列排序=%s',
    async (multiple) => {
      const screen = await mountControlledTable({
        sortOrders: multiple
          ? { quantity: 'ascending', category: 'ascending' }
          : { quantity: 'ascending' },
      });

      screen.state.columns = [
        { ...columns[0], sorter: (a, b) => b - a },
        columns[1],
      ];
      await expectRows(screen, ['1', '3', '2']);
      screen.state.columns = [
        { ...columns[0], key: 'old-quantity' },
        { ...columns[1], key: 'quantity', sortable: true },
      ];
      await expectRows(screen, ['1', '3', '2']);
    },
  );

  it('没有受控排序时切换远程模式仍保留手动排序', async () => {
    const screen = await mountControlledTable({
      remote: true,
      filterOptionValue: { category: 'fruit' },
    });

    screen.state.remote = false;
    await expectRows(screen, ['1', '3']);
    await screen.tableRef.value.sort('qty', 'ascending');
    screen.state.remote = true;
    await expectRows(screen, ['1', '2', '3']);
    screen.state.remote = false;
    await expectRows(screen, ['3', '1']);
  });
});
