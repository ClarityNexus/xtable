import { nextTick, ref } from 'vue';
import { mount } from '@vue/test-utils';
import {
  scrollTableTo,
  applyRememberedScroll,
  resolveScrollRowIndex,
  resolveScrollColumnIndex,
  alignScrollTopCenter,
  scrollBodyToCell,
  getTargetRowAndCell,
} from '../../src/utils/scroll';
import { createScrollDispatch } from '../../src/hooks/create-scroll-dispatch';
import { useTableLifecycle } from '../../src/hooks/use-table-lifecycle';
import { useScrollSync } from '../../src/hooks/use-scroll-sync';

describe('resolveScrollRowIndex / resolveScrollColumnIndex', () => {
  const rows = [
    { id: 'a', name: 'A' },
    { id: 'b', name: 'B' },
    { id: 'c', name: 'C' },
  ];

  const columns = [
    { type: 'selection', key: 'sel' },
    { prop: 'name', key: 'name' },
    { prop: 'id', key: 'id' },
  ];

  it('数字视为视图索引；对象与字符串按 rowKey 查找', () => {
    expect(resolveScrollRowIndex(2, rows, 'id')).toBe(2);
    expect(resolveScrollRowIndex(rows[1], rows, 'id')).toBe(1);
    expect(resolveScrollRowIndex('c', rows, 'id')).toBe(2);
    expect(resolveScrollRowIndex('missing', rows, 'id')).toBe(-1);
  });

  it('数字视为列索引；字段与列对象按 prop/key 查找', () => {
    expect(resolveScrollColumnIndex(1, columns)).toBe(1);
    expect(resolveScrollColumnIndex('name', columns)).toBe(1);
    expect(resolveScrollColumnIndex(columns[2], columns)).toBe(2);
    expect(resolveScrollColumnIndex('nope', columns)).toBe(-1);
  });
});

describe('alignScrollTopCenter', () => {
  it('将目标行置于视口中部并夹紧边界', () => {
    expect(alignScrollTopCenter(400, 40, 200)).toBe(320);
    expect(alignScrollTopCenter(10, 40, 200)).toBe(0);
    expect(alignScrollTopCenter(900, 40, 200, 500)).toBe(500);
  });
});

describe('scrollBodyToCell alignCenter', () => {
  it('locates a covered cell while keeping the requested row vertical position', () => {
    const root = document.createElement('div');
    root.innerHTML =
      '<div class="clarity-xtable--body-wrapper"><table><tbody><tr class="clarity-xtable--row"><td class="clarity-xtable--body-cell" aria-colindex="2" colspan="3" rowspan="2" data-v-col-key="owner"></td></tr><tr class="clarity-xtable--row"></tr></tbody></table></div>';
    const rows = root.querySelectorAll('tr');
    const cell = root.querySelector('td');
    Object.defineProperty(rows[1], 'offsetTop', { value: 80 });
    Object.defineProperty(cell, 'offsetLeft', { value: 100 });
    const options = {
      tableElement: root,
      rowIndex: 1,
      columnIndex: 2,
      columnKey: 'covered',
      startY: 0,
      isVirtualScrollX: false,
      startX: 0,
    };
    expect(getTargetRowAndCell(options).targetCell).toBe(cell);
    scrollBodyToCell({ ...options, includeScrollTop: true });
    const wrapper = root.querySelector('.clarity-xtable--body-wrapper');
    expect(wrapper.scrollTop).toBe(80);
    expect(wrapper.scrollLeft).toBe(100);
    expect(
      getTargetRowAndCell({ ...options, columnIndex: 4 }).targetCell,
    ).toBeUndefined();
  });

  it('locates virtual columns by stable keys despite fixed cells and spacers', () => {
    const root = document.createElement('div');
    const row = document.createElement('tr');
    row.className = 'clarity-xtable--row';
    const key = 'amount"[2026]';
    for (const columnKey of ['fixed-left', 'spacer', key, 'fixed-right']) {
      const cell = document.createElement('td');
      cell.className = 'clarity-xtable--body-cell';
      cell.setAttribute('data-v-col-key', columnKey);
      row.appendChild(cell);
    }
    root.appendChild(row);
    const { targetCell } = getTargetRowAndCell({
      tableElement: root,
      rowIndex: 50,
      columnIndex: 20,
      columnKey: key,
      startY: 50,
      isVirtualScrollX: true,
      startX: 19,
    });
    expect(targetCell).toBe(row.children[2]);
  });

  it('includeScrollTop + alignCenter 时按行高居中', () => {
    const root = document.createElement('div');
    const wrapper = document.createElement('div');
    wrapper.className = 'clarity-xtable--body-wrapper';
    Object.defineProperty(wrapper, 'clientHeight', { value: 200 });
    Object.defineProperty(wrapper, 'scrollHeight', { value: 1000 });
    wrapper.scrollTop = 0;
    wrapper.scrollLeft = 0;

    const tr = document.createElement('tr');
    tr.className = 'clarity-xtable--row';
    const td = document.createElement('td');
    td.className = 'clarity-xtable--body-cell';
    Object.defineProperty(td, 'offsetTop', { value: 400 });
    Object.defineProperty(td, 'offsetHeight', { value: 40 });
    Object.defineProperty(td, 'offsetLeft', { value: 80 });
    tr.appendChild(td);
    root.appendChild(tr);
    root.appendChild(wrapper);

    scrollBodyToCell({
      tableElement: root,
      rowIndex: 0,
      columnIndex: 0,
      startY: 0,
      isVirtualScrollX: false,
      startX: 0,
      includeScrollTop: true,
      alignCenter: true,
    });

    expect(wrapper.scrollTop).toBe(320);
    expect(wrapper.scrollLeft).toBe(80);

    wrapper.scrollLeft = 240;
    scrollBodyToCell({
      tableElement: root,
      rowIndex: 0,
      columnIndex: 0,
      startY: 0,
      isVirtualScrollX: false,
      startX: 0,
      includeScrollTop: true,
      includeScrollLeft: false,
    });
    expect(wrapper.scrollTop).toBe(400);
    expect(wrapper.scrollLeft).toBe(240);
  });
});

describe('scrollTableTo', () => {
  it('preserves omitted offsets and accepts zero', () => {
    const el = document.createElement('div');
    el.scrollLeft = 20;
    el.scrollTop = 30;
    scrollTableTo(el);
    expect([el.scrollLeft, el.scrollTop]).toEqual([20, 30]);
    scrollTableTo(el, { left: 0 });
    expect([el.scrollLeft, el.scrollTop]).toEqual([0, 30]);
    scrollTableTo(el, { top: 0 });
    expect([el.scrollLeft, el.scrollTop]).toEqual([0, 0]);
  });

  it.each([
    [undefined, 'start'],
    ['center', 'center'],
    ['bottom', 'end'],
  ])('aligns rendered row zero for position %s', (position, block) => {
    const el = document.createElement('div');
    const row = document.createElement('div');
    row.className = 'clarity-xtable--row';
    row.scrollIntoView = vi.fn();
    el.appendChild(row);
    scrollTableTo(el, { index: 0, position });
    expect(row.scrollIntoView).toHaveBeenCalledWith({
      behavior: 'smooth',
      block,
    });
    scrollTableTo(el, { index: 1 });
    expect(row.scrollIntoView).toHaveBeenCalledTimes(1);
  });

  it('ignores an absent container', () => {
    expect(() => scrollTableTo(null, { index: 0 })).not.toThrow();
  });
});

describe('applyRememberedScroll', () => {
  it('writes body offsets and syncs header scrollLeft', () => {
    const body = document.createElement('div');
    const header = document.createElement('div');
    body.scrollTop = 0;
    body.scrollLeft = 0;
    header.scrollLeft = 0;
    applyRememberedScroll(body, header, { top: 80, left: 24 });
    expect([body.scrollTop, body.scrollLeft, header.scrollLeft]).toEqual([
      80, 24, 24,
    ]);
  });

  it('ignores a missing body container', () => {
    const header = document.createElement('div');
    header.scrollLeft = 3;
    expect(() =>
      applyRememberedScroll(null, header, { top: 10, left: 20 }),
    ).not.toThrow();
    expect(header.scrollLeft).toBe(3);
  });
});

describe('createScrollDispatch 隐藏态滚动记忆', () => {
  it('可见滚动更新位置；尺寸归零时不冲掉记忆', () => {
    const updateScrollPosition = vi.fn();
    const onVirtualScroll = vi.fn();
    const emit = vi.fn();
    const { onScroll, readScrollPosition, disposeScroll } =
      createScrollDispatch({
        emit,
        updateScrollPosition,
        onVirtualScroll,
      });

    onScroll({
      scrollTop: 120,
      scrollLeft: 40,
      scrollWidth: 800,
      scrollHeight: 2000,
      clientWidth: 400,
      clientHeight: 300,
    });

    expect(readScrollPosition()).toEqual({ top: 120, left: 40 });
    expect(updateScrollPosition).toHaveBeenCalledTimes(1);
    expect(onVirtualScroll).toHaveBeenCalledTimes(1);

    onScroll({
      scrollTop: 0,
      scrollLeft: 0,
      scrollWidth: 0,
      scrollHeight: 0,
      clientWidth: 0,
      clientHeight: 0,
    });

    expect(readScrollPosition()).toEqual({ top: 120, left: 40 });
    expect(updateScrollPosition).toHaveBeenCalledTimes(1);
    expect(onVirtualScroll).toHaveBeenCalledTimes(1);

    disposeScroll();
  });
});

describe('useTableLifecycle 显示后恢复滚动', () => {
  function dispatch(appState) {
    window.dispatchEvent(
      new CustomEvent('appstate-change', { detail: { appState } }),
    );
  }

  it('aftershow 将记忆位置写回 body / header 并同步窗口', async () => {
    const body = document.createElement('div');
    const header = document.createElement('div');
    Object.defineProperties(body, {
      clientWidth: { configurable: true, get: () => 400 },
      clientHeight: { configurable: true, get: () => 300 },
      scrollWidth: { configurable: true, get: () => 800 },
    });
    body.scrollTop = 0;
    body.scrollLeft = 0;
    header.scrollLeft = 0;

    const bodyWrapperRef = ref(body);
    const headerRef = ref(header);
    const updateScrollPosition = vi.fn();
    const syncScrollPositionFromDom = vi.fn();
    const updateItemsSize = vi.fn();
    const raf = vi
      .spyOn(globalThis, 'requestAnimationFrame')
      .mockImplementation((cb) => {
        cb();
        return 1;
      });

    const wrapper = mount({
      setup() {
        useTableLifecycle({
          props: {},
          bodyWrapperRef,
          headerRef,
          updateScrollPosition,
          syncScrollPositionFromDom,
          updateItemsSize,
          initRowDrag: vi.fn(),
          initColumnDrag: vi.fn(),
          cleanupTable: vi.fn(),
          readScrollPosition: () => ({ top: 160, left: 48 }),
        });
        return () => null;
      },
    });

    updateScrollPosition.mockClear();
    syncScrollPositionFromDom.mockClear();
    updateItemsSize.mockClear();
    body.scrollTop = 0;
    body.scrollLeft = 0;
    header.scrollLeft = 0;

    dispatch('aftershow');
    await nextTick();

    expect(body.scrollTop).toBe(160);
    expect(body.scrollLeft).toBe(48);
    expect(header.scrollLeft).toBe(48);
    expect(updateScrollPosition).toHaveBeenCalled();
    expect(syncScrollPositionFromDom).toHaveBeenCalled();
    expect(updateItemsSize).toHaveBeenCalled();

    raf.mockRestore();
    wrapper.unmount();
  });
});

/**
 * 冲刷一次 microtask 队列（scroll-sync 合并入口）
 * @returns {Promise<void>}
 */
async function flushMicrotask() {
  await Promise.resolve();
}

describe('scroll synchronization', () => {
  let wrapper;
  let header;
  let body;
  let emit;
  let sync;

  beforeEach(() => {
    header = document.createElement('div');
    body = document.createElement('div');
    emit = vi.fn();
    wrapper = mount({
      setup() {
        sync = useScrollSync(ref(header), ref(body), emit);
        return () => null;
      },
    });
  });

  afterEach(() => {
    wrapper.unmount();
  });

  it('does not rewind a moving body when its previous header sync event arrives', async () => {
    body.scrollLeft = 100;
    sync.onBodyScroll({ target: body });
    await flushMicrotask();
    expect(header.scrollLeft).toBe(100);

    body.scrollLeft = 140;
    sync.onHeaderScroll({ target: header });
    expect(body.scrollLeft).toBe(140);

    sync.onBodyScroll({ target: body });
    await flushMicrotask();
    expect(header.scrollLeft).toBe(140);
    expect(emit.mock.lastCall[0].scrollLeft).toBe(140);
  });

  it('aligns the header immediately while coalescing body notifications', async () => {
    body.scrollLeft = 100;
    sync.onBodyScroll({ target: body });
    expect(header.scrollLeft).toBe(100);
    body.scrollLeft = 140;
    sync.onBodyScroll({ target: body });
    expect(header.scrollLeft).toBe(140);
    expect(emit).not.toHaveBeenCalled();
    await flushMicrotask();
    expect(emit).toHaveBeenCalledOnce();
    expect(emit.mock.lastCall[0].scrollLeft).toBe(140);
  });

  it('continues to synchronize genuine header scrolling in both directions', async () => {
    body.scrollLeft = 100;
    sync.onBodyScroll({ target: body });
    await flushMicrotask();
    header.scrollLeft = 60;
    sync.onHeaderScroll({ target: header });
    expect(body.scrollLeft).toBe(60);
    sync.onBodyScroll({ target: body });
    await flushMicrotask();
    header.scrollLeft = 0;
    sync.onHeaderScroll({ target: header });
    expect(body.scrollLeft).toBe(0);
  });

  it('does not emit a queued notification after unmount', async () => {
    body.scrollLeft = 100;
    sync.onBodyScroll({ target: body });
    wrapper.unmount();
    await flushMicrotask();
    expect(emit).not.toHaveBeenCalled();
  });
});
