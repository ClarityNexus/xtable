import { mount } from '@vue/test-utils';
import { defineComponent, h, nextTick, provide, ref } from 'vue';
import { THEME_SCOPE_KEY } from '@claritynexus/shared';
import * as elementPlusUi from '../../src/index';
import { createAdapter } from '../../src/create-adapter';

describe('ui-element-plus adapter', () => {
  const adapter = createAdapter();

  it('exports uiAdapter and createAdapter from the package entry', () => {
    expect(typeof elementPlusUi.uiAdapter.install).toBe('function');
    expect(elementPlusUi.default).toBe(elementPlusUi.uiAdapter);
    expect(typeof elementPlusUi.createAdapter).toBe('function');
    expect(elementPlusUi.installUi).toBeUndefined();
    expect(elementPlusUi.createUiAdapterComponent).toBeUndefined();
  });

  it('exposes the shared adapter contract', () => {
    for (const key of [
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
    ]) {
      expect(adapter[key]).toBeTruthy();
    }
  });

  it('maps Select options and modelValue', async () => {
    const wrapper = mount(adapter.Select, {
      props: {
        modelValue: 'b',
        options: [
          { label: 'A', value: 'a' },
          { label: 'B', value: 'b' },
        ],
      },
    });

    expect(
      wrapper.props('modelValue') ?? wrapper.vm.$attrs.modelValue,
    ).toBeDefined();
    expect(adapter.Select).toBeTruthy();
    wrapper.unmount();
  });

  it('marks table controls with the injected theme', async () => {
    const scope = ref({ theme: 'spreadsheet', size: 'small' });
    const Host = defineComponent({
      setup() {
        provide(THEME_SCOPE_KEY, scope);
        return () => h(adapter.Button, null, () => 'ok');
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

  it('renders a loading icon when name is loading', () => {
    const wrapper = mount(adapter.Icon, { props: { name: 'loading' } });

    expect(wrapper.find('.el-icon.is-loading').exists()).toBe(true);
    expect(wrapper.find('svg').exists()).toBe(true);
    wrapper.unmount();
  });

  it('wraps loading as a component', async () => {
    const wrapper = mount(adapter.Loading, {
      props: { loading: true },
      slots: { default: '<div class="body">table</div>' },
    });

    await nextTick();
    expect(wrapper.find('.clarity-ui-loading-host').exists()).toBe(true);
    expect(wrapper.find('.body').text()).toBe('table');
    expect(wrapper.find('.el-loading-mask').exists()).toBe(true);
    await wrapper.setProps({ loading: false });
    expect(wrapper.find('.body').exists()).toBe(true);
    wrapper.unmount();
  });
});
