import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { h, nextTick } from 'vue';
import { mountTableWithApi } from '@claritynexus/devkit/helpers/browser/mount-table';

function makeRows(count = 4) {
  return Array.from({ length: count }, (_, index) => ({
    id: `r${index + 1}`,
    name: `第${index + 1}行`,
    model: `型号${index + 1}`,
  }));
}

function mountDraggableTable(props = {}) {
  return mountTableWithApi({
    props: {
      fit: false,
      pager: false,
      rowKey: 'id',
      rowDrag: true,
      data: makeRows(),
      columns: [
        { prop: 'name', label: '名称', width: 180 },
        { prop: 'model', label: '型号', width: 140 },
      ],
      ...props,
    },
    attrs: { style: { width: '500px' } },
  });
}

function tbody(container) {
  return container.querySelector('.clarity-xtable--body-inner tbody');
}

function rowByKey(container, key) {
  return container.querySelector(`tr[data-v-row-key="${key}"]`);
}

function bodyRowKeys(container) {
  return Array.from(
    tbody(container).querySelectorAll('tr[data-v-row-key]'),
    (row) => row.getAttribute('data-v-row-key'),
  );
}

function handleByKey(container, key) {
  return rowByKey(container, key).querySelector('.clarity-xtable--drag-handle');
}

function hasRowDragInstance(container) {
  const element = tbody(container);

  return Object.keys(element).some(
    (key) => key.startsWith('Sortable') && element[key],
  );
}

async function waitRowDragReady(container) {
  await expect.poll(() => hasRowDragInstance(container)).toBe(true);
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

async function startDrag(handle) {
  await userEvent.hover(handle);
  const rect = handle.getBoundingClientRect();
  const start = {
    x: Math.round(rect.left + rect.width / 2),
    y: Math.round(rect.top + rect.height / 2),
  };

  await userEvent.pointer({
    coords: start,
    keys: '[MouseLeft>]',
  });

  return start;
}

async function dragHandleTo(sourceHandle, targetHandle, offsetY = 0) {
  const start = await startDrag(sourceHandle);
  const targetRect = targetHandle.getBoundingClientRect();
  const end = {
    x: targetRect.left + targetRect.width / 2,
    y: targetRect.top + targetRect.height / 2 + offsetY,
  };

  await movePointer(start, end);

  return end;
}

describe('行拖拽排序', () => {
  it('向下拖动行后更新顺序并触发排序事件', async () => {
    const onRowDragSort = vi.fn();
    const screen = await mountDraggableTable({ onRowDragSort });
    const sourceRow = rowByKey(screen.container, 'r1');
    const sourceHandle = handleByKey(screen.container, 'r1');
    const targetHandle = handleByKey(screen.container, 'r3');

    await waitRowDragReady(screen.container);
    expect(
      screen.container.querySelectorAll('tbody .clarity-xtable--drag-handle'),
    ).toHaveLength(4);
    expect(bodyRowKeys(screen.container)).toEqual(['r1', 'r2', 'r3', 'r4']);

    const end = await dragHandleTo(sourceHandle, targetHandle, 4);

    expect(document.elementFromPoint(end.x, end.y)?.closest('tr')).toBe(
      rowByKey(screen.container, 'r3'),
    );
    await expect
      .poll(() => sourceRow.classList.contains('clarity-xtable--row-ghost'))
      .toBe(true);
    expect(sourceRow.classList.contains('clarity-xtable--row-chosen')).toBe(
      true,
    );
    await userEvent.pointer('[/MouseLeft]');

    await expect
      .poll(() => bodyRowKeys(screen.container))
      .toEqual(['r2', 'r3', 'r1', 'r4']);
    expect(
      screen.tableRef.value.getFilteredAndSortedData().map((row) => row.id),
    ).toEqual(['r2', 'r3', 'r1', 'r4']);
    await expect.poll(() => onRowDragSort.mock.calls.length).toBe(1);
    expect(onRowDragSort).toHaveBeenCalledWith('r1', 'r3', true);
    expect(
      screen.container.querySelectorAll(
        '.clarity-xtable--row-ghost, .clarity-xtable--row-drag, .clarity-xtable--row-chosen',
      ),
    ).toHaveLength(0);
  });

  it('向上拖动行后插入目标行之前', async () => {
    const onRowDragSort = vi.fn();
    const screen = await mountDraggableTable({ onRowDragSort });

    await waitRowDragReady(screen.container);
    await dragHandleTo(
      handleByKey(screen.container, 'r4'),
      handleByKey(screen.container, 'r2'),
      -4,
    );
    await userEvent.pointer('[/MouseLeft]');

    await expect
      .poll(() => bodyRowKeys(screen.container))
      .toEqual(['r1', 'r4', 'r2', 'r3']);
    await expect.poll(() => onRowDragSort.mock.calls.length).toBe(1);
    expect(onRowDragSort).toHaveBeenCalledWith('r4', 'r2', false);
  });

  it('按住拖拽手柄以外的位置不会启动排序', async () => {
    const onRowDragSort = vi.fn();
    const screen = await mountDraggableTable({ onRowDragSort });
    const sourceRow = rowByKey(screen.container, 'r1');
    const cell = sourceRow.querySelector('td[data-v-col-key="name"]');

    await waitRowDragReady(screen.container);
    const start = await startDrag(cell);
    const targetRect = handleByKey(
      screen.container,
      'r3',
    ).getBoundingClientRect();

    await movePointer(start, {
      x: targetRect.left + targetRect.width / 2,
      y: targetRect.top + targetRect.height / 2 + 4,
    });
    await userEvent.pointer('[/MouseLeft]');

    expect(sourceRow.classList.contains('clarity-xtable--row-ghost')).toBe(
      false,
    );
    expect(bodyRowKeys(screen.container)).toEqual(['r1', 'r2', 'r3', 'r4']);
    expect(onRowDragSort).not.toHaveBeenCalled();
  });

  it('自定义拖拽图标和手柄选择器时按自定义手柄排序', async () => {
    const onRowDragSort = vi.fn();
    const screen = await mountDraggableTable({
      onRowDragSort,
      renderDragIcon: () => h('span', { class: 'custom-drag-handle' }, '::'),
      sortableOptions: { handle: '.custom-drag-handle' },
    });

    await waitRowDragReady(screen.container);
    const sourceHandle = rowByKey(screen.container, 'r1').querySelector(
      '.custom-drag-handle',
    );
    const targetHandle = rowByKey(screen.container, 'r3').querySelector(
      '.custom-drag-handle',
    );

    await dragHandleTo(sourceHandle, targetHandle, 4);
    await userEvent.pointer('[/MouseLeft]');

    await expect
      .poll(() => bodyRowKeys(screen.container))
      .toEqual(['r2', 'r3', 'r1', 'r4']);
    await expect.poll(() => onRowDragSort.mock.calls.length).toBe(1);
    expect(onRowDragSort).toHaveBeenCalledWith('r1', 'r3', true);
  });

  it('开启行拖拽后可以排序，关闭后不能排序', async () => {
    const onRowDragSort = vi.fn();
    const screen = await mountDraggableTable({
      rowDrag: false,
      onRowDragSort,
    });

    expect(
      screen.container.querySelectorAll('.clarity-xtable--drag-handle'),
    ).toHaveLength(0);

    screen.state.rowDrag = true;
    await nextTick();
    await expect
      .poll(
        () =>
          screen.container.querySelectorAll('.clarity-xtable--drag-handle')
            .length,
      )
      .toBe(4);
    await waitRowDragReady(screen.container);
    await dragHandleTo(
      handleByKey(screen.container, 'r1'),
      handleByKey(screen.container, 'r3'),
      4,
    );
    await userEvent.pointer('[/MouseLeft]');
    await expect
      .poll(() => bodyRowKeys(screen.container))
      .toEqual(['r2', 'r3', 'r1', 'r4']);

    screen.state.rowDrag = false;
    await nextTick();
    await expect.poll(() => hasRowDragInstance(screen.container)).toBe(false);
    await expect
      .poll(
        () =>
          screen.container.querySelectorAll('.clarity-xtable--drag-handle')
            .length,
      )
      .toBe(0);

    const firstRow = tbody(screen.container).querySelector('tr');
    const start = await startDrag(firstRow);
    const thirdRow = tbody(screen.container).querySelectorAll('tr')[2];
    const target = centerOf(thirdRow);

    await movePointer(start, { x: target.x, y: target.y + 4 });
    await userEvent.pointer('[/MouseLeft]');
    expect(bodyRowKeys(screen.container)).toEqual(['r2', 'r3', 'r1', 'r4']);
    expect(onRowDragSort).toHaveBeenCalledTimes(1);
  });

  it('拖动分组头时整组移动并触发分组拖拽事件', async () => {
    const onRowDragSort = vi.fn();
    const screen = await mountDraggableTable({
      onRowDragSort,
      data: [
        { id: 'r1', name: '甲一', dept: '一组' },
        { id: 'r2', name: '甲二', dept: '一组' },
        { id: 'r3', name: '乙一', dept: '二组' },
        { id: 'r4', name: '乙二', dept: '二组' },
      ],
      columns: [
        { prop: 'name', label: '名称', width: 180 },
        { prop: 'dept', label: '分组', width: 140 },
      ],
      groupBy: 'dept',
    });

    await waitRowDragReady(screen.container);
    const groups = Array.from(
      screen.container.querySelectorAll('tr[data-v-group="true"]'),
    );
    const firstGroupKey = groups[0].getAttribute('data-v-row-key');
    const secondGroupKey = groups[1].getAttribute('data-v-row-key');

    await dragHandleTo(
      groups[0].querySelector('.clarity-xtable--drag-handle'),
      groups[1].querySelector('.clarity-xtable--drag-handle'),
      4,
    );
    await userEvent.pointer('[/MouseLeft]');

    await expect
      .poll(() =>
        screen.tableRef.value.getFilteredAndSortedData().map((row) => row.id),
      )
      .toEqual(['r3', 'r4', 'r1', 'r2']);
    await expect
      .poll(() =>
        Array.from(
          screen.container.querySelectorAll('tr[data-v-group="true"]'),
          (row) => row.getAttribute('data-v-row-key'),
        ),
      )
      .toEqual([secondGroupKey, firstGroupKey]);
    await expect.poll(() => onRowDragSort.mock.calls.length).toBe(1);
    expect(onRowDragSort).toHaveBeenCalledWith(
      firstGroupKey,
      secondGroupKey,
      true,
    );
  });
});
