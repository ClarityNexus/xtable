import { afterEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { mountTableWithApi } from '@claritynexus/devkit/helpers/browser/mount-table';

const pointerTrackers = new Set();

afterEach(() => {
  for (const cleanup of pointerTrackers) cleanup();
});

// 挂载列宽调整用例共用的表格配置
function mountResizableTable(props = {}) {
  return mountTableWithApi({
    props: {
      fit: false,
      pager: false,
      data: [{ id: 'r1', name: '第一行内容' }],
      columns: [
        { prop: 'name', label: '名称', width: 150 },
        { prop: 'id', label: '编号', width: 180 },
      ],
      ...props,
    },
    attrs: { style: { width: '500px' } },
  });
}

// 获取指定列的表头、单元格及调整手柄
function columnElements(container, key) {
  const header = container.querySelector(`th[data-v-col-key="${key}"]`);

  return {
    header,
    cell: container.querySelector(`td[data-v-col-key="${key}"]`),
    handle: header.querySelector('.clarity-xtable--column-resize-handle'),
  };
}

// 将视口坐标转换为 body 内偏移，交由 Vitest 按 iframe 缩放映射
function bodyRelativePoint(point) {
  const bodyRect = document.body.getBoundingClientRect();

  return { x: point.x - bodyRect.left, y: point.y - bodyRect.top };
}

// 在手柄中心按下鼠标，确认调整已启动并返回视口坐标
async function startDrag(handle) {
  await userEvent.pointer({ target: handle, keys: '[MouseLeft>]' });
  await expect
    .poll(() =>
      document.documentElement.classList.contains(
        'clarity-xtable-resizing-col',
      ),
    )
    .toBe(true);
  const rect = handle.getBoundingClientRect();

  return bodyRelativePoint({
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height / 2,
  });
}

// 从拖动起点沿横向移动指定距离
async function moveDrag(coords, distance) {
  await userEvent.pointer({
    target: document.body,
    coords: { x: coords.x + distance, y: coords.y },
  });
}

// 从手柄按下开始记录实际横向位移，供缩放 iframe 下的尺寸断言使用
function trackMouseCoordinates(handle) {
  let startX;
  let endX;

  const onMouseDown = (event) => {
    startX = event.clientX;
    endX = startX;
  };
  const onMouseMove = (event) => {
    if (startX !== undefined) endX = event.clientX;
  };
  const onMouseUp = (event) => {
    if (startX !== undefined) endX = event.clientX;
  };
  const cleanup = () => {
    handle.removeEventListener('mousedown', onMouseDown, true);
    document.removeEventListener('mousemove', onMouseMove, true);
    document.removeEventListener('mouseup', onMouseUp, true);
    pointerTrackers.delete(cleanup);
  };

  handle.addEventListener('mousedown', onMouseDown, true);
  document.addEventListener('mousemove', onMouseMove, true);
  document.addEventListener('mouseup', onMouseUp, true);
  pointerTrackers.add(cleanup);

  return {
    delta: () => endX - startX,
    cleanup,
  };
}

describe('列宽调整', () => {
  it('拖动列边缘时同步表头和单元格宽度，重置后恢复', async () => {
    const onHeaderDragend = vi.fn();
    const screen = await mountResizableTable({ onHeaderDragend });
    const { header, cell, handle } = columnElements(screen.container, 'name');
    const guide = screen.container.querySelector(
      '.clarity-xtable--col-resize-guide',
    );

    await expect.poll(() => header.getBoundingClientRect().width).toBe(150);
    const initialWidth = header.offsetWidth;
    const pointer = trackMouseCoordinates(handle);
    const coords = await startDrag(handle);

    expect(
      document.documentElement.classList.contains(
        'clarity-xtable-resizing-col',
      ),
    ).toBe(true);
    expect(
      guide.classList.contains('clarity-xtable--col-resize-guide-active'),
    ).toBe(true);
    await moveDrag(coords, 50);
    const expectedWidth = initialWidth + pointer.delta();
    await expect
      .poll(() => header.getBoundingClientRect().width)
      .toBe(expectedWidth);
    await expect
      .poll(() =>
        Math.abs(
          cell.getBoundingClientRect().width -
            header.getBoundingClientRect().width,
        ),
      )
      .toBeLessThan(2);
    expect(onHeaderDragend).not.toHaveBeenCalled();

    await userEvent.pointer('[/MouseLeft]');
    pointer.cleanup();
    await expect.poll(() => onHeaderDragend.mock.calls.length).toBe(1);
    expect(onHeaderDragend).toHaveBeenCalledWith(
      expectedWidth,
      initialWidth,
      expect.objectContaining({ prop: 'name' }),
      expect.objectContaining({ type: 'mouseup' }),
    );
    expect(
      document.documentElement.classList.contains(
        'clarity-xtable-resizing-col',
      ),
    ).toBe(false);
    expect(
      guide.classList.contains('clarity-xtable--col-resize-guide-active'),
    ).toBe(false);

    screen.tableRef.value.resetColumnWidths();
    await expect
      .poll(() => Math.abs(header.getBoundingClientRect().width - initialWidth))
      .toBeLessThan(2);
    await expect
      .poll(() => Math.abs(cell.getBoundingClientRect().width - initialWidth))
      .toBeLessThan(2);
  });

  it.each([
    ['最小', -100, 100],
    ['最大', 100, 200],
  ])(
    '拖动列宽超过%s限制时，保持在限制范围内并报告原始宽度',
    async (_label, distance, expectedWidth) => {
      const onUnstableColumnResize = vi.fn();
      const onHeaderDragend = vi.fn();
      const screen = await mountResizableTable({
        columns: [
          {
            prop: 'name',
            label: '名称',
            width: 150,
            minWidth: 100,
            maxWidth: 200,
          },
          { prop: 'id', label: '编号', width: 180 },
        ],
        onUnstableColumnResize,
        onHeaderDragend,
      });
      const { header, cell, handle } = columnElements(screen.container, 'name');
      await expect.poll(() => header.offsetWidth).toBe(150);
      const initialWidth = header.offsetWidth;
      const pointer = trackMouseCoordinates(handle);

      const coords = await startDrag(handle);
      await moveDrag(coords, distance);
      await expect
        .poll(() => header.getBoundingClientRect().width)
        .toBe(expectedWidth);
      await userEvent.pointer('[/MouseLeft]');
      const actualDistance = pointer.delta();
      pointer.cleanup();

      await expect.poll(() => onUnstableColumnResize.mock.calls.length).toBe(1);
      const [raw, width, column, getConfiguredWidth] =
        onUnstableColumnResize.mock.calls[0];
      expect(raw).toBe(initialWidth + actualDistance);
      expect(width).toBe(expectedWidth);
      expect(column).toEqual(expect.objectContaining({ prop: 'name' }));
      expect(getConfiguredWidth('name')).toBe(150);
      expect(onHeaderDragend).toHaveBeenCalledWith(
        expectedWidth,
        150,
        expect.objectContaining({ prop: 'name' }),
        expect.objectContaining({ type: 'mouseup' }),
      );
      expect(onUnstableColumnResize.mock.invocationCallOrder[0]).toBeLessThan(
        onHeaderDragend.mock.invocationCallOrder[0],
      );
      await expect
        .poll(() => cell.getBoundingClientRect().width)
        .toBe(expectedWidth);
    },
  );

  it('列禁用调整时不显示拖拽手柄', async () => {
    const screen = await mountResizableTable({
      columns: [
        { prop: 'name', label: '名称', width: 150, resizable: false },
        { prop: 'id', label: '编号', width: 180 },
      ],
    });

    expect(columnElements(screen.container, 'name').handle).toBeNull();
    await expect
      .element(screen.getByRole('button', { name: '拖拽调整列宽，双击自适应' }))
      .toBeVisible();
  });

  it('双击手柄后按内容调整当前列宽', async () => {
    const screen = await mountResizableTable({
      data: [{ id: 'r1', name: 'W'.repeat(30) }],
      columns: [
        { prop: 'name', label: '名称', width: 150, maxWidth: 400 },
        { prop: 'id', label: '编号', width: 180 },
      ],
    });
    const { header, cell, handle } = columnElements(screen.container, 'name');
    const otherHeader = columnElements(screen.container, 'id').header;
    await expect.poll(() => header.offsetWidth).toBe(150);

    await userEvent.dblClick(handle);
    await expect
      .poll(() => header.getBoundingClientRect().width)
      .toBeGreaterThan(200);
    await expect
      .poll(() =>
        Math.abs(
          cell.getBoundingClientRect().width -
            header.getBoundingClientRect().width,
        ),
      )
      .toBeLessThan(2);
    expect(otherHeader.getBoundingClientRect().width).toBe(180);
    expect(
      document.documentElement.classList.contains(
        'clarity-xtable-resizing-col',
      ),
    ).toBe(false);
  });

  it('拖动过程中卸载表格会清除拖动状态且不提交列宽', async () => {
    const onHeaderDragend = vi.fn();
    const screen = await mountResizableTable({ onHeaderDragend });
    const { handle } = columnElements(screen.container, 'name');
    const coords = await startDrag(handle);
    await moveDrag(coords, 50);
    expect(
      document.documentElement.classList.contains(
        'clarity-xtable-resizing-col',
      ),
    ).toBe(true);

    await screen.unmount();
    expect(
      document.documentElement.classList.contains(
        'clarity-xtable-resizing-col',
      ),
    ).toBe(false);
    await userEvent.pointer('[/MouseLeft]');
    expect(onHeaderDragend).not.toHaveBeenCalled();
  });
});
