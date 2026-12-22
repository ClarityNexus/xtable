import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { h, nextTick } from 'vue';
import { mountTableWithApi } from '@claritynexus/devkit/helpers/browser/mount-table';

const ROW_EDGE = 'clarity-xtable--row-edge';
const ROW_GUIDE = 'clarity-xtable--row-resize-guide';
const ROW_GUIDE_HOVER = 'clarity-xtable--row-resize-guide-hover';
const ROW_GUIDE_ACTIVE = 'clarity-xtable--row-resize-guide-active';
const ROW_RESIZING = 'clarity-xtable-resizing-row';
const pointerTrackers = new Set();

afterEach(() => {
  for (const cleanup of pointerTrackers) cleanup();
});

// 生成带稳定行标识的测试数据
function makeRows(count = 3) {
  return Array.from({ length: count }, (_, index) => ({
    id: `r${index + 1}`,
    name: `第${index + 1}行内容`,
  }));
}

// 挂载开启行高调整的表格，并允许用例覆盖默认配置
function mountResizableTable(props = {}) {
  return mountTableWithApi({
    props: {
      fit: false,
      pager: false,
      rowKey: 'id',
      rowResize: true,
      data: makeRows(),
      columns: [
        { prop: 'name', label: '名称', width: 180 },
        { prop: 'id', label: '编号', width: 140 },
      ],
      ...props,
    },
    attrs: { style: { width: '500px' } },
  });
}

// 按行标识查找当前渲染节点
function rowByKey(container, key = 'r1') {
  return container.querySelector(`tr[data-v-row-key="${key}"]`);
}

// 查找行内指定列的单元格
function cellByKey(row, key = 'name') {
  return row.querySelector(`td[data-v-col-key="${key}"]`);
}

// 获取行高调整辅助线
function rowGuide(container) {
  return container.querySelector(`.${ROW_GUIDE}`);
}

// 获取辅助线上的行高读数
function guideReadout(container) {
  return rowGuide(container)?.querySelector('.clarity-xtable--resize-readout');
}

// 计算单元格中部、行底边内侧的视口坐标及行内偏移
function edgePoint(row, cell) {
  const rowRect = row.getBoundingClientRect();
  const cellRect = cell.getBoundingClientRect();
  const x = cellRect.left + cellRect.width / 2;
  const y = rowRect.bottom - 3;

  return {
    x,
    y,
    relative: {
      x: x - rowRect.left,
      y: y - rowRect.top,
    },
  };
}

// 将视口坐标转换为 body 内偏移，交由 Vitest 按 iframe 缩放映射
function bodyRelativePoint(point) {
  const bodyRect = document.body.getBoundingClientRect();

  return { x: point.x - bodyRect.left, y: point.y - bodyRect.top };
}

// 根据行底边与网格的位置关系计算辅助线偏移
function expectedGuideTransform(container, row) {
  const root = container.querySelector('.clarity-xtable--grid');
  const rowRect = row.getBoundingClientRect();
  const rootRect = root.getBoundingClientRect();

  return `translateY(${Math.round(rowRect.bottom - rootRect.top) - 1}px)`;
}

// 记录浏览器实际收到的纵向位移，供缩放 iframe 下的尺寸断言使用
function trackVerticalPointerMovement() {
  let startY;
  let endY;

  const onMouseDown = (event) => {
    startY = event.clientY;
    endY = startY;
  };
  const onMouseMove = (event) => {
    if (startY !== undefined) endY = event.clientY;
  };
  const onMouseUp = (event) => {
    if (startY !== undefined) endY = event.clientY;
  };
  const cleanup = () => {
    document.removeEventListener('mousedown', onMouseDown, true);
    document.removeEventListener('mousemove', onMouseMove, true);
    document.removeEventListener('mouseup', onMouseUp, true);
    pointerTrackers.delete(cleanup);
  };

  document.addEventListener('mousedown', onMouseDown, true);
  document.addEventListener('mousemove', onMouseMove, true);
  document.addEventListener('mouseup', onMouseUp, true);
  pointerTrackers.add(cleanup);

  return {
    delta: () => endY - startY,
    cleanup,
  };
}

// 使用行内相对坐标悬停到底边
async function hoverRowEdge(row, cell) {
  const point = edgePoint(row, cell);

  await userEvent.pointer({ target: row, coords: point.relative });
}

// 在行底边按下鼠标，并确认是否进入预期的行高调整状态
async function startRowDrag(row, cell, { resizing = true } = {}) {
  const edge = edgePoint(row, cell);

  await userEvent.pointer({
    target: row,
    coords: edge.relative,
    keys: '[MouseLeft>]',
  });
  await expect
    .poll(() => document.documentElement.classList.contains(ROW_RESIZING))
    .toBe(resizing);

  return bodyRelativePoint(edgePoint(row, cell));
}

// 从拖动起点沿纵向移动指定距离
async function moveRowDrag(point, distance) {
  await userEvent.pointer({
    target: document.body,
    coords: { x: point.x, y: point.y + distance },
  });
}

// 完成一次行底边拖动，并返回浏览器实际收到的位移
async function dragRow(row, cell, distance, options) {
  const pointer = trackVerticalPointerMovement();
  const point = await startRowDrag(row, cell, options);

  await moveRowDrag(point, distance);
  await userEvent.pointer('[/MouseLeft]');
  const actualDistance = pointer.delta();
  pointer.cleanup();
  expect(actualDistance * Math.sign(distance)).toBeGreaterThan(0);

  return actualDistance;
}

describe('行高调整', () => {
  it('悬停行底边时显示辅助线和读数，移出后收起', async () => {
    const screen = await mountResizableTable({
      height: 120,
      data: makeRows(8),
    });
    const row = rowByKey(screen.container);
    const cell = cellByKey(row);
    const guide = rowGuide(screen.container);
    const body = screen.container.querySelector(
      '.clarity-xtable--body-wrapper',
    );

    await expect.poll(() => row.getBoundingClientRect().height).toBe(44);
    expect(guide.classList.contains(ROW_GUIDE_HOVER)).toBe(false);

    await hoverRowEdge(row, cell);
    await expect.poll(() => row.classList.contains(ROW_EDGE)).toBe(true);
    await expect
      .poll(() => guide.classList.contains(ROW_GUIDE_HOVER))
      .toBe(true);
    expect(guideReadout(screen.container).textContent).toBe('44');
    await expect
      .poll(() => guide.style.transform)
      .toBe(expectedGuideTransform(screen.container, row));

    const rowRect = row.getBoundingClientRect();
    const cellRect = cell.getBoundingClientRect();
    await userEvent.pointer({
      coords: {
        x: cellRect.left + cellRect.width / 2,
        y: rowRect.top + rowRect.height / 2,
      },
    });
    await expect.poll(() => row.classList.contains(ROW_EDGE)).toBe(false);
    await expect
      .poll(() => guide.classList.contains(ROW_GUIDE_HOVER))
      .toBe(false);

    await hoverRowEdge(row, cell);
    await expect.poll(() => row.classList.contains(ROW_EDGE)).toBe(true);
    await userEvent.wheel(body, { delta: { y: 60 } });
    await expect.poll(() => body.scrollTop).toBe(60);
    await expect.poll(() => row.classList.contains(ROW_EDGE)).toBe(false);
    await expect
      .poll(() => guide.classList.contains(ROW_GUIDE_HOVER))
      .toBe(false);
  });

  it('拖动行底边时预览高度并在松开后提交结果', async () => {
    const screen = await mountResizableTable();
    const row = rowByKey(screen.container);
    const otherRow = rowByKey(screen.container, 'r2');
    const cell = cellByKey(row);
    const guide = rowGuide(screen.container);

    await expect.poll(() => row.getBoundingClientRect().height).toBe(44);
    const pointer = trackVerticalPointerMovement();
    const point = await startRowDrag(row, cell);

    expect(document.documentElement.classList.contains(ROW_RESIZING)).toBe(
      true,
    );
    expect(guide.classList.contains(ROW_GUIDE_ACTIVE)).toBe(true);
    expect(guideReadout(screen.container).textContent).toBe('44');

    await moveRowDrag(point, 30);
    const expectedHeight = 44 + pointer.delta();
    await expect
      .poll(() => row.getBoundingClientRect().height)
      .toBe(expectedHeight);
    await expect.poll(() => row.style.height).toBe(`${expectedHeight}px`);
    await expect
      .poll(() => guideReadout(screen.container).textContent)
      .toBe(String(expectedHeight));
    await expect
      .poll(() => guide.style.transform)
      .toBe(expectedGuideTransform(screen.container, row));
    expect(otherRow.getBoundingClientRect().height).toBe(44);

    await userEvent.pointer('[/MouseLeft]');
    pointer.cleanup();
    await expect
      .poll(() => document.documentElement.classList.contains(ROW_RESIZING))
      .toBe(false);
    await expect
      .poll(() => guide.classList.contains(ROW_GUIDE_ACTIVE))
      .toBe(false);
    await expect.poll(() => row.classList.contains(ROW_EDGE)).toBe(false);
    await expect
      .poll(() => row.getBoundingClientRect().height)
      .toBe(expectedHeight);
    await expect.poll(() => row.style.height).toBe(`${expectedHeight}px`);
    expect(otherRow.getBoundingClientRect().height).toBe(44);
  });

  it.each([
    ['默认尺寸', {}, 44],
    ['紧凑尺寸', { size: 'small' }, 28],
  ])('%s下拖动行高不小于默认值', async (_label, props, expectedHeight) => {
    const screen = await mountResizableTable(props);
    const row = rowByKey(screen.container);
    const cell = cellByKey(row);

    await expect
      .poll(() => row.getBoundingClientRect().height)
      .toBe(expectedHeight);

    // 先增高再拖过最小高度，确保限位逻辑实际执行
    const actualDistance = await dragRow(row, cell, 30);
    const expandedHeight = expectedHeight + actualDistance;
    await expect
      .poll(() => row.getBoundingClientRect().height)
      .toBe(expandedHeight);
    await expect.poll(() => row.style.height).toBe(`${expandedHeight}px`);

    await dragRow(row, cell, expectedHeight - expandedHeight - 10);
    await expect
      .poll(() => row.getBoundingClientRect().height)
      .toBe(expectedHeight);
    await expect.poll(() => row.style.height).toBe(`${expectedHeight}px`);
  });

  it('修改主题变量后拖动行底边不会小于 24px', async () => {
    const screen = await mountResizableTable();
    const tableElement = screen.container.querySelector('.clarity-xtable');
    const row = rowByKey(screen.container);
    const cell = cellByKey(row);

    tableElement.style.setProperty('--clarity-xtable-row-height', '20px');
    tableElement.style.setProperty('--clarity-xtable-cell-padding-v', '0px');
    screen.tableRef.value.doLayout();

    await expect
      .poll(() => row.getBoundingClientRect().height)
      .toBeLessThan(24);
    const actualDistance = await dragRow(row, cell, 30);
    const expandedHeight = 24 + actualDistance;
    await expect
      .poll(() => row.getBoundingClientRect().height)
      .toBe(expandedHeight);

    await dragRow(row, cell, 24 - expandedHeight - 10);
    await expect.poll(() => row.getBoundingClientRect().height).toBe(24);
    await expect.poll(() => row.style.height).toBe('24px');
  });

  it('双击已调整行底边恢复默认行高且不影响其他行', async () => {
    const screen = await mountResizableTable();
    const row = rowByKey(screen.container);
    const otherRow = rowByKey(screen.container, 'r2');
    const cell = cellByKey(row);

    const actualDistance = await dragRow(row, cell, 30);
    const expectedHeight = 44 + actualDistance;
    await expect
      .poll(() => row.getBoundingClientRect().height)
      .toBe(expectedHeight);
    await expect.poll(() => row.style.height).toBe(`${expectedHeight}px`);
    expect(otherRow.getBoundingClientRect().height).toBe(44);

    const point = edgePoint(row, cell);
    await userEvent.dblClick(row, { position: point.relative });
    await expect.poll(() => row.getBoundingClientRect().height).toBe(44);
    await expect.poll(() => row.style.height).toBe('');
    expect(otherRow.getBoundingClientRect().height).toBe(44);
    expect(document.documentElement.classList.contains(ROW_RESIZING)).toBe(
      false,
    );
  });

  it('调整冻结行高度后，下方冻结行的位置随之更新', async () => {
    const screen = await mountResizableTable({
      height: 220,
      data: makeRows(5),
    });

    screen.tableRef.value.freezeRows(1);
    await expect
      .poll(
        () =>
          screen.container.querySelectorAll('tr.clarity-xtable--row-frozen')
            .length,
      )
      .toBe(2);

    const row = rowByKey(screen.container, 'r1');
    const nextFrozenRow = rowByKey(screen.container, 'r2');
    const nextFrozenCell = cellByKey(nextFrozenRow);
    expect(
      screen.container.querySelectorAll('tr[data-v-row-key="r1"]'),
    ).toHaveLength(1);
    await expect.poll(() => nextFrozenCell.style.top).toBe('44px');

    const actualDistance = await dragRow(row, cellByKey(row), 30);
    const expectedHeight = 44 + actualDistance;
    await expect
      .poll(() => row.getBoundingClientRect().height)
      .toBe(expectedHeight);
    await expect
      .poll(() => nextFrozenCell.style.top)
      .toBe(`${expectedHeight}px`);
    expect(nextFrozenRow.getBoundingClientRect().height).toBe(44);
  });

  it('拖动行中间或分组行底边时不会调整行高', async () => {
    const screen = await mountResizableTable();
    const row = rowByKey(screen.container);
    const cell = cellByKey(row);
    const guide = rowGuide(screen.container);
    const rowRect = row.getBoundingClientRect();
    const cellRect = cell.getBoundingClientRect();

    await userEvent.pointer({
      coords: {
        x: cellRect.left + cellRect.width / 2,
        y: rowRect.top + rowRect.height / 2,
      },
    });
    expect(row.classList.contains(ROW_EDGE)).toBe(false);
    expect(guide.classList.contains(ROW_GUIDE_HOVER)).toBe(false);

    const point = {
      x: Math.round(cellRect.left + cellRect.width / 2),
      y: Math.round(rowRect.top + rowRect.height / 2),
    };
    await userEvent.pointer({
      coords: point,
      keys: '[MouseLeft>]',
    });
    await userEvent.pointer({ coords: { x: point.x, y: point.y + 30 } });
    expect(document.documentElement.classList.contains(ROW_RESIZING)).toBe(
      false,
    );
    expect(row.getBoundingClientRect().height).toBe(44);
    await userEvent.pointer('[/MouseLeft]');

    const groupScreen = await mountResizableTable({
      data: makeRows(4).map((item, index) => ({
        ...item,
        dept: index < 2 ? '一组' : '二组',
      })),
      groupBy: 'dept',
    });
    await expect
      .poll(() =>
        groupScreen.container.querySelector('tr[data-v-group="true"]'),
      )
      .not.toBeNull();
    const groupRow = groupScreen.container.querySelector(
      'tr[data-v-group="true"]',
    );
    const groupGuide = rowGuide(groupScreen.container);
    const groupRect = groupRow.getBoundingClientRect();
    const groupPoint = {
      x: Math.round(groupRect.right - 20),
      y: Math.round(groupRect.bottom - 3),
    };

    await userEvent.pointer({ coords: groupPoint });
    expect(groupRow.classList.contains(ROW_EDGE)).toBe(false);
    expect(groupGuide.classList.contains(ROW_GUIDE_HOVER)).toBe(false);

    await userEvent.pointer({
      coords: groupPoint,
      keys: '[MouseLeft>]',
    });
    await userEvent.pointer({
      coords: {
        x: groupPoint.x,
        y: groupPoint.y + 30,
      },
    });
    expect(document.documentElement.classList.contains(ROW_RESIZING)).toBe(
      false,
    );
    expect(groupRow.getBoundingClientRect().height).toBe(44);
    await userEvent.pointer('[/MouseLeft]');
  });

  it('行底边被交互控件覆盖时不会调整行高', async () => {
    const screen = await mountResizableTable({
      columns: [
        {
          prop: 'name',
          label: '名称',
          width: 180,
          cellProps: { style: { padding: '0px' } },
          render: () =>
            h(
              'button',
              {
                style: { width: '100%', height: '44px', padding: 0 },
                type: 'button',
              },
              '操作',
            ),
        },
        { prop: 'id', label: '编号', width: 140 },
      ],
    });
    const row = rowByKey(screen.container);
    const button = row.querySelector('button');
    const buttonRect = button.getBoundingClientRect();
    const rowRect = row.getBoundingClientRect();
    const guide = rowGuide(screen.container);

    expect(rowRect.bottom - buttonRect.bottom).toBeLessThanOrEqual(6);
    const point = {
      x: buttonRect.left + buttonRect.width / 2,
      y: buttonRect.bottom - 2,
    };
    expect(document.elementFromPoint(point.x, point.y)).toBe(button);
    await userEvent.pointer({ coords: point, keys: '[MouseLeft>]' });
    expect(row.classList.contains(ROW_EDGE)).toBe(false);
    expect(document.documentElement.classList.contains(ROW_RESIZING)).toBe(
      false,
    );
    expect(guide.classList.contains(ROW_GUIDE_HOVER)).toBe(false);
    await userEvent.pointer('[/MouseLeft]');
    expect(row.getBoundingClientRect().height).toBe(rowRect.height);
  });

  it('未开启行高调整时不显示辅助线且不响应拖动', async () => {
    const screen = await mountResizableTable({ rowResize: false });
    const row = rowByKey(screen.container);
    const cell = cellByKey(row);

    expect(rowGuide(screen.container)).toBeNull();
    await hoverRowEdge(row, cell);
    expect(row.classList.contains(ROW_EDGE)).toBe(false);

    await dragRow(row, cell, 30, { resizing: false });
    expect(row.getBoundingClientRect().height).toBe(44);
    expect(row.style.height).toBe('');
    expect(document.documentElement.classList.contains(ROW_RESIZING)).toBe(
      false,
    );
  });

  it('拖动过程中卸载表格会清除拖动状态且不提交行高', async () => {
    const screen = await mountResizableTable();
    const row = rowByKey(screen.container);
    const cell = cellByKey(row);
    const pointer = trackVerticalPointerMovement();
    const point = await startRowDrag(row, cell);

    await moveRowDrag(point, 30);
    const expectedHeight = 44 + pointer.delta();
    await expect
      .poll(() => row.getBoundingClientRect().height)
      .toBe(expectedHeight);
    expect(document.documentElement.classList.contains(ROW_RESIZING)).toBe(
      true,
    );

    await screen.unmount();
    expect(document.documentElement.classList.contains(ROW_RESIZING)).toBe(
      false,
    );
    await userEvent.pointer('[/MouseLeft]');
    pointer.cleanup();
    expect(row.isConnected).toBe(false);
  });

  it('拖拽中关闭行高调整时保存当前预览行高', async () => {
    const screen = await mountResizableTable();
    const row = rowByKey(screen.container);
    const cell = cellByKey(row);
    const pointer = trackVerticalPointerMovement();
    const point = await startRowDrag(row, cell);

    await moveRowDrag(point, 30);
    const expectedHeight = 44 + pointer.delta();
    await expect
      .poll(() => row.getBoundingClientRect().height)
      .toBe(expectedHeight);

    screen.state.rowResize = false;
    await nextTick();
    await expect
      .poll(() => row.getBoundingClientRect().height)
      .toBe(expectedHeight);
    await expect.poll(() => row.style.height).toBe(`${expectedHeight}px`);
    expect(rowGuide(screen.container)).toBeNull();
    expect(document.documentElement.classList.contains(ROW_RESIZING)).toBe(
      false,
    );
    await userEvent.pointer('[/MouseLeft]');
    pointer.cleanup();
    expect(row.getBoundingClientRect().height).toBe(expectedHeight);
    expect(row.style.height).toBe(`${expectedHeight}px`);

    // 重新渲染相同行数据，确认高度来自行高缓存
    screen.state.data = makeRows().map((item) => ({ ...item }));
    await nextTick();
    const refreshedRow = rowByKey(screen.container);
    await expect
      .poll(() => refreshedRow.getBoundingClientRect().height)
      .toBe(expectedHeight);
    await expect
      .poll(() => refreshedRow.style.height)
      .toBe(`${expectedHeight}px`);
  });
});
