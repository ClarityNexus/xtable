import { ref, effectScope, nextTick } from 'vue';
import { useResizeObserver } from '../../src/hooks/use-resize-observer';

describe('resize observer scope cleanup', () => {
  it('removes only the stopped scope subscription while shared observers remain alive', async () => {
    let deliver;
    const observe = vi.fn();
    const unobserve = vi.fn();
    const disconnect = vi.fn();
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback) {
          deliver = callback;
        }

        observe = observe;
        unobserve = unobserve;
        disconnect = disconnect;
      },
    );
    const first = effectScope();
    const second = effectScope();
    const element = document.createElement('div');
    const target = ref(element);
    const callbackA = vi.fn();
    const callbackB = vi.fn();
    try {
      first.run(() => useResizeObserver(target, callbackA));
      second.run(() => useResizeObserver(target, callbackB));
      await nextTick();
      expect(observe).toHaveBeenCalledTimes(1);
      deliver([{ target: element }]);
      expect(callbackA).toHaveBeenCalledTimes(1);
      expect(callbackB).toHaveBeenCalledTimes(1);
      target.value = document.createElement('div');
      first.stop();
      expect(disconnect).not.toHaveBeenCalled();
      deliver([{ target: element }]);
      expect(callbackA).toHaveBeenCalledTimes(1);
      expect(callbackB).toHaveBeenCalledTimes(2);
      await nextTick();
      second.stop();
      expect(disconnect).toHaveBeenCalledTimes(1);
    } finally {
      first.stop();
      second.stop();
      vi.unstubAllGlobals();
    }
  });
});
