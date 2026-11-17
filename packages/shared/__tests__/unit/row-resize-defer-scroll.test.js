import { shallowRef, h } from 'vue';
import { mount } from '@vue/test-utils';
import { useRowVirtual } from '../../src/hooks/use-virtual-scroll/use-row-virtual';

describe('row resize defers anchor while scrolling', () => {
  let wrapper;
  let api;
  let data;
  let scrollEl;
  let isScrolling;

  afterEach(() => {
    wrapper?.unmount();
    wrapper = null;
  });

  function mountRows() {
    isScrolling = false;
    data = shallowRef(Array.from({ length: 20 }, (_, id) => ({ id })));
    scrollEl = document.createElement('div');
    Object.defineProperty(scrollEl, 'clientHeight', { value: 80 });
    wrapper = mount({
      setup() {
        api = useRowVirtual({
          data,
          getRowKey: (row) => row.id,
          isVirtualScrollY: true,
          itemHeight: 40,
          buffer: 0,
          getScrollEl: () => scrollEl,
          getActualEl: () => null,
          getInnerEl: () => null,
          getIsScrolling: () => isScrolling,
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

  it('does not rewrite scrollTop while isScrolling; flushes after scroll ends', () => {
    mountRows();
    scrollEl.scrollTop = 205;
    isScrolling = true;
    const reapply = vi.fn();
    const el = document.createElement('div');
    el.setAttribute('data-v-index', '1');
    el.getBoundingClientRect = () => ({ height: 70 });
    api.observeRowElement(el);
    api.updateItemsSize(reapply);
    expect(scrollEl.scrollTop).toBe(205);
    expect(reapply).not.toHaveBeenCalled();
    expect(api.rowHeights[1]).toBe(70);

    isScrolling = false;
    api.flushDeferredMeasurements();
    expect(scrollEl.scrollTop).toBe(235);
    expect(reapply).toHaveBeenCalledOnce();
  });

  it('still compensates immediately when not scrolling', () => {
    mountRows();
    scrollEl.scrollTop = 205;
    measure(1, 70);
    expect(scrollEl.scrollTop).toBe(235);
  });
});
