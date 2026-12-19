import { ref, effectScope, nextTick, h } from 'vue';
import { mount } from '@vue/test-utils';
import { useVirtualScroll, useInfiniteScroll } from '@claritynexus/shared';

describe('shared virtual scrolling without a table host', () => {
  let wrapper;
  let api;
  let observers;
  let frames;
  let nextFrameId;
  let data;

  beforeEach(() => {
    vi.useFakeTimers();
    observers = [];
    frames = new Map();
    nextFrameId = 0;
    vi.stubGlobal('requestAnimationFrame', (callback) => {
      nextFrameId += 1;
      frames.set(nextFrameId, callback);
      return nextFrameId;
    });
    vi.stubGlobal('cancelAnimationFrame', (id) => frames.delete(id));
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback) {
          this.notify = callback;
          observers.push(this);
        }
        observe = vi.fn();
        unobserve = vi.fn();
        disconnect = vi.fn();
      },
    );
  });

  afterEach(() => {
    wrapper?.unmount();
    wrapper = null;
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  function mountList() {
    wrapper = mount({
      setup() {
        const wrapperRef = ref(null);
        data = ref(Array.from({ length: 100 }, (_, index) => index));
        api = useVirtualScroll({
          wrapperRef,
          data,
          isVirtualScrollY: true,
          isVirtualScrollX: true,
          virtualColumnWidths: ref([20, 30, 40, 50]),
          buffer: 0,
          scrollContainer: '.list-viewport',
          actualContainer: '.list-spacer',
          translateContainer: '.list-content',
        });
        function setViewport(el) {
          if (!el) return;
          Object.defineProperties(el, {
            clientHeight: { configurable: true, value: 80 },
            clientWidth: { configurable: true, value: 35 },
            scrollHeight: { configurable: true, value: 4000 },
          });
        }
        return () =>
          h('section', { ref: wrapperRef }, [
            h('div', { class: 'list-viewport', ref: setViewport }, [
              h('div', { class: 'list-spacer' }, [
                h('div', { class: 'list-content' }, [
                  h('div', { 'data-v-index': 5 }, 'Item'),
                ]),
              ]),
            ]),
          ]);
      },
    });
  }

  it('uses generic defaults and explicit DOM selectors for both axes', async () => {
    mountList();
    expect(api.endX.value).toBeGreaterThan(0);
    await nextTick();
    expect(wrapper.find('.list-spacer').element.style.height).toBe('4000px');
    expect(api.totalColumnWidth.value).toBe(140);
    expect(api.startX.value).toBe(0);
    expect(api.endX.value).toBe(2);
    api.scrollY(10);
    api.syncScrollPositionFromDom();
    vi.advanceTimersByTime(300);
    expect(wrapper.find('.list-viewport').element.scrollTop).toBe(400);
    expect(api.startY.value).toBe(9);
    expect(api.list.value).toEqual([9, 10, 11, 12]);
    expect(wrapper.find('.list-content').element.style.position).toBe(
      'relative',
    );
    expect(wrapper.find('.list-content').element.style.top).toBe('360px');
    expect(wrapper.find('.list-content').element.style.transform || '').toBe(
      '',
    );
    expect(wrapper.find('.list-content').element.style.marginTop || '').toBe(
      '',
    );
    api.onVirtualScroll({
      scrollTop: 400,
      scrollLeft: 51,
      clientHeight: 80,
      clientWidth: 35,
      scrollHeight: 4000,
    });
    expect(api.startX.value).toBe(2);
    expect(api.endX.value).toBe(3);
    expect(api.getColumnLeft(2)).toBe(50);
  });

  it('recovers both windows after empty data without a scroll or resize event', async () => {
    mountList();
    await nextTick();
    vi.advanceTimersByTime(300);
    const viewport = wrapper.find('.list-viewport').element;
    viewport.scrollTop = 400;
    viewport.scrollLeft = 51;
    api.syncScrollPositionFromDom();
    data.value = [];
    await nextTick();
    expect(api.list.value).toEqual([]);
    expect(viewport.scrollTop).toBe(0);
    expect(viewport.scrollLeft).toBe(0);
    data.value = Array.from({ length: 100 }, (_, index) => index);
    await nextTick();
    await nextTick();
    expect(api.list.value).toEqual([0, 1, 2]);
    expect(api.startX.value).toBe(0);
    expect(api.endX.value).toBe(2);
    expect(api.isScrolling.value).toBe(false);
  });

  it('observes explicitly registered div items and applies measured heights', async () => {
    mountList();
    await nextTick();
    const row = wrapper.find('[data-v-index]').element;
    api.observeRowElement(row);
    expect(observers[0].observe).toHaveBeenCalledWith(row, {
      box: 'border-box',
    });
    observers[0].notify([{ target: row, borderBoxSize: [{ blockSize: 70 }] }]);
    const pending = [...frames.values()];
    frames.clear();
    pending.forEach((callback) => callback());
    expect(wrapper.find('.list-spacer').element.style.height).toBe('4030px');
    api.unobserveRowElement(row);
    expect(observers[0].unobserve).toHaveBeenCalledWith(row);
  });

  it('cancels pending measurements, scrolling frames and fallback on unmount', async () => {
    mountList();
    await nextTick();
    const row = wrapper.find('[data-v-index]').element;
    const spacer = wrapper.find('.list-spacer').element;
    api.observeRowElement(row);
    observers[0].notify([{ target: row, borderBoxSize: [{ blockSize: 70 }] }]);
    api.onVirtualScroll({
      scrollTop: 40,
      scrollLeft: 0,
      clientHeight: 80,
      clientWidth: 35,
      scrollHeight: 4000,
    });
    expect(frames.size).toBe(2);
    expect(vi.getTimerCount()).toBe(1);
    wrapper.unmount();
    wrapper = null;
    expect(observers[0].disconnect).toHaveBeenCalledOnce();
    expect(frames.size).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
    observers[0].notify([{ target: row, borderBoxSize: [{ blockSize: 90 }] }]);
    vi.advanceTimersByTime(300);
    expect(frames.size).toBe(0);
    expect(api.isVirtualized.value).toBe(false);
    expect(spacer.style.height).toBe('4000px');
  });

  it('does not create observers or timers after an immediate unmount', async () => {
    mountList();
    wrapper.unmount();
    wrapper = null;
    await nextTick();
    expect(observers).toHaveLength(0);
    expect(frames.size).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
    expect(api.isVirtualized.value).toBe(false);
  });
});

describe('shared infinite scrolling', () => {
  it('guards duplicate loads, internal refreshes and disabled loading', async () => {
    const scope = effectScope();
    const disabled = ref(false);
    const onLoadMore = vi.fn();
    let api;
    scope.run(() => {
      api = useInfiniteScroll({
        infiniteScroll: true,
        infiniteDistance: 20,
        infiniteDisabled: disabled,
        onLoadMore,
      });
    });
    try {
      api.handleInfiniteScroll(80, 200, 100, true);
      expect(onLoadMore).not.toHaveBeenCalled();
      api.handleInfiniteScroll(80, 200, 100, false);
      api.handleInfiniteScroll(100, 200, 100, false);
      expect(onLoadMore).toHaveBeenCalledOnce();
      expect(api.isLoadingMore.value).toBe(true);
      disabled.value = true;
      await nextTick();
      expect(api.isLoadingMore.value).toBe(false);
      api.handleInfiniteScroll(100, 200, 100, false);
      expect(onLoadMore).toHaveBeenCalledOnce();
    } finally {
      scope.stop();
    }
  });
});
