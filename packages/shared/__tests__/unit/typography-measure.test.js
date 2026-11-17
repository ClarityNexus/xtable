import { nextTick } from 'vue';
import { mount } from '@vue/test-utils';
import Typography from '../../src/components/typography.jsx';
import * as measureUtils from '../../src/utils/measure';

describe('typography measure mode follows parent width', () => {
  /** @type {Array<(time: number) => void>} */
  let rafQueue;

  /** @type {(entries: Array<{ target: Element, contentRect: { width: number, height: number } }>) => void} */
  let deliverResize;

  /** @type {ReturnType<typeof vi.fn>} */
  let observe;

  beforeEach(() => {
    rafQueue = [];
    observe = vi.fn();
    vi.stubGlobal('requestAnimationFrame', (callback) => {
      rafQueue.push(callback);

      return rafQueue.length;
    });
    vi.stubGlobal('cancelAnimationFrame', (id) => {
      rafQueue[id - 1] = null;
    });
    vi.stubGlobal(
      'ResizeObserver',
      class {
        /**
         * @param {(entries: Array<{ target: Element, contentRect: { width: number, height: number } }>) => void} callback
         */
        constructor(callback) {
          deliverResize = callback;
        }

        observe = observe;

        unobserve() {}

        disconnect() {}
      },
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('observes the parent container instead of the text node', async () => {
    const wrapper = mount(Typography, {
      props: {
        content: '超长名称-含完整规格型号及详细描述信息',
        ellipsis: { rows: 1, suffixCount: 4 },
      },
    });

    try {
      await nextTick();
      expect(observe).toHaveBeenCalledWith(wrapper.element.parentElement);
      expect(observe).not.toHaveBeenCalledWith(wrapper.element);
      expect(wrapper.classes()).not.toContain(
        'clarity-typography-ellipsis-measure',
      );
    } finally {
      wrapper.unmount();
    }
  });

  it('coalesces parent resize notifications and remasures with the latest width', async () => {
    const measureSpy = vi
      .spyOn(measureUtils, 'measureTextByCanvas')
      .mockImplementation((_el, text) => ({
        ellipsis: true,
        content: text.slice(0, 4),
      }));

    const wrapper = mount(Typography, {
      props: {
        content: '产品名称超长文本用于测量截断',
        ellipsis: { rows: 1, suffixCount: 2 },
      },
    });

    try {
      await nextTick();
      const parent = wrapper.element.parentElement;

      deliverResize([
        { target: parent, contentRect: { width: 120, height: 22 } },
      ]);
      deliverResize([
        { target: parent, contentRect: { width: 80, height: 22 } },
      ]);
      deliverResize([
        { target: parent, contentRect: { width: 64, height: 22 } },
      ]);

      expect(rafQueue.filter(Boolean)).toHaveLength(1);
      rafQueue[0]?.(0);
      await nextTick();

      expect(measureSpy).toHaveBeenCalled();
      const lastCall = measureSpy.mock.calls.at(-1);
      expect(lastCall?.[3]).toEqual({ width: 64, height: 22 });
    } finally {
      wrapper.unmount();
    }
  });
});
