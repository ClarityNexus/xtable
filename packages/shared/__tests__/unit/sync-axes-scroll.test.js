import { ref, effectScope } from 'vue';
import { useSyncAxes } from '../../src/hooks/use-virtual-scroll/use-sync-axes';

describe('useSyncAxes 滚动不重建行高索引', () => {
  it.each(['missing', 'hidden', 'destroyed'])(
    'does not recover viewport geometry for a %s container',
    (state) => {
      const range = vi.fn();
      const columns = vi.fn();
      const sync = useSyncAxes({
        getIsDestroyed: () => state === 'destroyed',
        isVirtualScrollY: true,
        isVirtualScrollX: true,
        rowVirtual: { calcVisibleRowRange: range },
        columnVirtual: { calcVisibleColumnRange: columns },
        visibleEndY: ref(0),
        handleInfiniteScroll: vi.fn(),
        getScrollEl: () =>
          state === 'missing' ? null : { clientHeight: 0, clientWidth: 0 },
      });
      sync.refreshVisibleWindow();
      expect(range).not.toHaveBeenCalled();
      expect(columns).not.toHaveBeenCalled();
      expect(sync.lastScrollSnapshot).toEqual({
        top: 0,
        left: 0,
        height: 0,
        width: 0,
      });
    },
  );

  it('flushes the latest throttled snapshot and load check without another event', () => {
    vi.useFakeTimers();
    const range = vi.fn(() => ({ start: 0, end: 10 }));
    const columns = vi.fn();
    const load = vi.fn();
    const sync = useSyncAxes({
      getIsDestroyed: () => false,
      updateInterval: 100,
      isVirtualScrollY: true,
      isVirtualScrollX: true,
      rowVirtual: {
        startY: ref(0),
        calcVisibleRowRange: range,
        updateTranslateY: vi.fn(),
      },
      columnVirtual: { calcVisibleColumnRange: columns },
      visibleEndY: ref(10),
      handleInfiniteScroll: load,
      getScrollEl: () => null,
    });
    try {
      for (const top of [0, 200, 3600]) {
        sync.onVirtualScroll({
          scrollTop: top,
          scrollLeft: top / 2,
          clientHeight: 400,
          clientWidth: 800,
          scrollHeight: 4000,
        });
      }
      vi.advanceTimersByTime(100);
      expect(range).toHaveBeenLastCalledWith(3600, 400);
      expect(columns).toHaveBeenLastCalledWith(1800, 800);
      expect(load).toHaveBeenLastCalledWith(3600, 4000, 400, false);
      sync.onVirtualScroll({
        scrollTop: 400,
        scrollLeft: 0,
        clientHeight: 400,
        clientWidth: 800,
        scrollHeight: 4000,
      });
      sync.disposeScrollSync();
      const count = range.mock.calls.length;
      vi.advanceTimersByTime(200);
      expect(range).toHaveBeenCalledTimes(count);
    } finally {
      sync.disposeScrollSync();
      vi.useRealTimers();
    }
  });

  it('does not mark programmatic geometry refresh as user scrolling', () => {
    const sync = useSyncAxes({
      getIsDestroyed: () => false,
      isVirtualScrollY: false,
      isVirtualScrollX: false,
      rowVirtual: {},
      columnVirtual: {},
      visibleEndY: ref(0),
      handleInfiniteScroll: vi.fn(),
      getScrollEl: () => null,
    });
    sync.onVirtualScroll(
      {
        scrollTop: 0,
        scrollLeft: 0,
        clientHeight: 400,
        clientWidth: 800,
        scrollHeight: 0,
      },
      { skipInfiniteScroll: true },
    );
    expect(sync.isScrolling.value).toBe(false);
    sync.disposeScrollSync();
  });

  it('invokes onScrollEnd after the scroll-stop threshold', () => {
    vi.useFakeTimers();
    const frames = [];
    vi.spyOn(globalThis, 'requestAnimationFrame').mockImplementation((cb) => {
      frames.push(cb);
      return frames.length;
    });
    const onScrollEnd = vi.fn();
    const sync = useSyncAxes({
      getIsDestroyed: () => false,
      delay: 0,
      isVirtualScrollY: false,
      isVirtualScrollX: false,
      rowVirtual: {},
      columnVirtual: {},
      visibleEndY: ref(0),
      handleInfiniteScroll: vi.fn(),
      getScrollEl: () => null,
      onScrollEnd,
    });
    try {
      sync.onVirtualScroll({
        scrollTop: 80,
        scrollLeft: 0,
        clientHeight: 400,
        clientWidth: 800,
        scrollHeight: 4000,
      });
      expect(sync.isScrolling.value).toBe(true);
      expect(onScrollEnd).not.toHaveBeenCalled();
      expect(frames).toHaveLength(1);
      frames.shift()();
      expect(sync.isScrolling.value).toBe(false);
      expect(onScrollEnd).toHaveBeenCalledOnce();
    } finally {
      sync.disposeScrollSync();
      vi.useRealTimers();
      vi.restoreAllMocks();
    }
  });

  it('多次 onVirtualScroll / refreshVisibleWindow 不调用 initRowFT', () => {
    const initRowFT = vi.fn();
    const calcVisibleRowRange = vi.fn((scrollTop) => ({
      start: Math.floor(scrollTop / 40),
      end: Math.floor(scrollTop / 40) + 10,
    }));
    const updateTranslateY = vi.fn();
    const startY = ref(0);
    const visibleEndY = ref(10);

    const rowVirtual = {
      startY,
      rowFT: {
        n: 100,
        query: () => 4000,
      },
      initRowFT,
      calcVisibleRowRange,
      updateTranslateY,
    };

    const scope = effectScope();
    let sync;

    scope.run(() => {
      sync = useSyncAxes({
        getIsDestroyed: () => false,
        delay: ref(100),
        updateInterval: ref(0),
        isVirtualScrollY: ref(true),
        isVirtualScrollX: ref(false),
        rowVirtual,
        columnVirtual: { calcVisibleColumnRange: vi.fn(), columnFT: { n: 0 } },
        visibleEndY,
        handleInfiniteScroll: vi.fn(),
        getScrollEl: () => null,
      });
    });

    for (let top = 0; top < 1600; top += 80) {
      sync.onVirtualScroll({
        scrollTop: top,
        scrollLeft: 0,
        clientHeight: 400,
        clientWidth: 800,
        scrollHeight: 4000,
      });
    }

    sync.refreshVisibleWindow();
    sync.refreshVisibleWindow();

    expect(initRowFT).not.toHaveBeenCalled();
    expect(calcVisibleRowRange.mock.calls.length).toBeGreaterThan(0);
    expect(updateTranslateY.mock.calls.length).toBeGreaterThan(0);

    scope.stop();
  });
});
