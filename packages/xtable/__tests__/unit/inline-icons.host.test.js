import { mount } from '@vue/test-utils';
import { UI_ADAPTER_KEY } from '@claritynexus/shared';
import Pager from '../../src/components/pager';
import { globalConfig, testUiAdapter } from './helpers/stubs';

const globalWithAdapter = {
  ...globalConfig,
  provide: { [UI_ADAPTER_KEY]: testUiAdapter },
};

describe('inline icons', () => {
  it('renders decorative pager SVGs through icon slots and preserves controls', async () => {
    const wrapper = mount(Pager, {
      props: { pager: true, columnCount: 1, total: 30, pageSize: 10 },
      global: globalWithAdapter,
    });

    try {
      const buttons = wrapper.findAll('button');

      expect(buttons.map((button) => button.attributes('aria-label'))).toEqual([
        '第一页',
        '上一页',
        '下一页',
        '最后一页',
      ]);
      expect(
        buttons.map((button) => button.findAll('svg path').length),
      ).toEqual([2, 1, 1, 2]);
      expect(
        wrapper
          .findAll('svg')
          .every(
            (svg) =>
              svg.attributes('aria-hidden') === 'true' &&
              svg.attributes('focusable') === 'false',
          ),
      ).toBe(true);
      await buttons[0].trigger('click');
      expect(wrapper.emitted('page-change')).toBeUndefined();
      await buttons[2].trigger('click');
      expect(wrapper.emitted('page-change')).toEqual([[2]]);
      await wrapper.setProps({ currentPage: 3 });
      expect(buttons[2].element.disabled).toBe(true);
      expect(buttons[3].element.disabled).toBe(true);
      await buttons[1].trigger('click');
      expect(wrapper.emitted('page-change')).toEqual([[2], [2]]);
      await wrapper.setProps({ disabled: true });
      expect(buttons.every((button) => button.element.disabled)).toBe(true);
    } finally {
      wrapper.unmount();
    }
  });
});
