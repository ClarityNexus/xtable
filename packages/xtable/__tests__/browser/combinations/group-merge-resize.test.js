import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { mountTableWithApi } from '@claritynexus/devkit/helpers/browser/mount-table';

const pointerCleanups = new Set();

afterEach(() => {
  for (const cleanup of pointerCleanups) cleanup();
});

// 把指针位置换算成 Browser Mode iframe 内可用的坐标
function toBodyPoint(point) {
  const bodyRect = document.body.getBoundingClientRect();

  return { x: point.x - bodyRect.left, y: point.y - bodyRect.top };
}

// 记录拖拽期间浏览器实际派发的横向位移
function trackPointer(handle) {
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
    pointerCleanups.delete(cleanup);
  };

  handle.addEventListener('mousedown', onMouseDown, true);
  document.addEventListener('mousemove', onMouseMove, true);
  document.addEventListener('mouseup', onMouseUp, true);
  pointerCleanups.add(cleanup);

  return { delta: () => endX - startX, cleanup };
}

// 从列宽手柄中心开始拖动并返回 iframe 内坐标
async function startResize(handle) {
  await userEvent.pointer({ target: handle, keys: '[MouseLeft>]' });
  await expect
    .poll(() =>
      document.documentElement.classList.contains(
        'clarity-xtable-resizing-col',
      ),
    )
    .toBe(true);
  const rect = handle.getBoundingClientRect();

  return toBodyPoint({
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height / 2,
  });
}

describe('分组、合并和固定列调整一起使用', () => {
  it.each([
    { virtualScrollX: false, virtualScrollY: false },
    { virtualScrollX: false, virtualScrollY: true },
    { virtualScrollX: true, virtualScrollY: false },
    { virtualScrollX: true, virtualScrollY: true },
  ])(
    '虚拟滚动配置 $virtualScrollX / $virtualScrollY 下分组合并和固定边界正常',
    async ({ virtualScrollX, virtualScrollY }) => {
      const screen = await mountTableWithApi({
        props: {
          fit: false,
          data: Array.from({ length: 30 }, (_, id) => ({
            id: String(id),
            group: id < 15 ? 'A' : 'B',
            c0: `左侧:${id}`,
            c1: `合并:${id}`,
            c2: `隐藏:${id}`,
            c3: `内容:${id}`,
            c4: `右侧:${id}`,
          })),
          rowKey: 'id',
          columns: [
            { prop: 'c0', width: 90, fixed: 'left' },
            {
              label: '详情',
              children: [
                { prop: 'c1', width: 110 },
                { prop: 'c2', width: 110 },
                { prop: 'c3', width: 110, aggregate: 'count' },
              ],
            },
            { prop: 'c4', width: 90, fixed: 'right' },
          ],
          groupBy: { key: 'group', footer: true },
          pager: false,
          height: 360,
          virtualScrollX,
          virtualScrollY,
          spanMethod: ({ column }) =>
            column.prop === 'c1'
              ? [1, 2]
              : column.prop === 'c2'
                ? [0, 0]
                : [1, 1],
        },
        attrs: { style: { width: '480px' } },
      });
      const body = screen.container.querySelector(
        '.clarity-xtable--body-inner',
      );
      const firstRow = () => body.querySelector('tr[data-v-row-key="0"]');
      const groupToggle = (label) =>
        Array.from(body.querySelectorAll('tr.clarity-xtable--row-group'))
          .find((row) => row.textContent.includes(label))
          ?.querySelector('.clarity-xtable--expand-icon');

      await expect
        .element(firstRow().querySelector('td[data-v-col-key="c1"]'))
        .toHaveAttribute('colspan', '2');
      await expect
        .element(firstRow().querySelector('td[data-v-col-key="c2"]'))
        .not.toBeInTheDocument();

      for (const [key, distance] of [
        ['c0', 60],
        ['c4', 40],
      ]) {
        const header = screen.container.querySelector(
          `th[data-v-col-key="${key}"]`,
        );
        const handle = header.querySelector(
          '.clarity-xtable--column-resize-handle',
        );
        const initialWidth = header.offsetWidth;
        const pointer = trackPointer(handle);
        const start = await startResize(handle);

        await userEvent.pointer({
          target: document.body,
          coords: { x: start.x + distance, y: start.y },
        });
        await userEvent.pointer('[/MouseLeft]');

        const expectedWidth = initialWidth + pointer.delta();
        pointer.cleanup();
        await expect
          .poll(() => header.getBoundingClientRect().width)
          .toBe(expectedWidth);
        await expect
          .poll(() =>
            document.documentElement.classList.contains(
              'clarity-xtable-resizing-col',
            ),
          )
          .toBe(false);
        await expect
          .element(
            screen.container.querySelector(
              '.clarity-xtable--col-resize-guide-active',
            ),
          )
          .not.toBeInTheDocument();
      }

      await expect
        .poll(
          () =>
            screen.container
              .querySelector('th[data-v-col-key="c0"]')
              .getBoundingClientRect().width,
        )
        .toBe(150);
      await expect
        .poll(
          () =>
            screen.container
              .querySelector('th[data-v-col-key="c4"]')
              .getBoundingClientRect().width,
        )
        .toBe(130);

      screen.tableRef.value.scrollToCell('10', 'c3');
      const target = () =>
        screen.container.querySelector(
          'tr[data-v-row-key="10"] td[data-v-col-key="c3"]',
        );
      await expect.poll(() => target()?.textContent.trim()).toBe('内容:10');
      await expect
        .poll(() => {
          const cell = target();
          const row = cell.parentElement;
          const bounds = cell.getBoundingClientRect();
          const left = row
            .querySelector('td[data-v-col-key="c0"]')
            .getBoundingClientRect().right;
          const right = row
            .querySelector('td[data-v-col-key="c4"]')
            .getBoundingClientRect().left;
          const visible = Math.max(
            0,
            Math.min(bounds.right, right) - Math.max(bounds.left, left),
          );

          return visible >= Math.min(bounds.width, right - left) - 2;
        })
        .toBe(true);

      screen.tableRef.value.scrollToRow('0');
      await expect.poll(firstRow).not.toBeNull();
      await userEvent.click(groupToggle('A'));
      await expect.poll(firstRow).toBeNull();

      const bodyWrapper = screen.container.querySelector(
        '.clarity-xtable--body-wrapper',
      );
      bodyWrapper.scrollTop = bodyWrapper.scrollHeight;
      await expect
        .poll(
          () =>
            screen.container.querySelectorAll(
              '.clarity-xtable--body-inner tr.clarity-xtable--row-group-footer',
            ).length,
        )
        .toBe(1);
      bodyWrapper.scrollTop = 0;
      await expect.poll(() => Boolean(groupToggle('A'))).toBe(true);
      await userEvent.click(groupToggle('A'));
      await expect
        .poll(() =>
          firstRow()
            ?.querySelector('td[data-v-col-key="c1"]')
            ?.getAttribute('colspan'),
        )
        .toBe('2');

      screen.tableRef.value.resetColumnWidths();
      await expect
        .poll(
          () =>
            screen.container
              .querySelector('th[data-v-col-key="c0"]')
              .getBoundingClientRect().width,
        )
        .toBe(90);
      await expect
        .poll(
          () =>
            screen.container
              .querySelector('th[data-v-col-key="c4"]')
              .getBoundingClientRect().width,
        )
        .toBe(90);
    },
  );
});
