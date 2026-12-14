import { ref, nextTick, h } from 'vue';
import { mount } from '@vue/test-utils';
import {
  Empty,
  Typography,
  ContextMenu,
  useSharedResizeObserver,
  useResizeObserver,
  useIntersectionObserver,
  measureTextByCanvas,
  getMeasureDom,
  disposeMeasureDom,
  createTextMeasurer,
} from '@claritynexus/shared';

describe('shared runtime', () => {
  it('measures independently with canvas and recovers after disposal or unavailable contexts', () => {
    const contexts = [];
    const getContext = vi
      .spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockImplementation(() => {
        const context = {
          font: '',
          measureText: vi.fn((text) => ({ width: text.length * 3 })),
        };
        contexts.push(context);
        return context;
      });
    const measurer = createTextMeasurer();
    try {
      expect(measurer.measureText('abcd', '12px serif')).toBe(12);
      expect(contexts[0].font).toBe('12px serif');
      measurer.dispose();
      getContext.mockReturnValue(null);
      expect(measurer.measureText('abc')).toBe(24);
      expect(measurer.measureText(null)).toBe(0);
      getContext.mockImplementation(() => {
        throw new Error('no canvas');
      });
      expect(measurer.measureText(123)).toBe(24);
    } finally {
      measurer.dispose();
      getContext.mockRestore();
    }
  });

  it('allows observer registration and cleanup when browser observers are unavailable', () => {
    vi.stubGlobal('ResizeObserver', undefined);
    vi.stubGlobal('IntersectionObserver', undefined);
    const target = ref(document.createElement('div'));
    let intersection;
    const wrapper = mount({
      setup() {
        useResizeObserver(target, vi.fn());
        intersection = useIntersectionObserver();
        return () => h('div');
      },
    });
    try {
      intersection.registerObserver(target.value, vi.fn());
      intersection.unregisterObserver(target.value);
    } finally {
      wrapper.unmount();
      vi.unstubAllGlobals();
    }
  });
  it('shares resize callbacks and removes replaced and unmounted targets', async () => {
    let notify;
    const observe = vi.fn();
    const unobserve = vi.fn();
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback) {
          notify = callback;
        }
        observe = observe;
        unobserve = unobserve;
        disconnect() {}
      },
    );
    const first = document.createElement('div');
    const second = document.createElement('div');
    const target = ref(first);
    const callback = vi.fn();
    const extra = vi.fn();
    let shared;
    const wrapper = mount({
      setup() {
        useResizeObserver(target, callback);
        shared = useSharedResizeObserver();
        return () => h('div');
      },
    });
    try {
      shared.observe(first, extra);
      const entry = { target: first, contentRect: { width: 42 } };
      notify([entry]);
      expect(callback).toHaveBeenCalledWith(entry);
      expect(extra).toHaveBeenCalledWith(entry);
      target.value = second;
      await nextTick();
      expect(unobserve).not.toHaveBeenCalledWith(first);
      shared.unobserve(first, extra);
      expect(unobserve).toHaveBeenCalledWith(first);
      notify([entry]);
      expect(callback).toHaveBeenCalledTimes(1);
      expect(observe).toHaveBeenCalledWith(second);
    } finally {
      wrapper.unmount();
      vi.unstubAllGlobals();
    }
    expect(unobserve).toHaveBeenCalledWith(second);
  });

  it('disconnects intersection observation when the owner unmounts', () => {
    let notify;
    const observe = vi.fn();
    const unobserve = vi.fn();
    const disconnect = vi.fn();
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(callback) {
          notify = callback;
        }
        observe = observe;
        unobserve = unobserve;
        disconnect = disconnect;
      },
    );
    let observer;
    const wrapper = mount({
      setup() {
        observer = useIntersectionObserver();
        return () => h('div');
      },
    });
    const element = document.createElement('div');
    const callback = vi.fn();
    try {
      observer.registerObserver(element, callback);
      const entry = { target: element, isIntersecting: true };
      notify([entry]);
      expect(callback).toHaveBeenCalledWith(entry);
      observer.unregisterObserver(element);
      notify([entry]);
      expect(callback).toHaveBeenCalledTimes(1);
      expect(observe).toHaveBeenCalledWith(element);
      expect(unobserve).toHaveBeenCalledWith(element);
    } finally {
      wrapper.unmount();
      vi.unstubAllGlobals();
    }
    expect(disconnect).toHaveBeenCalledOnce();
  });

  it('falls back to DOM measurement when Canvas is unavailable', () => {
    disposeMeasureDom();
    const context = vi
      .spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockReturnValue(null);
    const container = document.createElement('div');
    Object.defineProperty(container, 'clientHeight', { value: 20 });
    try {
      Object.defineProperty(getMeasureDom(), 'clientHeight', {
        get() {
          return this.textContent.length > 7 ? 40 : 20;
        },
      });
      expect(
        measureTextByCanvas(container, 'Shared text', '', { width: 100 }),
      ).toEqual({ ellipsis: true, content: 'Shar' });
      expect(getMeasureDom().isConnected).toBe(true);
    } finally {
      context.mockRestore();
      disposeMeasureDom();
    }
  });

  it('reuses one measurement element until disposal', () => {
    const element = getMeasureDom();
    expect(getMeasureDom()).toBe(element);
    expect(element.isConnected).toBe(true);
    disposeMeasureDom();
    expect(element.isConnected).toBe(false);
  });

  it('renders shared presentation components without a table host', async () => {
    const empty = mount(Empty, { props: { text: 'No records' } });
    const text = mount(Typography, {
      props: { content: 'Shared text', strong: true, ellipsis: true },
    });
    const onSelect = vi.fn();
    const menu = mount(ContextMenu, {
      props: {
        visible: true,
        items: [
          { key: 'copy', label: 'Copy' },
          { key: 'disabled', label: 'Disabled', disabled: true },
        ],
        onSelect,
      },
    });
    try {
      expect(empty.text()).toContain('No records');
      expect(text.find('strong').text()).toBe('Shared text');
      const buttons = document.querySelectorAll('[role="menuitem"]');
      buttons[0].click();
      await nextTick();
      expect(onSelect).toHaveBeenCalledWith({ key: 'copy', label: 'Copy' });
      expect(buttons[1].disabled).toBe(true);
    } finally {
      empty.unmount();
      text.unmount();
      menu.unmount();
      expect(document.querySelector('[role="menu"]')).toBeNull();
    }
  });
});
