import { defineComponent, h, nextTick, provide, ref } from 'vue';
import { mount } from '@vue/test-utils';
import { THEME_SCOPE_KEY } from '@claritynexus/shared';
import { createAdapter } from '../../src/create-adapter';

const publicKeys = [
  'Button',
  'Input',
  'Textarea',
  'InputNumber',
  'Select',
  'SelectV2',
  'StandardSelect',
  'Option',
  'Checkbox',
  'CheckboxGroup',
  'Radio',
  'Switch',
  'Icon',
  'Popover',
  'Slider',
  'Segmented',
  'DatePicker',
  'TimePicker',
  'Loading',
  'MessageBox',
];

describe('ui-antdv-next adapter', () => {
  const adapter = createAdapter();

  it('exposes the shared adapter contract', () => {
    for (const key of publicKeys) {
      expect(adapter[key]).toBeTruthy();
    }

    expect(typeof adapter.MessageBox.confirm).toBe('function');
  });

  it('maps Select modelValue to the library value API', async () => {
    const wrapper = mount(adapter.Select, {
      props: {
        modelValue: 'b',
        options: [
          { label: 'A', value: 'a' },
          { label: 'B', value: 'b' },
        ],
      },
    });

    await wrapper.setProps({ modelValue: 'a' });
    expect(wrapper.find('.ant-select').exists()).toBe(true);
    wrapper.unmount();
  });

  it('marks teleported popups with the injected theme class', async () => {
    const scope = ref({ theme: 'spreadsheet', size: 'default' });

    const Host = defineComponent({
      setup() {
        provide(THEME_SCOPE_KEY, scope);
        return () =>
          h(
            adapter.Popover,
            { visible: true },
            {
              reference: () => h('button', 'open'),
              default: () => 'panel',
            },
          );
      },
    });

    const wrapper = mount(Host, { attachTo: document.body });

    await nextTick();
    await nextTick();
    const popup =
      document.querySelector('.clarity-ui-popper--spreadsheet') ||
      document.querySelector('.ant-popover');

    expect(popup).toBeTruthy();
    expect(popup.className).toContain('clarity-ui-popper--spreadsheet');
    expect(popup.getAttribute('data-clarity-theme')).toBe('spreadsheet');
    wrapper.unmount();
  });

  it('marks table controls with the injected theme', async () => {
    const scope = ref({ theme: 'spreadsheet', size: 'small' });

    const Host = defineComponent({
      setup() {
        provide(THEME_SCOPE_KEY, scope);
        return () => h(adapter.Button, { type: 'primary' }, () => 'ok');
      },
    });

    const wrapper = mount(Host);

    expect(wrapper.find('[data-clarity-ui-theme="spreadsheet"]').exists()).toBe(
      true,
    );

    scope.value = { theme: 'default', size: 'large' };
    await nextTick();
    expect(wrapper.find('[data-clarity-ui-theme="default"]').exists()).toBe(
      true,
    );
    wrapper.unmount();
  });

  it('shows Spin while Loading is true', async () => {
    const wrapper = mount(adapter.Loading, {
      props: { loading: true },
      slots: { default: '<div class="body">table</div>' },
    });

    expect(wrapper.find('.ant-spin-spinning').exists()).toBe(true);
    await wrapper.setProps({ loading: false });
    expect(wrapper.find('.ant-spin-spinning').exists()).toBe(false);
    wrapper.unmount();
  });
});
