import { reactive, nextTick, h } from 'vue';
import { mount } from '@vue/test-utils';
import { VirtualList } from '@claritynexus/shared';

describe('VirtualList', () => {
  let wrapper;
  let observers;
  let viewportHeight;

  beforeEach(() => {
    viewportHeight = 80;
    observers = [];
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(
      function getHeight() {
        return this.classList.contains('clarity-xtable--virtual-list-viewport')
          ? viewportHeight
          : 0;
      },
    );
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
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  async function mountList(props = {}) {
    wrapper = mount(VirtualList, {
      props: {
        data: Array.from({ length: 100 }, (_, index) => `Item ${index}`),
        itemSize: 20,
        buffer: 0,
        height: 80,
        ...props,
      },
      slots: {
        default: ({ item, index }) => h('span', `${index}: ${item}`),
      },
    });
    await nextTick();
    await nextTick();
    return wrapper.find('.clarity-xtable--virtual-list-viewport');
  }

  it('renders a bounded window with original items and global slot indices', async () => {
    const viewport = await mountList();
    expect(viewport.element.style.height).toBe('80px');
    expect(viewport.element.style.width).toBe('100%');
    expect(
      wrapper.find('.clarity-xtable--virtual-list-spacer').element.style.height,
    ).toBe('2000px');
    expect(
      wrapper.findAll('.clarity-xtable--virtual-list-item').length,
    ).toBeLessThan(10);
    viewport.element.scrollTop = 1000;
    await viewport.trigger('scroll');
    await nextTick();
    expect(wrapper.find('[data-v-index="50"]').text()).toBe('50: Item 50');
    expect(wrapper.find('[data-v-index="0"]').exists()).toBe(false);
    expect(
      wrapper.find('.clarity-xtable--virtual-list-content').element.style
        .position,
    ).toBe('relative');
    expect(
      wrapper.find('.clarity-xtable--virtual-list-content').element.style.top,
    ).toBe('980px');
    expect(
      wrapper.find('.clarity-xtable--virtual-list-content').element.style
        .transform || '',
    ).toBe('');
    expect(
      wrapper.find('.clarity-xtable--virtual-list-content').element.style
        .marginTop || '',
    ).toBe('');
  });

  it('clamps the window when data shrinks and recovers after an empty list', async () => {
    const viewport = await mountList();
    viewport.element.scrollTop = 1800;
    await viewport.trigger('scroll');
    await wrapper.setProps({ data: ['a', 'b', 'c'] });
    await nextTick();
    expect(viewport.element.scrollTop).toBe(0);
    expect(wrapper.findAll('.clarity-xtable--virtual-list-item')).toHaveLength(
      3,
    );
    await wrapper.setProps({ data: [] });
    expect(wrapper.findAll('.clarity-xtable--virtual-list-item')).toHaveLength(
      0,
    );
    expect(
      wrapper.find('.clarity-xtable--virtual-list-spacer').element.style.height,
    ).toBe('0px');
    await wrapper.setProps({
      data: Array.from({ length: 20 }, (_, index) => index),
    });
    await nextTick();
    expect(wrapper.find('[data-v-index="0"]').text()).toBe('0: 0');
    expect(
      wrapper.findAll('.clarity-xtable--virtual-list-item').length,
    ).toBeGreaterThanOrEqual(4);
  });

  it('tracks in-place mutations and same-length replacements', async () => {
    const data = reactive(['a', 'b']);
    await mountList({ data });
    data.push('c');
    await nextTick();
    await nextTick();
    expect(
      wrapper.find('.clarity-xtable--virtual-list-spacer').element.style.height,
    ).toBe('60px');
    expect(wrapper.find('[data-v-index="2"]').text()).toBe('2: c');
    await wrapper.setProps({ data: ['x', 'y', 'z'] });
    await nextTick();
    expect(wrapper.find('[data-v-index="2"]').text()).toBe('2: z');
  });

  it('updates item sizes, refreshes on resize and exposes scroll and reset methods', async () => {
    const viewport = await mountList();
    wrapper.vm.scrollToItem(50, 'start');
    await nextTick();
    expect(viewport.element.scrollTop).toBe(1000);
    await wrapper.setProps({ itemSize: 40, height: '160px', width: 200 });
    expect(
      wrapper.find('.clarity-xtable--virtual-list-spacer').element.style.height,
    ).toBe('4000px');
    expect(
      wrapper.find('.clarity-xtable--virtual-list-item').element.style.height,
    ).toBe('40px');
    expect(viewport.element.style.height).toBe('160px');
    expect(viewport.element.style.width).toBe('200px');
    wrapper.vm.reset();
    await nextTick();
    await nextTick();
    expect(viewport.element.scrollTop).toBe(0);
    const count = wrapper.findAll('.clarity-xtable--virtual-list-item').length;
    viewportHeight = 240;
    const observer = observers.find((entry) =>
      entry.observe.mock.calls.some(([el]) => el === viewport.element),
    );
    observer.notify([{ target: viewport.element }]);
    await nextTick();
    expect(
      wrapper.findAll('.clarity-xtable--virtual-list-item').length,
    ).toBeGreaterThan(count);
    wrapper.unmount();
    wrapper = null;
    expect(
      observers.every((entry) => entry.disconnect.mock.calls.length === 1),
    ).toBe(true);
  });
  it('clamps offsets and indices and supports all item alignments', async () => {
    const viewport = await mountList({ initScrollOffset: 400 });
    expect(viewport.element.scrollTop).toBe(400);
    wrapper.vm.scrollTo(500);
    expect(viewport.element.scrollTop).toBe(500);
    wrapper.vm.scrollToItem(26);
    expect(viewport.element.scrollTop).toBe(500);
    wrapper.vm.scrollToItem(30, 'end');
    expect(viewport.element.scrollTop).toBe(540);
    wrapper.vm.scrollToItem(30, 'center');
    expect(viewport.element.scrollTop).toBe(570);
    wrapper.vm.scrollToItem(60, 'smart');
    expect(viewport.element.scrollTop).toBe(1170);
    wrapper.vm.scrollToItem(1000, 'start');
    expect(viewport.element.scrollTop).toBe(1920);
    wrapper.vm.scrollTo(-100);
    expect(viewport.element.scrollTop).toBe(0);
    wrapper.vm.scrollTo(NaN);
    wrapper.vm.scrollToItem(Infinity);
    expect(viewport.element.scrollTop).toBe(0);
  });

  it('keeps final items visible when item heights shrink without a scroll event', async () => {
    const viewport = await mountList();
    wrapper.vm.scrollTo(1920);
    await nextTick();
    await wrapper.setProps({ itemSize: 10 });
    await nextTick();
    expect(viewport.element.scrollTop).toBe(920);
    expect(wrapper.find('[data-v-index="99"]').exists()).toBe(true);
  });

  it('preserves position on in-place append and updates visible item replacements', async () => {
    const data = reactive(Array.from({ length: 100 }, (_, index) => index));
    const viewport = await mountList({ data });
    wrapper.vm.scrollTo(1000);
    await nextTick();
    data.push(100);
    await nextTick();
    await nextTick();
    expect(viewport.element.scrollTop).toBe(1000);
    data[50] = 'replacement';
    await nextTick();
    expect(wrapper.find('[data-v-index="50"]').text()).toBe('50: replacement');
    expect(
      wrapper.find('.clarity-xtable--virtual-list-spacer').element.style.height,
    ).toBe('2020px');
  });

  it('emits range, scroll and edge notifications without duplicate scroll events', async () => {
    const viewport = await mountList();
    expect(wrapper.emitted('item-rendered').at(-1)[0]).toMatchObject({
      visibleStart: 0,
      visibleEnd: 3,
    });
    expect(wrapper.emitted('end-reached')).toBeUndefined();
    wrapper.vm.scrollTo(1920);
    await nextTick();
    expect(wrapper.emitted('scroll').at(-1)[0]).toEqual({
      scrollOffset: 1920,
      scrollDirection: 'forward',
      updateRequested: true,
    });
    expect(wrapper.emitted('end-reached')).toEqual([['bottom']]);
    const count = wrapper.emitted('scroll').length;
    await viewport.trigger('scroll');
    await nextTick();
    expect(wrapper.emitted('scroll')).toHaveLength(count);
    viewport.element.scrollTop = 0;
    await viewport.trigger('scroll');
    await nextTick();
    expect(wrapper.emitted('scroll').at(-1)[0]).toMatchObject({
      scrollDirection: 'backward',
      updateRequested: false,
    });
    expect(wrapper.emitted('end-reached')).toEqual([['bottom'], ['top']]);
  });

  it('does not emit an edge event for an initial offset beyond the end', async () => {
    const viewport = await mountList({ initScrollOffset: 10000 });
    expect(viewport.element.scrollTop).toBe(1920);
    expect(wrapper.emitted('end-reached')).toBeUndefined();
    expect(wrapper.find('[data-v-index="99"]').exists()).toBe(true);
  });

  it('reports resized visible ranges and handles empty-list positioning', async () => {
    const viewport = await mountList();
    viewportHeight = 160;
    const observer = observers.find((entry) =>
      entry.observe.mock.calls.some(([el]) => el === viewport.element),
    );
    observer.notify([{ target: viewport.element }]);
    await nextTick();
    expect(wrapper.emitted('item-rendered').at(-1)[0]).toMatchObject({
      visibleStart: 0,
      visibleEnd: 7,
    });
    await wrapper.setProps({ data: [] });
    await nextTick();
    wrapper.vm.scrollToItem(10, 'center');
    wrapper.vm.scrollTo(500);
    expect(viewport.element.scrollTop).toBe(0);
    expect(wrapper.emitted('item-rendered').at(-1)[0]).toEqual({
      start: 0,
      end: -1,
      visibleStart: 0,
      visibleEnd: -1,
    });
  });
});
