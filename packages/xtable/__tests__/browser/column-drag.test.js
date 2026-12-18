import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { nextTick } from 'vue';
import { mountTableWithApi } from './support/mount-table';

const DEFAULT_COLUMNS = [
  { prop: 'name', label: '名称', width: 180 },
  { prop: 'model', label: '型号', width: 140 },
  { prop: 'status', label: '状态', width: 120 },
];

const FIXED_COLUMNS = [
  { prop: 'name', label: '名称', width: 180, sortable: true },
  { prop: 'model', label: '型号', width: 200 },
  { prop: 'status', label: '状态', width: 120, fixed: 'right' },
];

function makeRows() {
  return [
    {
      id: 'r1',
      name: '型号一',
      model: 'X1',
      status: '启用',
      qty: 2,
      amount: 100,
    },
  ];
}

function mountColumnTable({ columns = DEFAULT_COLUMNS, width, ...props } = {}) {
  return mountTableWithApi({
    props: {
      fit: false,
      pager: false,
      rowKey: 'id',
      columnDrag: true,
      data: makeRows(),
      columns,
      ...props,
    },
    attrs: { style: { width: width ?? '500px' } },
  });
}

function wrapperOf(container) {
  return container.querySelector('.clarity-xtable--wrapper');
}

function headerRows(container) {
  return Array.from(
    container.querySelectorAll('.clarity-xtable--header-wrapper thead tr'),
  );
}

function headerRowKeys(container, rowIndex = 0) {
  return Array.from(
    headerRows(container)[rowIndex].querySelectorAll('th[data-v-col-key]'),
    (th) => th.getAttribute('data-v-col-key'),
  );
}

function headerTh(container, key) {
  return container.querySelector(
    `.clarity-xtable--header-wrapper th[data-v-col-key="${key}"]`,
  );
}

function headerContent(container, key) {
  return headerTh(container, key).querySelector(
    '.clarity-xtable--cell-content',
  );
}

function firstBodyColumnKeys(container) {
  const row = container.querySelector(
    '.clarity-xtable--body-inner tbody tr[data-v-row-key]',
  );

  return Array.from(row.querySelectorAll('td[data-v-col-key]'), (td) =>
    td.getAttribute('data-v-col-key'),
  );
}

function apiColumnProps(screen) {
  return screen.tableRef.value.getColumns().map((column) => column.prop);
}

function hasSortableInstance(element) {
  return Object.keys(element).some(
    (key) => key.startsWith('Sortable') && element[key],
  );
}

function allHeaderRowsBound(container) {
  const rows = headerRows(container);

  return rows.length > 0 && rows.every(hasSortableInstance);
}

async function waitColumnDragReady(container) {
  await expect.poll(() => allHeaderRowsBound(container)).toBe(true);
}

function styleNodeOf(container) {
  return wrapperOf(container).querySelector(
    'style[data-clarity-xtable-col-drag]',
  );
}

function columnRule(scope, keys, variable) {
  const selectors = keys
    .map(
      (key) => `[data-clarity-col-drag="${scope}"] [data-v-col-key="${key}"]`,
    )
    .join(',');

  return `${selectors}{background-color:var(${variable})}`;
}

async function readScope(container) {
  const wrapper = wrapperOf(container);

  await expect
    .poll(() => wrapper.getAttribute('data-clarity-col-drag'))
    .toMatch(/^c\d+$/);

  return wrapper.getAttribute('data-clarity-col-drag');
}

function centerOf(element) {
  const rect = element.getBoundingClientRect();

  return {
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height / 2,
    rect,
  };
}

async function movePointer(from, to, steps = 12) {
  for (let step = 1; step <= steps; step += 1) {
    await userEvent.pointer({
      coords: {
        x: from.x + ((to.x - from.x) * step) / steps,
        y: from.y + ((to.y - from.y) * step) / steps,
      },
    });
  }
}

async function startDrag(element) {
  const rect = element.getBoundingClientRect();
  const start = {
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height / 2,
  };

  await userEvent.pointer({
    target: element,
    coords: { x: rect.width / 2, y: rect.height / 2 },
    keys: '[MouseLeft>]',
  });

  return start;
}

async function dragColumnTo(sourceContent, targetContent, position = 'after') {
  const start = await startDrag(sourceContent);
  const rect = targetContent.getBoundingClientRect();
  const end = {
    x: position === 'before' ? rect.left + 12 : rect.right - 12,
    y: rect.top + rect.height / 2,
  };

  await movePointer(start, end);

  return end;
}

function expectNoDragClasses(container) {
  expect(
    container.querySelectorAll(
      '.clarity-xtable--col-ghost, .clarity-xtable--col-drag, .clarity-xtable--col-chosen',
    ),
  ).toHaveLength(0);
}

describe('列拖拽排序', () => {
  it('拖动列到目标右侧时更新列顺序并展示拖拽提示', async () => {
    const onColumnDragSort = vi.fn();
    const screen = await mountColumnTable({ onColumnDragSort });
    const { container } = screen;
    const wrapper = wrapperOf(container);

    await waitColumnDragReady(container);
    expect(headerRowKeys(container)).toEqual(['name', 'model', 'status']);
    expect(firstBodyColumnKeys(container)).toEqual(['name', 'model', 'status']);

    const end = await dragColumnTo(
      headerContent(container, 'name'),
      headerContent(container, 'model'),
      'after',
    );

    expect(document.elementFromPoint(end.x, end.y)?.closest('th')).toBe(
      headerTh(container, 'model'),
    );

    const scope = await readScope(container);
    const expectedStyle =
      columnRule(scope, ['name'], '--clarity-xtable-col-dragging-bg') +
      columnRule(scope, ['model'], '--clarity-xtable-col-drop-bg');

    await expect
      .poll(() => styleNodeOf(container)?.textContent)
      .toBe(expectedStyle);
    await expect
      .poll(() => getComputedStyle(headerTh(container, 'name')).backgroundColor)
      .toBe('rgb(247, 248, 250)');
    await expect
      .poll(
        () => getComputedStyle(headerTh(container, 'model')).backgroundColor,
      )
      .toBe('rgb(242, 243, 245)');

    const sourceTh = headerTh(container, 'name');

    await expect
      .poll(() => sourceTh.classList.contains('clarity-xtable--col-ghost'))
      .toBe(true);
    expect(sourceTh.classList.contains('clarity-xtable--col-chosen')).toBe(
      true,
    );

    await userEvent.pointer('[/MouseLeft]');

    await expect
      .poll(() => headerRowKeys(container))
      .toEqual(['model', 'name', 'status']);
    expect(firstBodyColumnKeys(container)).toEqual(['model', 'name', 'status']);
    expect(apiColumnProps(screen)).toEqual(['model', 'name', 'status']);
    await expect.poll(() => onColumnDragSort.mock.calls.length).toBe(1);
    expect(onColumnDragSort).toHaveBeenCalledWith('name', 'model');
    expect(wrapper.hasAttribute('data-clarity-col-drag')).toBe(false);
    expect(styleNodeOf(container)?.textContent).toBe('');
    expectNoDragClasses(container);
  });

  it('拖动列到目标左侧时插入目标列之前', async () => {
    const onColumnDragSort = vi.fn();
    const screen = await mountColumnTable({ onColumnDragSort });
    const { container } = screen;

    await waitColumnDragReady(container);
    const end = await dragColumnTo(
      headerContent(container, 'status'),
      headerContent(container, 'name'),
      'before',
    );

    expect(document.elementFromPoint(end.x, end.y)?.closest('th')).toBe(
      headerTh(container, 'name'),
    );

    const scope = await readScope(container);

    await expect
      .poll(() => styleNodeOf(container)?.textContent)
      .toContain(
        columnRule(scope, ['status'], '--clarity-xtable-col-dragging-bg'),
      );
    await userEvent.pointer('[/MouseLeft]');

    await expect
      .poll(() => headerRowKeys(container))
      .toEqual(['status', 'name', 'model']);
    expect(firstBodyColumnKeys(container)).toEqual(['status', 'name', 'model']);
    await expect.poll(() => onColumnDragSort.mock.calls.length).toBe(1);
    expect(onColumnDragSort).toHaveBeenCalledWith('status', 'name');
    expect(styleNodeOf(container)?.textContent).toBe('');
    expectNoDragClasses(container);
  });

  it('拖到固定列上时清除目标提示并取消重排', async () => {
    const onColumnDragSort = vi.fn();
    const screen = await mountColumnTable({
      columns: FIXED_COLUMNS,
      onColumnDragSort,
    });
    const { container } = screen;
    const wrapper = wrapperOf(container);

    await waitColumnDragReady(container);
    const fixedTh = headerTh(container, 'status');

    expect(
      fixedTh.classList.contains('clarity-xtable--header-cell-fixed'),
    ).toBe(true);

    const start = await startDrag(headerContent(container, 'name'));
    const modelContent = headerContent(container, 'model');
    const modelPoint = centerOf(modelContent);
    const modelEnd = { x: modelPoint.x, y: modelPoint.y };

    await movePointer(start, modelEnd);

    expect(
      document.elementFromPoint(modelEnd.x, modelEnd.y)?.closest('th'),
    ).toBe(headerTh(container, 'model'));

    const scope = await readScope(container);
    const draggingRule = columnRule(
      scope,
      ['name'],
      '--clarity-xtable-col-dragging-bg',
    );
    const dropRule = columnRule(
      scope,
      ['model'],
      '--clarity-xtable-col-drop-bg',
    );

    await expect
      .poll(() => styleNodeOf(container)?.textContent)
      .toBe(draggingRule + dropRule);

    const fixedPoint = centerOf(fixedTh);
    const fixedEnd = { x: fixedPoint.x, y: fixedPoint.y };

    await movePointer(modelEnd, fixedEnd, 6);

    expect(
      document.elementFromPoint(fixedEnd.x, fixedEnd.y)?.closest('th'),
    ).toBe(fixedTh);
    await expect
      .poll(() => styleNodeOf(container)?.textContent)
      .toBe(draggingRule);
    expect(wrapper.getAttribute('data-clarity-col-drag')).toBe(scope);

    await userEvent.pointer('[/MouseLeft]');

    expect(headerRowKeys(container)).toEqual(['name', 'model', 'status']);
    expect(onColumnDragSort).not.toHaveBeenCalled();
    expect(wrapper.hasAttribute('data-clarity-col-drag')).toBe(false);
    expect(styleNodeOf(container)?.textContent).toBe('');
    expectNoDragClasses(container);
  });

  it('按下固定列表头和排序按钮不会启动列拖拽', async () => {
    const onColumnDragSort = vi.fn();
    const screen = await mountColumnTable({
      columns: FIXED_COLUMNS,
      onColumnDragSort,
    });
    const { container } = screen;
    const wrapper = wrapperOf(container);

    await waitColumnDragReady(container);

    const fixedContent = headerContent(container, 'status');
    const fixedStart = await startDrag(fixedContent);
    const nameContent = headerContent(container, 'name');
    const namePoint = centerOf(nameContent);

    await movePointer(fixedStart, { x: namePoint.x, y: namePoint.y });
    await userEvent.pointer('[/MouseLeft]');

    expect(wrapper.hasAttribute('data-clarity-col-drag')).toBe(false);
    expect(styleNodeOf(container)).toBeNull();
    expect(headerRowKeys(container)).toEqual(['name', 'model', 'status']);
    expect(onColumnDragSort).not.toHaveBeenCalled();
    expectNoDragClasses(container);

    const sortButton = nameContent.querySelector('.clarity-xtable--sort-icon');

    expect(sortButton).not.toBeNull();

    const sortStart = await startDrag(sortButton);
    const modelPoint = centerOf(headerContent(container, 'model'));

    await movePointer(sortStart, { x: modelPoint.x, y: modelPoint.y });
    await userEvent.pointer('[/MouseLeft]');

    expect(wrapper.hasAttribute('data-clarity-col-drag')).toBe(false);
    expect(styleNodeOf(container)).toBeNull();
    expect(headerRowKeys(container)).toEqual(['name', 'model', 'status']);
    expect(onColumnDragSort).not.toHaveBeenCalled();
    expectNoDragClasses(container);
  });

  it('动态开启和关闭列拖拽时绑定并移除排序能力', async () => {
    const onColumnDragSort = vi.fn();
    const screen = await mountColumnTable({
      columnDrag: false,
      onColumnDragSort,
    });
    const { container } = screen;
    const wrapper = wrapperOf(container);

    expect(headerRows(container)).toHaveLength(1);
    expect(allHeaderRowsBound(container)).toBe(false);
    expect(wrapper.hasAttribute('data-clarity-col-drag')).toBe(false);
    expect(styleNodeOf(container)).toBeNull();

    screen.state.columnDrag = true;
    await nextTick();
    await waitColumnDragReady(container);

    const firstEnd = await dragColumnTo(
      headerContent(container, 'name'),
      headerContent(container, 'model'),
      'after',
    );

    expect(
      document.elementFromPoint(firstEnd.x, firstEnd.y)?.closest('th'),
    ).toBe(headerTh(container, 'model'));
    await userEvent.pointer('[/MouseLeft]');

    await expect
      .poll(() => headerRowKeys(container))
      .toEqual(['model', 'name', 'status']);
    await expect.poll(() => onColumnDragSort.mock.calls.length).toBe(1);
    expect(onColumnDragSort).toHaveBeenCalledWith('name', 'model');

    screen.state.columnDrag = false;
    await nextTick();
    await expect.poll(() => allHeaderRowsBound(container)).toBe(false);
    await expect.poll(() => styleNodeOf(container)).toBeNull();
    expect(wrapper.hasAttribute('data-clarity-col-drag')).toBe(false);

    const disabledStart = await startDrag(headerContent(container, 'name'));
    const statusPoint = centerOf(headerContent(container, 'status'));

    await movePointer(disabledStart, {
      x: statusPoint.x,
      y: statusPoint.y,
    });
    await userEvent.pointer('[/MouseLeft]');

    expect(headerRowKeys(container)).toEqual(['model', 'name', 'status']);
    expect(onColumnDragSort).toHaveBeenCalledTimes(1);
    expect(wrapper.hasAttribute('data-clarity-col-drag')).toBe(false);
    expectNoDragClasses(container);

    screen.state.columnDrag = true;
    await nextTick();
    await waitColumnDragReady(container);
    expect(styleNodeOf(container)).toBeNull();

    await dragColumnTo(
      headerContent(container, 'name'),
      headerContent(container, 'status'),
      'after',
    );
    await userEvent.pointer('[/MouseLeft]');

    await expect
      .poll(() => headerRowKeys(container))
      .toEqual(['model', 'status', 'name']);
    await expect.poll(() => onColumnDragSort.mock.calls.length).toBe(2);
    expect(onColumnDragSort).toHaveBeenLastCalledWith('name', 'status');
    expect(styleNodeOf(container)?.textContent).toBe('');
    expectNoDragClasses(container);
  });

  it('拖动多级表头分组时整组移动并高亮分组内全部列', async () => {
    const onColumnDragSort = vi.fn();
    const screen = await mountColumnTable({
      columns: [
        {
          key: 'product',
          label: '产品',
          children: [
            { prop: 'name', label: '名称', width: 110 },
            { prop: 'model', label: '型号', width: 110 },
          ],
        },
        {
          key: 'sales',
          label: '销售',
          children: [
            { prop: 'qty', label: '数量', width: 110 },
            { prop: 'amount', label: '金额', width: 110 },
          ],
        },
        { prop: 'status', label: '状态', width: 120 },
      ],
      width: '600px',
      onColumnDragSort,
    });
    const { container } = screen;

    await waitColumnDragReady(container);
    expect(headerRows(container)).toHaveLength(2);
    expect(headerRowKeys(container, 0)).toEqual(['product', 'sales', 'status']);
    expect(headerRowKeys(container, 1)).toEqual([
      'name',
      'model',
      'qty',
      'amount',
    ]);

    const end = await dragColumnTo(
      headerContent(container, 'product'),
      headerContent(container, 'sales'),
      'after',
    );

    expect(document.elementFromPoint(end.x, end.y)?.closest('th')).toBe(
      headerTh(container, 'sales'),
    );

    const scope = await readScope(container);
    const expectedStyle =
      columnRule(
        scope,
        ['product', 'name', 'model'],
        '--clarity-xtable-col-dragging-bg',
      ) +
      columnRule(
        scope,
        ['sales', 'qty', 'amount'],
        '--clarity-xtable-col-drop-bg',
      );

    await expect
      .poll(() => styleNodeOf(container)?.textContent)
      .toBe(expectedStyle);

    await userEvent.pointer('[/MouseLeft]');

    await expect
      .poll(() => headerRowKeys(container, 0))
      .toEqual(['sales', 'product', 'status']);
    expect(headerRowKeys(container, 1)).toEqual([
      'qty',
      'amount',
      'name',
      'model',
    ]);
    expect(firstBodyColumnKeys(container)).toEqual([
      'qty',
      'amount',
      'name',
      'model',
      'status',
    ]);
    expect(apiColumnProps(screen)).toEqual([
      'qty',
      'amount',
      'name',
      'model',
      'status',
    ]);
    await expect.poll(() => onColumnDragSort.mock.calls.length).toBe(1);
    expect(onColumnDragSort).toHaveBeenCalledWith('product', 'sales');
    expect(styleNodeOf(container)?.textContent).toBe('');
    expectNoDragClasses(container);
  });
});
