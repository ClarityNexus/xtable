import { shallowRef, h } from 'vue';
import { mount } from '@vue/test-utils';
import { useRowVirtual } from '../../src/hooks/use-virtual-scroll/use-row-virtual';

describe('row height index rebuilding', () => {
  let wrapper;
  let api;
  let data;
  let readClientHeight;
  let scrollEl;

  afterEach(() => {
    wrapper?.unmount();
    wrapper = null;
  });

  function mountRows(
    rows,
    getRowKey,
    skipUniformRowKeys = false,
    estimateStrategy = 'fixed',
  ) {
    data = shallowRef(rows);
    readClientHeight = vi.fn(() => 80);
    scrollEl = document.createElement('div');
    Object.defineProperty(scrollEl, 'clientHeight', { get: readClientHeight });
    wrapper = mount({
      setup() {
        api = useRowVirtual({
          data,
          getRowKey,
          skipUniformRowKeys,
          estimateStrategy,
          isVirtualScrollY: true,
          itemHeight: 40,
          buffer: 0,
          getScrollEl: () => scrollEl,
          getActualEl: () => null,
          getInnerEl: () => null,
        });
        api.initRowFT();
        return () => h('div');
      },
    });
  }

  function measure(index, height) {
    const el = document.createElement('div');
    el.setAttribute('data-v-index', String(index));
    el.getBoundingClientRect = () => ({ height });
    api.observeRowElement(el);
    api.updateItemsSize(() => {});
    api.unobserveRowElement(el);
  }

  it('preserves the visible row and its inner offset when rows above resize', () => {
    mountRows(
      Array.from({ length: 20 }, (_, id) => ({ id })),
      (row) => row.id,
    );
    scrollEl.scrollTop = 205;
    measure(1, 70);
    expect(scrollEl.scrollTop).toBe(235);
    measure(6, 90);
    expect(scrollEl.scrollTop).toBe(235);
    measure(1, 0);
    expect(api.rowHeights[1]).toBe(70);
    expect(scrollEl.scrollTop).toBe(235);
  });

  it('uses border-box observer measurements and ignores hidden zero sizes', () => {
    let callback;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(onResize) {
          callback = onResize;
        }
        observe() {}
        disconnect() {}
      },
    );
    try {
      mountRows([{ id: 'a' }], (row) => row.id);
      api.attachRowResizeObserver(() => {});
      const target = document.createElement('div');
      target.setAttribute('data-v-index', '0');
      callback([
        {
          target,
          contentRect: { height: 40 },
          borderBoxSize: [{ blockSize: 60 }],
        },
      ]);
      expect(api.rowHeights[0]).toBe(60);
      callback([
        {
          target,
          contentRect: { height: 0 },
          borderBoxSize: [{ blockSize: 0 }],
        },
      ]);
      expect(api.rowHeights[0]).toBe(60);
      target.getBoundingClientRect = () => ({ height: 75 });
      callback([{ target, contentRect: { height: 50 } }]);
      expect(api.rowHeights[0]).toBe(75);
    } finally {
      wrapper?.unmount();
      wrapper = null;
      vi.unstubAllGlobals();
    }
  });

  it('defers anchor writes until touch momentum settles and cancels on unmount', () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    try {
      mountRows(
        Array.from({ length: 20 }, (_, id) => ({ id })),
        (row) => row.id,
      );
      api.attachRowResizeObserver(() => {});
      scrollEl.scrollTop = 205;
      scrollEl.dispatchEvent(new Event('touchstart'));
      measure(1, 70);
      expect(scrollEl.scrollTop).toBe(205);
      scrollEl.dispatchEvent(new Event('touchend'));
      vi.advanceTimersByTime(100);
      scrollEl.scrollTop = 245;
      scrollEl.dispatchEvent(new Event('scroll'));
      vi.advanceTimersByTime(149);
      expect(scrollEl.scrollTop).toBe(245);
      vi.advanceTimersByTime(1);
      expect(scrollEl.scrollTop).toBe(275);
      scrollEl.dispatchEvent(new Event('touchstart'));
      measure(1, 90);
      scrollEl.dispatchEvent(new Event('touchend'));
      wrapper.unmount();
      wrapper = null;
      vi.advanceTimersByTime(200);
      expect(scrollEl.scrollTop).toBe(275);
    } finally {
      wrapper?.unmount();
      wrapper = null;
      vi.useRealTimers();
      vi.unstubAllGlobals();
    }
  });

  it('retains variable-height lookup after reordering cached measurements', () => {
    mountRows(
      [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }],
      (row) => row.id,
    );
    measure(0, 200);
    data.value = [{ id: 'b' }, { id: 'a' }, { id: 'c' }, { id: 'd' }];
    api.initRowFT();
    expect(api.rowHeights).toEqual([40, 200, 40, 40]);
    expect(api.calcVisibleRowRange(160, 20).start).toBe(0);
  });

  it('bounds variable-height overscan by pixels despite an old tiny measurement', () => {
    mountRows(
      Array.from({ length: 100 }, (_, id) => ({ id })),
      (row) => row.id,
    );
    for (let i = 0; i < 100; i += 1) measure(i, i === 0 ? 1 : 100);
    const range = api.calcVisibleRowRange(4001, 80);
    expect(range.end - range.start).toBeLessThanOrEqual(4);
    expect(range.start).toBeLessThanOrEqual(41);
    expect(range.end).toBeGreaterThan(41);
    expect(api.calcVisibleRowRange(100000, 80).start).toBeLessThan(100);
  });

  it('calls every business key callback with an empty cache and reads replacement data live', () => {
    const rows = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    const replacement = [{ id: 'x' }, { id: 'y' }, { id: 'z' }];
    const getRowKey = vi.fn((row) => {
      if (row === rows[0]) data.value = replacement;
      return row.id;
    });
    mountRows(rows, getRowKey);
    expect(getRowKey.mock.calls.map(([row]) => row.id)).toEqual([
      'a',
      'y',
      'z',
    ]);
    expect(api.rowHeights).toEqual([40, 40, 40]);
    getRowKey.mockClear();
    api.initRowFT();
    expect(getRowKey.mock.calls.map(([row]) => row.id)).toEqual([
      'x',
      'y',
      'z',
    ]);
  });

  it('reuses keyed measurements after reorder, replacement and duplicate keys', () => {
    mountRows([{ id: 'a' }, { id: 'b' }, { id: 'c' }], (row) => row.id);
    const heights = api.rowHeights;
    measure(0, 70);
    measure(1, 25);
    data.value = [{ id: 'c' }, { id: 'b' }, { id: 'a' }, { id: 'a' }];
    api.initRowFT();
    expect(api.rowHeights).toBe(heights);
    expect(heights).toEqual([40, 25, 70, 70]);
    expect(api.rowFT.query(4)).toBe(205);
    measure(3, 90);
    api.initRowFT();
    expect(heights).toEqual([40, 25, 90, 90]);
    expect(api.rowFT.query(4)).toBe(245);
  });

  it('skips opted-in built-in keys only while cached heights match the estimate', () => {
    const getRowKey = vi.fn((row) => row.id);
    mountRows([{ id: 'a' }, { id: 'b' }], getRowKey, true);
    expect(getRowKey).not.toHaveBeenCalled();
    measure(0, 40);
    getRowKey.mockClear();
    data.value = [{ id: 'b' }, { id: 'a' }, { id: 'c' }];
    api.initRowFT();
    expect(getRowKey).not.toHaveBeenCalled();
    expect(api.rowFT.query(3)).toBe(120);
    measure(1, 70);
    getRowKey.mockClear();
    data.value = [{ id: 'a' }, { id: 'b' }];
    api.initRowFT();
    expect(getRowKey).toHaveBeenCalledTimes(2);
    expect(api.rowHeights).toEqual([70, 40]);
    api.resetEstimateState();
    getRowKey.mockClear();
    api.initRowFT();
    expect(getRowKey).not.toHaveBeenCalled();
    expect(api.rowHeights).toEqual([40, 40]);
  });

  it('preserves valid heights equal to the estimate and resets keyed caches', () => {
    mountRows([{ id: 'a' }, { id: 'b' }], (row) => row.id);
    measure(0, 40);
    measure(1, 70);
    data.value = [{ id: 'b' }, { id: 'a' }];
    api.initRowFT();
    expect(api.rowHeights).toEqual([70, 40]);
    api.resetEstimateState();
    api.initRowFT();
    expect(api.rowHeights).toEqual([40, 40]);
  });

  it('trims the uniform cache after the viewport capacity shrinks', () => {
    const getRowKey = vi.fn((row) => row.id);
    mountRows(
      Array.from({ length: 202 }, (_, id) => ({ id })),
      getRowKey,
      true,
    );
    readClientHeight.mockReturnValue(2000);
    for (let index = 0; index < 202; index += 1) measure(index, 40);
    readClientHeight.mockReturnValue(80);
    readClientHeight.mockClear();
    api.initRowFT();
    expect(readClientHeight).toHaveBeenCalledOnce();
    measure(2, 60);
    getRowKey.mockClear();
    api.initRowFT();
    expect(getRowKey).toHaveBeenCalledTimes(202);
    expect(api.rowHeights.slice(0, 3)).toEqual([40, 40, 60]);
  });

  it.each(['firstMeasured', 'average'])(
    'retains keyed measurements when the estimate strategy is %s',
    (strategy) => {
      const getRowKey = vi.fn((row) => row.id);
      mountRows([{ id: 'a' }, { id: 'b' }], getRowKey, true, strategy);
      expect(getRowKey).toHaveBeenCalledTimes(2);
      measure(0, 40);
      getRowKey.mockClear();
      data.value = [{ id: 'b' }, { id: 'a' }, { id: 'c' }];
      api.initRowFT();
      expect(getRowKey).toHaveBeenCalledTimes(3);
      expect(api.rowHeights).toEqual([40, 40, 40]);
      measure(1, 70);
      data.value = [{ id: 'a' }, { id: 'b' }];
      api.initRowFT();
      expect(api.rowHeights).toEqual([70, 40]);
    },
  );

  it('retains index measurements without keys through growth and drops them on shrink', () => {
    mountRows([{}, {}, {}]);
    const heights = api.rowHeights;
    measure(1, 65);
    data.value = [{}, {}, {}, {}];
    api.initRowFT();
    expect(heights).toEqual([40, 65, 40, 40]);
    data.value = [{}];
    api.initRowFT();
    data.value = [{}, {}, {}];
    api.initRowFT();
    expect(api.rowHeights).toBe(heights);
    expect(heights).toEqual([40, 40, 40]);
    expect(api.rowFT.query(3)).toBe(120);
    data.value = [];
    api.initRowFT();
    expect(heights).toEqual([]);
    expect(api.rowFT.n).toBe(0);
  });

  it('evicts farthest-from-viewport keyed measurements at the bounded cache limit', () => {
    mountRows(
      Array.from({ length: 202 }, (_, id) => ({ id })),
      (row) => row.id,
    );
    for (let index = 0; index < 202; index += 1) measure(index, 60);
    api.initRowFT();
    expect(api.rowHeights.slice(0, 3)).toEqual([60, 60, 60]);
    expect(api.rowHeights[200]).toBe(40);
    expect(api.rowHeights[201]).toBe(40);
    expect(api.rowFT.query(202)).toBe(12080);
  });

  it('trims farthest-from-viewport keyed measurements after a manual measurement batch', () => {
    mountRows(
      Array.from({ length: 202 }, (_, id) => ({ id })),
      (row) => row.id,
    );
    const nodes = Array.from({ length: 202 }, (_, index) => {
      const el = document.createElement('div');
      el.setAttribute('data-v-index', String(index));
      el.getBoundingClientRect = () => ({ height: 60 });
      api.observeRowElement(el);
      return el;
    });
    readClientHeight.mockClear();
    api.updateItemsSize(() => {});
    expect(readClientHeight).toHaveBeenCalledOnce();
    nodes.forEach(api.unobserveRowElement);
    api.initRowFT();
    expect(api.rowHeights.slice(0, 3)).toEqual([60, 60, 60]);
    expect(api.rowHeights[200]).toBe(40);
    expect(api.rowHeights[201]).toBe(40);
    expect(api.rowFT.query(202)).toBe(12080);
  });

  it('updates eviction priority when the viewport moves away from the first rows', () => {
    mountRows(
      Array.from({ length: 202 }, (_, id) => ({ id })),
      (row) => row.id,
    );
    readClientHeight.mockReturnValue(2000);
    for (let index = 0; index < 202; index += 1) measure(index, 60);
    readClientHeight.mockReturnValue(80);
    scrollEl.scrollTop = 12000;
    api.initRowFT();
    api.initRowFT();
    expect(api.rowHeights.slice(0, 3)).toEqual([40, 40, 60]);
    expect(api.rowHeights.slice(200)).toEqual([60, 60]);
  });

  it('trims farthest-from-viewport keyed measurements for a ResizeObserver batch', () => {
    let callback;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(onResize) {
          callback = onResize;
        }
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    try {
      mountRows(
        Array.from({ length: 202 }, (_, id) => ({ id })),
        (row) => row.id,
      );
      api.attachRowResizeObserver(() => {});
      const entries = Array.from({ length: 202 }, (_, index) => {
        const target = document.createElement('div');
        target.setAttribute('data-v-index', String(index));
        return { target, borderBoxSize: [{ blockSize: 60 }] };
      });
      readClientHeight.mockClear();
      callback(entries);
      expect(readClientHeight).toHaveBeenCalledOnce();
      api.initRowFT();
      expect(api.rowHeights.slice(0, 3)).toEqual([60, 60, 60]);
      expect(api.rowHeights[200]).toBe(40);
      expect(api.rowHeights[201]).toBe(40);
      expect(api.rowFT.query(202)).toBe(12080);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it.each(['manual', 'observer'])(
    'evicts farthest-from-viewport keys and retains near-viewport measurements within a %s batch',
    (mode) => {
      let callback;
      vi.stubGlobal(
        'ResizeObserver',
        class {
          constructor(onResize) {
            callback = onResize;
          }
          observe() {}
          unobserve() {}
          disconnect() {}
        },
      );
      try {
        const rows = Array.from({ length: 201 }, (_, id) => ({ id }));
        rows.push({ id: 0 });
        mountRows(rows, (row) => row.id);
        api.attachRowResizeObserver(() => {});
        const entries = rows.map((_, index) => {
          const target = document.createElement('div');
          const height = index === 201 ? 90 : 60;
          target.setAttribute('data-v-index', String(index));
          target.getBoundingClientRect = () => ({ height });
          api.observeRowElement(target);
          return { target, borderBoxSize: [{ blockSize: height }] };
        });
        if (mode === 'manual') api.updateItemsSize(() => {});
        else callback(entries);
        api.initRowFT();
        expect(api.rowHeights[0]).toBe(40);
        expect(api.rowHeights[1]).toBe(60);
        expect(api.rowHeights[201]).toBe(40);
      } finally {
        wrapper?.unmount();
        wrapper = null;
        vi.unstubAllGlobals();
      }
    },
  );
});
