import { mount } from '@vue/test-utils';
import { Typography, UI_ADAPTER_KEY } from '@claritynexus/shared';
import {
  globalConfig,
  testUiAdapter,
} from '../../../../devkit/helpers/unit/ui-adapter';
import { flush } from '../../../../devkit/helpers/unit/async.js';

const globalWithAdapter = {
  ...globalConfig,
  provide: { [UI_ADAPTER_KEY]: testUiAdapter },
};

describe('inline icons', () => {
  it('replaces the copy SVG with a check after copying without bubbling', async () => {
    const original = document.execCommand;
    document.execCommand = vi.fn(() => true);
    const onClick = vi.fn();
    const wrapper = mount(Typography, {
      props: { content: 'Copy text', copyable: true },
      attrs: { onClick },
      global: globalWithAdapter,
    });

    try {
      expect(wrapper.find('svg').attributes('data-icon')).toBe('copy');
      await wrapper.find('.clarity-typography-copy').trigger('click');
      await flush();
      expect(document.execCommand).toHaveBeenCalledWith('copy');
      expect(wrapper.find('svg').attributes('data-icon')).toBe('check');
      expect(wrapper.find('svg').attributes('aria-hidden')).toBe('true');
      expect(onClick).not.toHaveBeenCalled();
    } finally {
      wrapper.unmount();
      document.execCommand = original;
    }
  });
});
