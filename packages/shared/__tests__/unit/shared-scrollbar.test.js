import { ref, nextTick } from 'vue';
import { mount } from '@vue/test-utils';
import { Scrollbar } from '@claritynexus/shared';

function createContainer() {
  const element = document.createElement('div');
  element.innerHTML = '<section class="content"></section>';
  Object.defineProperties(element, {
    clientHeight: { value: 100 },
    clientWidth: { value: 200 },
    scrollHeight: { value: 1000 },
    scrollWidth: { value: 1000 },
  });
  return element;
}

describe('shared scrollbar', () => {
  it('observes generic content, synchronizes scroll and supports drag and track clicks', async () => {
    const element = createContainer();
    const wrapper = mount(Scrollbar, {
      props: { containerRef: ref(element), contentSelectors: ['.content'] },
    });
    try {
      await nextTick();
      await nextTick();
      const thumb = wrapper.find('.clarity-xtable--scrollbar-v-thumb');
      expect(thumb.element.style.height).toBe('20px');
      element.scrollTop = 450;
      element.dispatchEvent(new Event('scroll'));
      await new Promise((resolve) => {
        requestAnimationFrame(resolve);
      });
      await nextTick();
      expect(thumb.element.style.top).toBe('36px');
      await thumb.trigger('mousedown', { clientY: 0 });
      expect(thumb.classes()).toContain(
        'clarity-xtable--scrollbar-v-thumb-dragging',
      );
      document.dispatchEvent(new MouseEvent('mousemove', { clientY: 36 }));
      expect(element.scrollTop).toBe(900);
      document.dispatchEvent(new MouseEvent('mouseup'));
      await nextTick();
      expect(thumb.classes()).not.toContain(
        'clarity-xtable--scrollbar-v-thumb-dragging',
      );
      const track = wrapper.find('.clarity-xtable--scrollbar-h-track');
      vi.spyOn(track.element, 'getBoundingClientRect').mockReturnValue({
        left: 0,
        width: 192,
      });
      await track.trigger('mousedown', { clientX: 96 });
      expect(element.scrollLeft).toBeCloseTo(400);
      await wrapper.setProps({ reverseHorizontalScrollbar: true });
      expect(track.element.style.top).toBe('0px');
      expect(
        wrapper.find('.clarity-xtable--scrollbar-v-track').element.style.top,
      ).toBe('8px');
    } finally {
      wrapper.unmount();
    }
  });

  it('removes old container listeners and stops dragging when replaced or unmounted', async () => {
    const first = createContainer();
    const second = createContainer();
    const firstRemove = vi.spyOn(first, 'removeEventListener');
    const secondRemove = vi.spyOn(second, 'removeEventListener');
    const target = ref(first);
    const wrapper = mount(Scrollbar, { props: { containerRef: target } });
    await nextTick();
    await nextTick();
    await wrapper
      .find('.clarity-xtable--scrollbar-v-thumb')
      .trigger('mousedown', { clientY: 0 });
    target.value = second;
    await nextTick();
    await nextTick();
    expect(firstRemove).toHaveBeenCalledWith('scroll', expect.any(Function));
    document.dispatchEvent(new MouseEvent('mousemove', { clientY: 50 }));
    expect(second.scrollTop).toBe(0);
    wrapper.unmount();
    expect(secondRemove).toHaveBeenCalledWith('scroll', expect.any(Function));
    document.dispatchEvent(new MouseEvent('mousemove', { clientY: 100 }));
    expect(second.scrollTop).toBe(0);
  });

  it('does not bind queued listeners after immediate unmount', async () => {
    const element = createContainer();
    const add = vi.spyOn(element, 'addEventListener');
    const wrapper = mount(Scrollbar, { props: { containerRef: ref(element) } });
    wrapper.unmount();
    await nextTick();
    expect(add).not.toHaveBeenCalled();
  });
});
