import { mount } from '@vue/test-utils';
import { defineComponent, h } from 'vue';
import { Loading, provideUiAdapter, useUI } from '@claritynexus/shared';

describe('shared Loading adapter', () => {
  it('renders the built-in overlay only while loading', async () => {
    const wrapper = mount(Loading, {
      props: { loading: false },
      slots: { default: '<div class="body">table</div>' },
    });

    expect(wrapper.find('.body').exists()).toBe(true);
    expect(wrapper.find('.clarity-ui-loading__mask').exists()).toBe(false);

    await wrapper.setProps({ loading: true });
    expect(
      wrapper.find('.clarity-ui-loading__mask[role="status"]').exists(),
    ).toBe(true);

    wrapper.unmount();
  });

  it('falls back to the built-in Loading when the adapter omits it', () => {
    const Probe = defineComponent({
      setup() {
        const ui = useUI();
        return () => h(ui.Loading, { loading: true }, { default: () => 'ok' });
      },
    });
    const Host = defineComponent({
      setup() {
        provideUiAdapter({ Button: { setup: () => () => h('button') } });
        return () => h(Probe);
      },
    });
    const wrapper = mount(Host);

    expect(wrapper.find('.clarity-ui-loading__mask').exists()).toBe(true);
    wrapper.unmount();
  });
});
