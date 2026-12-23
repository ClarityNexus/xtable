import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { h, nextTick, reactive, ref, shallowRef } from 'vue';
import { render } from 'vitest-browser-vue';
import { UI_ADAPTER_KEY } from '@claritynexus/shared';
import { XTable } from '@claritynexus/xtable';
import { createAdapter as createAntdvNextAdapter } from '@claritynexus/ui-antdv-next';
import { mountTable } from '@claritynexus/devkit/helpers/browser/mount-table';

describe('表格分页', () => {
  it('点击分页按钮时切换可见行', async () => {
    const screen = await mountTable({
      props: {
        pager: true,
        pageSize: 2,
        pageSizes: [2],
        data: [
          { id: 'r1', name: 'Row 1' },
          { id: 'r2', name: 'Row 2' },
          { id: 'r3', name: 'Row 3' },
        ],
        columns: [{ prop: 'name', label: 'Name' }],
      },
    });

    const table = screen.getByRole('treegrid');
    const previous = screen.getByRole('button', { name: '上一页' });
    const next = screen.getByRole('button', { name: '下一页' });
    const firstRow = table.getByRole('gridcell', { name: 'Row 1' });
    const secondRow = table.getByRole('gridcell', { name: 'Row 2' });
    const thirdRow = table.getByRole('gridcell', { name: 'Row 3' });

    await expect.element(firstRow).toBeVisible();
    await expect.element(secondRow).toBeVisible();
    await expect.element(thirdRow).not.toBeInTheDocument();
    await expect.element(previous).toBeDisabled();

    await next.click();
    await expect.element(thirdRow).toBeVisible();
    await expect.element(firstRow).not.toBeInTheDocument();
    await expect.element(secondRow).not.toBeInTheDocument();
    await expect.element(next).toBeDisabled();

    await previous.click();
    await expect.element(firstRow).toBeVisible();
    await expect.element(secondRow).toBeVisible();
    await expect.element(thirdRow).not.toBeInTheDocument();
    await expect.element(previous).toBeDisabled();
  });

  it('点击首页、末页和前后翻页后更新数据并触发页码事件', async () => {
    const screen = await mountTable({
      props: {
        pager: true,
        pageSize: 2,
        pageSizes: [2],
        data: Array.from({ length: 5 }, (_, index) => ({
          id: `r${index + 1}`,
          name: `Row ${index + 1}`,
        })),
        columns: [{ prop: 'name', label: 'Name' }],
      },
    });

    const first = screen.getByRole('button', { name: '第一页' });
    const previous = screen.getByRole('button', { name: '上一页' });
    const next = screen.getByRole('button', { name: '下一页' });
    const last = screen.getByRole('button', { name: '最后一页' });
    const table = screen.getByRole('treegrid');

    await expect.element(first).toBeDisabled();
    await expect.element(previous).toBeDisabled();
    await last.click();
    await expect
      .element(table.getByRole('gridcell', { name: 'Row 5' }))
      .toBeVisible();
    await expect
      .element(table.getByRole('gridcell', { name: 'Row 1' }))
      .not.toBeInTheDocument();
    await expect.element(next).toBeDisabled();
    await expect.element(last).toBeDisabled();

    await previous.click();
    await expect
      .element(table.getByRole('gridcell', { name: 'Row 3' }))
      .toBeVisible();
    await expect
      .element(table.getByRole('gridcell', { name: 'Row 4' }))
      .toBeVisible();
    await next.click();
    await expect
      .element(table.getByRole('gridcell', { name: 'Row 5' }))
      .toBeVisible();
    await first.click();
    await expect
      .element(table.getByRole('gridcell', { name: 'Row 1' }))
      .toBeVisible();
    await expect.element(first).toBeDisabled();
    expect(screen.emitted('page-change')).toEqual([[3], [2], [3], [1]]);
    expect(screen.emitted('update:page')).toEqual([[3], [2], [3], [1]]);
  });

  it('关闭分页时隐藏分页器并展示全部数据', async () => {
    const screen = await mountTable({
      props: {
        pager: false,
        pageSize: 1,
        data: [
          { id: 'r1', name: 'Row 1' },
          { id: 'r2', name: 'Row 2' },
          { id: 'r3', name: 'Row 3' },
        ],
        columns: [{ prop: 'name', label: 'Name' }],
      },
    });

    await expect
      .element(screen.getByRole('button', { name: '下一页' }))
      .not.toBeInTheDocument();
    for (const name of ['Row 1', 'Row 2', 'Row 3']) {
      await expect
        .element(screen.getByRole('gridcell', { name }))
        .toBeVisible();
    }
  });

  it('只有一页数据时按单页分页开关显示或隐藏分页器', async () => {
    const screen = await mountTable({
      props: {
        pager: true,
        pageSize: 2,
        pageSizes: [2],
        data: [{ id: 'r1', name: 'Row 1' }],
        columns: [{ prop: 'name', label: 'Name' }],
      },
    });
    const first = screen.getByRole('button', { name: '第一页' });
    const last = screen.getByRole('button', { name: '最后一页' });

    await expect.element(first).not.toBeInTheDocument();
    await screen.rerender({ paginateSinglePage: true });
    await expect.element(first).toBeDisabled();
    await expect.element(last).toBeDisabled();
    await screen.rerender({ paginateSinglePage: false });
    await expect.element(first).not.toBeInTheDocument();
  });

  it('加载时禁用分页按钮和每页条数选择器', async () => {
    const screen = await mountTable({
      props: {
        pager: true,
        loading: true,
        pageNo: 2,
        pageSize: 1,
        pageSizes: [1, 2],
        data: [
          { id: 'r1', name: 'Row 1' },
          { id: 'r2', name: 'Row 2' },
          { id: 'r3', name: 'Row 3' },
        ],
        columns: [{ prop: 'name', label: 'Name' }],
      },
    });

    for (const name of ['第一页', '上一页', '下一页', '最后一页']) {
      await expect.element(screen.getByRole('button', { name })).toBeDisabled();
    }
    await expect.element(screen.getByRole('combobox')).toBeDisabled();
    expect(screen.emitted('page-change')).toBeUndefined();
    expect(screen.emitted('size-change')).toBeUndefined();
  });

  it('没有列时不显示分页器', async () => {
    const screen = await mountTable({
      props: {
        pager: true,
        pageSize: 1,
        data: [{ id: 'r1' }, { id: 'r2' }],
        columns: [],
      },
    });

    expect(screen.container.querySelector('.clarity-pager')).toBeNull();
  });

  it('空数据时总条数为零并禁用翻页', async () => {
    const screen = await mountTable({
      props: {
        pager: true,
        paginateSinglePage: true,
        pageSize: 2,
        pageSizes: [2],
        data: [],
        columns: [{ prop: 'name', label: 'Name' }],
      },
    });

    await expect
      .element(screen.getByText('共 0 条', { exact: false }))
      .toBeVisible();
    await expect
      .element(screen.getByRole('button', { name: '第一页' }))
      .toBeDisabled();
    await expect
      .element(screen.getByRole('button', { name: '上一页' }))
      .toBeDisabled();
    await expect
      .element(screen.getByRole('button', { name: '下一页' }))
      .toBeDisabled();
    await expect
      .element(screen.getByRole('button', { name: '最后一页' }))
      .toBeDisabled();
  });

  it('没有数据时分页文字显示共 0 条和对应范围', async () => {
    const screen = await mountTable({
      props: {
        pager: true,
        paginateSinglePage: true,
        pageSize: 20,
        pageSizes: [20],
        data: [],
        columns: [{ prop: 'name', label: 'Name' }],
      },
    });

    await expect
      .element(screen.getByText('共 0 条，显示 1 到 20 条', { exact: true }))
      .toBeVisible();
  });

  it('展示当前页的分页范围文本', async () => {
    const screen = await mountTable({
      props: {
        pager: true,
        pageSize: 2,
        pageSizes: [2],
        data: Array.from({ length: 5 }, (_, index) => ({
          id: `r${index + 1}`,
          name: `Row ${index + 1}`,
        })),
        columns: [{ prop: 'name', label: 'Name' }],
      },
    });
    await expect
      .element(screen.getByText('共 5 条，显示 1 到 2 条', { exact: true }))
      .toBeVisible();
    await screen.getByRole('button', { name: '下一页' }).click();
    await expect
      .element(screen.getByText('共 5 条，显示 3 到 4 条', { exact: true }))
      .toBeVisible();
    await screen.getByRole('button', { name: '最后一页' }).click();
    await expect
      .element(screen.getByText('共 5 条，显示 5 到 5 条', { exact: true }))
      .toBeVisible();
  });

  it('外部修改页码或每页条数时更新当前显示的数据', async () => {
    const screen = await mountTable({
      props: {
        pager: true,
        pageNo: 1,
        pageSize: 2,
        pageSizes: [2, 3],
        data: Array.from({ length: 6 }, (_, index) => ({
          id: `r${index + 1}`,
          name: `Row ${index + 1}`,
        })),
        columns: [{ prop: 'name', label: 'Name' }],
      },
    });
    const table = screen.getByRole('treegrid');

    await screen.rerender({ pageNo: 2 });
    await expect
      .element(table.getByRole('gridcell', { name: 'Row 3' }))
      .toBeVisible();
    await expect
      .element(table.getByRole('gridcell', { name: 'Row 1' }))
      .not.toBeInTheDocument();
    await screen.rerender({ pageSize: 3 });
    await expect
      .element(table.getByRole('gridcell', { name: 'Row 4' }))
      .toBeVisible();
    await expect
      .element(table.getByRole('gridcell', { name: 'Row 6' }))
      .toBeVisible();
    await expect
      .element(table.getByRole('gridcell', { name: 'Row 3' }))
      .not.toBeInTheDocument();
    expect(screen.emitted('page-change')).toBeUndefined();
    expect(screen.emitted('size-change')).toBeUndefined();
  });

  it('切换每页条数时重置页码并触发条数事件', async () => {
    const screen = await mountTable({
      props: {
        pager: true,
        pageSize: 2,
        pageSizes: [2, 3],
        data: Array.from({ length: 6 }, (_, index) => ({
          id: `r${index + 1}`,
          name: `Row ${index + 1}`,
        })),
        columns: [{ prop: 'name', label: 'Name' }],
      },
    });
    const table = screen.getByRole('treegrid');

    await screen.getByRole('button', { name: '下一页' }).click();
    await expect
      .element(table.getByRole('gridcell', { name: 'Row 3' }))
      .toBeVisible();
    await screen.getByRole('combobox').click();
    await userEvent.keyboard('{ArrowDown}{Enter}');
    await expect
      .element(table.getByRole('gridcell', { name: 'Row 1' }))
      .toBeVisible();
    await expect
      .element(table.getByRole('gridcell', { name: 'Row 3' }))
      .toBeVisible();
    await expect
      .element(table.getByRole('gridcell', { name: 'Row 4' }))
      .not.toBeInTheDocument();
    expect(screen.emitted('page-change')).toEqual([[2], [1]]);
    expect(screen.emitted('update:page')).toEqual([[2], [1]]);
    expect(screen.emitted('size-change')).toEqual([[3]]);
    expect(screen.emitted('update:pageSize')).toEqual([[3]]);
  });
});

function makeRows(count, start = 1, prefix = '产品') {
  return Array.from({ length: count }, (_, index) => ({
    id: `${prefix}-${start + index}`,
    name: `${prefix}${start + index}`,
  }));
}

async function mountPagination(props) {
  const tableRef = shallowRef(null);
  const state = reactive({
    pager: true,
    pageSize: 10,
    pageSizes: [10],
    columns: [{ prop: 'name', label: '名称' }],
    ...props,
  });
  const pageChange = vi.fn();
  const updatePage = vi.fn();
  const sizeChange = vi.fn();
  const updatePageSize = vi.fn();
  const ui = createAntdvNextAdapter();
  const screen = await render(
    {
      setup() {
        return () =>
          h(XTable, {
            ...state,
            ref: tableRef,
            onPageChange: pageChange,
            'onUpdate:page': updatePage,
            onSizeChange: sizeChange,
            'onUpdate:pageSize': updatePageSize,
          });
      },
    },
    {
      global: {
        provide: { [UI_ADAPTER_KEY]: ui },
        directives: { loading: ui.LoadingDirective },
      },
    },
  );

  return {
    ...screen,
    tableRef,
    state,
    pageChange,
    updatePage,
    sizeChange,
    updatePageSize,
  };
}

function visibleNames(container) {
  return Array.from(
    container.querySelectorAll('tr[data-v-row-key] td[data-v-col-key="name"]'),
    (cell) => cell.textContent.trim(),
  );
}

describe('分页与数据源公开 API', () => {
  it('跳页、重置页码、替换、追加及清空数据均更新可见行', async () => {
    const { container, tableRef, state, pageChange } = await mountPagination({
      data: makeRows(25),
    });

    await expect
      .poll(() => visibleNames(container))
      .toEqual(makeRows(10).map((row) => row.name));
    tableRef.value.page(2);
    await expect
      .poll(() => visibleNames(container))
      .toEqual(makeRows(10, 11).map((row) => row.name));
    expect(pageChange).not.toHaveBeenCalled();
    tableRef.value.resetPageNo();
    await expect
      .poll(() => visibleNames(container))
      .toEqual(makeRows(10).map((row) => row.name));

    const replacement = makeRows(10, 1, '替换产品');
    tableRef.value.setDataSource({ data: replacement, total: 10 });
    await expect
      .poll(() => visibleNames(container))
      .toEqual(replacement.map((row) => row.name));
    tableRef.value.insertRow(-1, { id: 'added', name: '追加产品' });
    await expect.poll(() => tableRef.value.dataSource.data.length).toBe(11);
    await expect.poll(() => visibleNames(container)).toHaveLength(10);
    state.pager = false;
    await expect
      .poll(() => visibleNames(container))
      .toEqual([...replacement.map((row) => row.name), '追加产品']);
    tableRef.value.resetDataSource();
    await expect.poll(() => visibleNames(container)).toEqual([]);
    expect(tableRef.value.dataSource.total).toBe(0);
    tableRef.value.setDataSource({ data: replacement, total: 10 });
    await expect
      .poll(() => visibleNames(container))
      .toEqual(replacement.map((row) => row.name));
  });

  it('自定义分页字段后仍能跳页、重置和更新分页属性', async () => {
    const { container, tableRef, state, getByRole } = await mountPagination({
      data: makeRows(12),
      fields: { pageNo: 'currentPage', pageSize: 'perPage' },
      pageNo: 2,
      pageSize: 3,
      pageSizes: [3, 4],
    });

    await expect
      .poll(() => visibleNames(container))
      .toEqual(makeRows(3, 4).map((row) => row.name));
    await getByRole('button', { name: '下一页' }).click();
    await expect
      .poll(() => visibleNames(container))
      .toEqual(makeRows(3, 7).map((row) => row.name));
    tableRef.value.resetPageNo();
    await expect
      .poll(() => visibleNames(container))
      .toEqual(makeRows(3, 4).map((row) => row.name));
    state.pageSize = 4;
    state.pageNo = 3;
    await expect
      .poll(() => visibleNames(container))
      .toEqual(makeRows(4, 9).map((row) => row.name));
    state.fields = { pageNo: 'number', pageSize: 'limit' };
    await expect
      .poll(() => visibleNames(container))
      .toEqual(makeRows(4, 9).map((row) => row.name));
    tableRef.value.page(1);
    await expect
      .poll(() => visibleNames(container))
      .toEqual(makeRows(4).map((row) => row.name));
  });

  it.each([
    ['first', ['产品1', '产品2']],
    ['current', ['产品3', '产品4']],
  ])(
    '外部修改筛选条件后，%s 策略显示对应页的数据',
    async (strategy, expected) => {
      const data = makeRows(8).map((row, index) => ({
        ...row,
        category: index < 6 ? '保留' : '排除',
      }));
      const { container, tableRef, state } = await mountPagination({
        data,
        pageSize: 2,
        pageSizes: [2],
        paginationBehaviorOnFilter: strategy,
        filterOptionValues: {},
      });

      await expect
        .poll(() => visibleNames(container))
        .toEqual(['产品1', '产品2']);
      tableRef.value.page(2);
      await expect
        .poll(() => visibleNames(container))
        .toEqual(['产品3', '产品4']);
      state.filterOptionValues = { category: ['保留'] };
      await expect
        .poll(() =>
          tableRef.value.getFilteredAndSortedData().map((row) => row.name),
        )
        .toEqual(['产品1', '产品2', '产品3', '产品4', '产品5', '产品6']);
      await nextTick();
      await expect.poll(() => visibleNames(container)).toEqual(expected);

      state.filterOptionValues = {};
      await expect
        .poll(() =>
          tableRef.value.getFilteredAndSortedData().map((row) => row.name),
        )
        .toEqual(data.map((row) => row.name));
      await nextTick();
      await expect.poll(() => visibleNames(container)).toEqual(expected);
    },
  );

  it.each([
    ['first', ['产品8', '产品7']],
    ['current', ['产品6', '产品5']],
  ])(
    '外部修改排序条件后，%s 策略显示对应页的数据',
    async (strategy, expected) => {
      const data = makeRows(8).map((row, index) => ({
        ...row,
        rank: index + 1,
      }));
      const { container, tableRef, state } = await mountPagination({
        data,
        columns: [
          { prop: 'name', label: '名称' },
          { prop: 'rank', label: '序号', sortable: true },
        ],
        pageSize: 2,
        pageSizes: [2],
        paginationBehaviorOnFilter: strategy,
        sortOrders: { rank: 'ascending' },
      });

      await expect
        .poll(() => visibleNames(container))
        .toEqual(['产品1', '产品2']);
      tableRef.value.page(2);
      await expect
        .poll(() => visibleNames(container))
        .toEqual(['产品3', '产品4']);
      state.sortOrders = { rank: 'descending' };
      await expect
        .poll(() =>
          tableRef.value.getFilteredAndSortedData().map((row) => row.name),
        )
        .toEqual(data.map((row) => row.name).reverse());
      await nextTick();
      await expect.poll(() => visibleNames(container)).toEqual(expected);
    },
  );

  it.fails('当前页筛选后超过末页时回退到最后可用页', async () => {
    const data = makeRows(8).map((row, index) => ({
      ...row,
      category: index < 3 ? '保留' : '排除',
    }));
    const { container, tableRef, state } = await mountPagination({
      data,
      pageSize: 2,
      pageSizes: [2],
      paginationBehaviorOnFilter: 'current',
      filterOptionValues: {},
    });

    // 当前在第 4 页时筛选到只剩 3 条数据
    // 现在页码仍超出筛选结果的总页数，最后一页的产品没有显示
    // 预期页码回到第 2 页并显示产品3，依据分页结果最多只有 2 页
    tableRef.value.page(4);
    await expect
      .poll(() => visibleNames(container))
      .toEqual(['产品7', '产品8']);
    state.filterOptionValues = { category: ['保留'] };
    await expect
      .poll(() =>
        tableRef.value.getFilteredAndSortedData().map((row) => row.name),
      )
      .toEqual(['产品1', '产品2', '产品3']);
    await nextTick();
    expect(visibleNames(container)).toEqual(['产品3']);
  });

  it('远程翻页时通知父组件，不再对服务端数据分页', async () => {
    const {
      container,
      state,
      tableRef,
      getByRole,
      getByText,
      pageChange,
      updatePage,
    } = await mountPagination({
      remote: true,
      data: makeRows(2, 3),
      pageNo: 2,
      pageSize: 2,
      pageSizes: [2],
      total: 7,
      fields: { pageNo: 'currentPage', pageSize: 'perPage' },
    });

    await expect
      .poll(() => visibleNames(container))
      .toEqual(['产品3', '产品4']);
    await expect.element(getByText('共 7 条，显示 3 到 4 条')).toBeVisible();
    await getByRole('button', { name: '下一页' }).click();
    expect(pageChange).toHaveBeenCalledExactlyOnceWith(3);
    expect(updatePage).toHaveBeenCalledExactlyOnceWith(3);
    expect(visibleNames(container)).toEqual(['产品3', '产品4']);
    state.data = makeRows(2, 5);
    await expect
      .poll(() => visibleNames(container))
      .toEqual(['产品5', '产品6']);
    await getByRole('button', { name: '最后一页' }).click();
    expect(pageChange).toHaveBeenLastCalledWith(4);
    expect(updatePage).toHaveBeenLastCalledWith(4);
    state.data = makeRows(1, 7);
    await expect.poll(() => visibleNames(container)).toEqual(['产品7']);
    tableRef.value.page(2);
    await expect.poll(() => visibleNames(container)).toEqual(['产品7']);
    expect(pageChange).toHaveBeenCalledTimes(2);
    expect(updatePage).toHaveBeenCalledTimes(2);
  });

  it('远程切换每页条数时触发事件并保留当前服务端数据', async () => {
    const {
      container,
      getByRole,
      pageChange,
      updatePage,
      sizeChange,
      updatePageSize,
    } = await mountPagination({
      remote: true,
      data: makeRows(2, 3),
      pageNo: 2,
      pageSize: 2,
      pageSizes: [2, 3],
      total: 7,
    });

    await expect
      .poll(() => visibleNames(container))
      .toEqual(['产品3', '产品4']);
    const select = getByRole('combobox');
    await select.click();
    await userEvent.keyboard('{ArrowDown}{Enter}');
    await expect.poll(() => sizeChange.mock.calls).toEqual([[3]]);
    expect(updatePageSize).toHaveBeenCalledExactlyOnceWith(3);
    expect(pageChange).toHaveBeenCalledExactlyOnceWith(1);
    expect(updatePage).toHaveBeenCalledExactlyOnceWith(1);
    expect(visibleNames(container)).toEqual(['产品3', '产品4']);
  });

  it('父组件未更新页码时，切换条数后从首页继续翻页', async () => {
    const { getByRole, pageChange, updatePage } = await mountPagination({
      remote: true,
      data: makeRows(2, 3),
      pageNo: 2,
      pageSize: 2,
      pageSizes: [2, 3],
      total: 10,
    });

    // 父组件保持 pageNo 为 2 时切换每页条数，再点击下一页
    // 当前页重置为第 1 页，因此下一页事件应请求第 2 页
    await getByRole('combobox').click();
    await userEvent.keyboard('{ArrowDown}{Enter}');
    expect(pageChange).toHaveBeenLastCalledWith(1);
    expect(updatePage).toHaveBeenLastCalledWith(1);
    await getByRole('button', { name: '下一页' }).click();
    expect(pageChange).toHaveBeenLastCalledWith(2);
    expect(updatePage).toHaveBeenLastCalledWith(2);
  });
});

describe('自定义分页插槽', () => {
  it('通过插槽按钮翻页并遵守首末页边界', async () => {
    const rows = makeRows(50);
    const tableRef = shallowRef(null);
    const slotPage = ref(1);
    const ui = createAntdvNextAdapter();

    function changeSlotPage(page) {
      slotPage.value = page;
      tableRef.value?.page(page);
    }

    const Demo = {
      setup() {
        return () =>
          h(
            XTable,
            {
              ref: tableRef,
              pager: true,
              pageSize: 10,
              pageSizes: [10],
              data: rows,
              columns: [{ prop: 'name', label: '产品名称' }],
            },
            {
              pagination: () =>
                h('div', { class: 'test-custom-pager' }, [
                  h(
                    'button',
                    {
                      type: 'button',
                      disabled: slotPage.value <= 1,
                      onClick: () => changeSlotPage(slotPage.value - 1),
                    },
                    '上一页',
                  ),
                  h(
                    'span',
                    { class: 'test-custom-pager-info' },
                    `自定义分页器，第 ${slotPage.value} 页`,
                  ),
                  h(
                    'button',
                    {
                      type: 'button',
                      disabled: slotPage.value * 10 >= rows.length,
                      onClick: () => changeSlotPage(slotPage.value + 1),
                    },
                    '下一页',
                  ),
                ]),
            },
          );
      },
    };

    const screen = await render(Demo, {
      global: {
        provide: { [UI_ADAPTER_KEY]: ui },
        directives: { loading: ui.LoadingDirective },
      },
    });

    const previous = screen.getByRole('button', {
      name: '上一页',
      exact: true,
    });
    const next = screen.getByRole('button', { name: '下一页', exact: true });
    const names = () => visibleNames(screen.container);

    expect(screen.container.querySelector('.clarity-pager')).toBeNull();
    await expect.poll(() => names().length).toBe(10);
    await expect.poll(() => names()[0]).toContain('产品1');
    await expect
      .element(screen.getByText('自定义分页器，第 1 页'))
      .toBeVisible();
    await expect.element(previous).toBeDisabled();
    await expect.element(next).toBeEnabled();

    await next.click();
    await expect.poll(() => names()[0]).toContain('产品11');
    await expect
      .element(screen.getByText('自定义分页器，第 2 页'))
      .toBeVisible();
    await expect.element(previous).toBeEnabled();

    await previous.click();
    await expect.poll(() => names()[0]).toContain('产品1');
    await expect
      .element(screen.getByText('自定义分页器，第 1 页'))
      .toBeVisible();
    await expect.element(previous).toBeDisabled();

    for (let index = 0; index < 4; index += 1) {
      await next.click();
      await expect
        .element(screen.getByText(`自定义分页器，第 ${index + 2} 页`))
        .toBeVisible();
    }
    await expect.poll(() => names().length).toBe(10);
    await expect.poll(() => names()[0]).toContain('产品41');
    await expect.element(next).toBeDisabled();
    await expect.element(previous).toBeEnabled();
  });
});
