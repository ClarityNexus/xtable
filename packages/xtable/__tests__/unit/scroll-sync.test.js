import { ref } from 'vue';
import { mount } from '@vue/test-utils';
import { useScrollSync } from '../../src/hooks/use-scroll-sync';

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
