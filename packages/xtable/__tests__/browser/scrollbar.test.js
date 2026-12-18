import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { mountTable } from './support/mount-table';

const SCROLLBAR = {
  vTrack: '.clarity-xtable--scrollbar-v-track',
  vThumb: '.clarity-xtable--scrollbar-v-thumb',
  vDragging: 'clarity-xtable--scrollbar-v-thumb-dragging',
  hTrack: '.clarity-xtable--scrollbar-h-track',
  hThumb: '.clarity-xtable--scrollbar-h-thumb',
  hDragging: 'clarity-xtable--scrollbar-h-thumb-dragging',
};

function makeRows(count) {
  return Array.from({ length: count }, (_, index) => ({
    id: `r${index + 1}`,
    name: `Row ${index + 1}`,
  }));
}

function wideColumns() {
  return [
    { type: 'selection', width: 48 },
    { prop: 'name', label: 'Name', width: 400 },
    { prop: 'id', label: 'ID', width: 400 },
  ];
}

function narrowColumns() {
  return [
    { prop: 'name', label: 'Name', width: 200 },
    { prop: 'id', label: 'ID', width: 200 },
  ];
}

function mountScrollableTable(props = {}) {
  return mountTable({
    props: {
      pager: false,
      height: 220,
      data: makeRows(24),
      columns: wideColumns(),
      ...props,
    },
    attrs: { style: { width: '640px' } },
  });
}

async function waitForTracks(container) {
  await expect
    .poll(() => container.querySelector(SCROLLBAR.vTrack))
    .not.toBeNull();
  await expect
    .poll(() => container.querySelector(SCROLLBAR.vThumb))
    .not.toBeNull();
  await expect
    .poll(() => container.querySelector(SCROLLBAR.hTrack))
    .not.toBeNull();
  await expect
    .poll(() => container.querySelector(SCROLLBAR.hThumb))
    .not.toBeNull();
}

describe('表格滚动条', () => {
  it('横向和纵向内容溢出时显示滚动条并同步滑块与表头', async () => {
    const { container } = await mountScrollableTable();

    const header = container.querySelector('.clarity-xtable--header-wrapper');
    const body = container.querySelector('.clarity-xtable--body-wrapper');

    expect(header).not.toBeNull();
    expect(body).not.toBeNull();
    await expect
      .poll(() => body.scrollWidth - body.clientWidth)
      .toBeGreaterThan(1);
    await expect
      .poll(() => body.scrollHeight - body.clientHeight)
      .toBeGreaterThan(1);
    await waitForTracks(container);

    const vTrack = container.querySelector(SCROLLBAR.vTrack);
    const vThumb = container.querySelector(SCROLLBAR.vThumb);
    const hTrack = container.querySelector(SCROLLBAR.hTrack);
    const hThumb = container.querySelector(SCROLLBAR.hThumb);

    expect(vThumb.style.top).toBe('0px');
    expect(hThumb.style.left).toBe('0px');
    expect(parseFloat(vThumb.style.height)).toBeGreaterThanOrEqual(20);
    expect(parseFloat(vThumb.style.height)).toBeLessThan(vTrack.clientHeight);
    expect(parseFloat(hThumb.style.width)).toBeGreaterThanOrEqual(20);
    expect(parseFloat(hThumb.style.width)).toBeLessThan(hTrack.clientWidth);

    await userEvent.wheel(body, { delta: { x: 120 } });
    await expect
      .poll(() => [body.scrollLeft, header.scrollLeft])
      .toEqual([120, 120]);
    await expect.poll(() => parseFloat(hThumb.style.left)).toBeGreaterThan(0);

    await userEvent.wheel(body, { delta: { y: 120 } });
    await expect.poll(() => body.scrollTop).toBe(120);
    await expect.poll(() => parseFloat(vThumb.style.top)).toBeGreaterThan(0);
    expect(body.scrollLeft).toBe(120);
    expect(header.scrollLeft).toBe(120);
  });

  it('拖动纵向和横向滑块时更新滚动位置并切换拖动状态', async () => {
    const { container } = await mountScrollableTable();

    const header = container.querySelector('.clarity-xtable--header-wrapper');
    const body = container.querySelector('.clarity-xtable--body-wrapper');

    await waitForTracks(container);
    const vThumb = container.querySelector(SCROLLBAR.vThumb);
    const hThumb = container.querySelector(SCROLLBAR.hThumb);
    const vRect = vThumb.getBoundingClientRect();
    const vStartX = vRect.left + vRect.width / 2;
    const vStartY = vRect.top + vRect.height / 2;
    const hRect = hThumb.getBoundingClientRect();
    const hStartX = hRect.left + hRect.width / 2;
    const hStartY = hRect.top + hRect.height / 2;

    await userEvent.pointer({ target: vThumb, keys: '[MouseLeft>]' });
    await expect
      .poll(() => vThumb.classList.contains(SCROLLBAR.vDragging))
      .toBe(true);

    await userEvent.pointer({ coords: { x: vStartX, y: vStartY + 40 } });
    await expect.poll(() => body.scrollTop).toBeGreaterThan(0);
    await expect.poll(() => parseFloat(vThumb.style.top)).toBeGreaterThan(0);

    await userEvent.pointer('[/MouseLeft]');
    await expect
      .poll(() => vThumb.classList.contains(SCROLLBAR.vDragging))
      .toBe(false);

    await userEvent.pointer({ target: hThumb, keys: '[MouseLeft>]' });
    await expect
      .poll(() => hThumb.classList.contains(SCROLLBAR.hDragging))
      .toBe(true);

    await userEvent.pointer({ coords: { x: hStartX + 50, y: hStartY } });
    await expect.poll(() => body.scrollLeft).toBeGreaterThan(0);
    await expect.poll(() => parseFloat(hThumb.style.left)).toBeGreaterThan(0);
    await expect
      .poll(() => Math.abs(header.scrollLeft - body.scrollLeft))
      .toBeLessThanOrEqual(1);

    await userEvent.pointer('[/MouseLeft]');
    await expect
      .poll(() => hThumb.classList.contains(SCROLLBAR.hDragging))
      .toBe(false);
  });

  it('点击纵向和横向轨道时跳转到点击位置', async () => {
    const { container } = await mountScrollableTable();

    const header = container.querySelector('.clarity-xtable--header-wrapper');
    const body = container.querySelector('.clarity-xtable--body-wrapper');

    await waitForTracks(container);
    const vTrack = container.querySelector(SCROLLBAR.vTrack);
    const vThumb = container.querySelector(SCROLLBAR.vThumb);
    const hTrack = container.querySelector(SCROLLBAR.hTrack);
    const hThumb = container.querySelector(SCROLLBAR.hThumb);

    const vRect = vTrack.getBoundingClientRect();
    await userEvent.click(vTrack, {
      position: { x: vRect.width / 2, y: vRect.height - 2 },
    });
    await expect
      .poll(() =>
        Math.abs(body.scrollTop - (body.scrollHeight - body.clientHeight)),
      )
      .toBeLessThanOrEqual(1);
    await expect.poll(() => parseFloat(vThumb.style.top)).toBeGreaterThan(0);

    const hRect = hTrack.getBoundingClientRect();
    await userEvent.click(hTrack, {
      position: { x: hRect.width - 2, y: hRect.height / 2 },
    });
    await expect
      .poll(() =>
        Math.abs(body.scrollLeft - (body.scrollWidth - body.clientWidth)),
      )
      .toBeLessThanOrEqual(1);
    await expect
      .poll(() => Math.abs(header.scrollLeft - body.scrollLeft))
      .toBeLessThanOrEqual(1);
    await expect.poll(() => parseFloat(hThumb.style.left)).toBeGreaterThan(0);

    await userEvent.click(hTrack, {
      position: { x: 2, y: hRect.height / 2 },
    });
    await expect.poll(() => body.scrollLeft).toBe(0);
    await expect.poll(() => Math.abs(header.scrollLeft)).toBeLessThanOrEqual(1);
  });

  it('仅在内容溢出的方向显示对应滚动条', async () => {
    const screen = await mountScrollableTable({
      data: makeRows(1),
      columns: narrowColumns(),
    });
    const { container } = screen;
    const body = container.querySelector('.clarity-xtable--body-wrapper');

    await expect
      .element(screen.getByRole('gridcell', { name: 'Row 1' }))
      .toBeVisible();
    await expect
      .poll(() => body.scrollWidth - body.clientWidth)
      .toBeLessThanOrEqual(1);
    await expect
      .poll(() => body.scrollHeight - body.clientHeight)
      .toBeLessThanOrEqual(1);
    expect(container.querySelector(SCROLLBAR.vTrack)).toBeNull();
    expect(container.querySelector(SCROLLBAR.hTrack)).toBeNull();

    await screen.rerender({ data: makeRows(24) });
    await expect
      .poll(() => body.scrollHeight - body.clientHeight)
      .toBeGreaterThan(1);
    await expect
      .poll(() => container.querySelector(SCROLLBAR.vTrack))
      .not.toBeNull();
    await expect
      .poll(() => body.scrollWidth - body.clientWidth)
      .toBeLessThanOrEqual(1);
    expect(container.querySelector(SCROLLBAR.hTrack)).toBeNull();

    await screen.rerender({ data: makeRows(1), columns: wideColumns() });
    await expect
      .poll(() => body.scrollWidth - body.clientWidth)
      .toBeGreaterThan(1);
    await expect
      .poll(() => body.scrollHeight - body.clientHeight)
      .toBeLessThanOrEqual(1);
    await expect
      .poll(() => container.querySelector(SCROLLBAR.hTrack))
      .not.toBeNull();
    await expect
      .poll(() => container.querySelector(SCROLLBAR.vTrack))
      .toBeNull();
  });

  it('置顶横向滚动条时调整轨道位置并切换根类名', async () => {
    const screen = await mountScrollableTable({
      reverseHorizontalScrollbar: true,
    });
    const { container } = screen;

    await waitForTracks(container);
    const table = container.querySelector('.clarity-xtable');
    const hTrack = container.querySelector(SCROLLBAR.hTrack);
    const vTrack = container.querySelector(SCROLLBAR.vTrack);

    expect(table.classList.contains('clarity-xtable--scrollbar-x-top')).toBe(
      true,
    );
    expect(hTrack.style.top).toBe('0px');
    expect(hTrack.style.bottom).toBe('auto');
    expect(vTrack.style.top).toBe('8px');
    expect(vTrack.style.bottom).toBe('0px');

    await screen.rerender({ reverseHorizontalScrollbar: false });
    await expect
      .poll(() => table.classList.contains('clarity-xtable--scrollbar-x-top'))
      .toBe(false);
    await expect.poll(() => hTrack.style.top).toBe('auto');
    expect(hTrack.style.bottom).toBe('0px');
    await expect.poll(() => vTrack.style.top).toBe('0px');
    expect(vTrack.style.bottom).toBe('8px');
  });

  it('开启始终显示滚动条时保持滑块可见', async () => {
    const screen = await mountScrollableTable({ scrollbarAlwaysOn: true });
    const { container } = screen;

    await waitForTracks(container);
    const table = container.querySelector('.clarity-xtable');
    const vThumb = container.querySelector(SCROLLBAR.vThumb);
    const hThumb = container.querySelector(SCROLLBAR.hThumb);

    expect(
      table.classList.contains('clarity-xtable--scrollbar-always-on'),
    ).toBe(true);
    await expect.poll(() => getComputedStyle(vThumb).opacity).toBe('1');
    await expect.poll(() => getComputedStyle(hThumb).opacity).toBe('1');

    await screen.rerender({ scrollbarAlwaysOn: false });
    await expect
      .poll(() =>
        table.classList.contains('clarity-xtable--scrollbar-always-on'),
      )
      .toBe(false);

    // 方便在预览中查看
    await screen.rerender({ scrollbarAlwaysOn: true });
    await expect
      .poll(() =>
        table.classList.contains('clarity-xtable--scrollbar-always-on'),
      )
      .toBe(true);
  });
});
