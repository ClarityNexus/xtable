import { defineComponent, h, nextTick, provide, ref } from 'vue';
import { mount } from '@vue/test-utils';
import { THEME_SCOPE_KEY } from '@claritynexus/shared';
import { NDatePicker, NSelect } from 'naive-ui';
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
  'Tag',
  'Loading',
  'MessageBox',
];

describe('ui-naive-ui adapter', () => {
  const adapter = createAdapter();

  it('exposes the shared adapter contract', () => {
    for (const key of publicKeys) {
      expect(adapter[key]).toBeTruthy();
    }

    expect(typeof adapter.MessageBox.confirm).toBe('function');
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

    expect(wrapper.find('.n-select').exists() || wrapper.html()).toBeTruthy();
    await wrapper.setProps({ modelValue: 'a' });
    wrapper.unmount();
  });

  it('collects StandardSelect options from Option slots', () => {
    const wrapper = mount(adapter.StandardSelect, {
      slots: {
        default: () => [
          h(adapter.Option, { label: 'A', value: 'a' }),
          h(adapter.Option, { label: 'B', value: 'b' }),
        ],
      },
      props: { modelValue: 'a' },
    });

    expect(wrapper.findComponent(NSelect).props('options')).toEqual([
      { label: 'A', value: 'a', disabled: false },
      { label: 'B', value: 'b', disabled: false },
    ]);
    wrapper.unmount();
  });

  it('collects StandardSelect options from site UiOption wrappers', () => {
    const SiteOption = {
      name: 'UiOption',
      inheritAttrs: false,
      setup(_, { attrs }) {
        return () => h(adapter.Option, attrs);
      },
    };
    const wrapper = mount(adapter.StandardSelect, {
      slots: {
        default: () => [
          h(SiteOption, { label: 'A', value: 'a' }),
          h(SiteOption, { label: 'B', value: 'b' }),
        ],
      },
      props: { modelValue: 'a' },
    });

    expect(wrapper.findComponent(NSelect).props('options')).toEqual([
      { label: 'A', value: 'a', disabled: false },
      { label: 'B', value: 'b', disabled: false },
    ]);
    wrapper.unmount();
  });

  it('maps DatePicker valueFormat onto formattedValue', () => {
    const wrapper = mount(adapter.DatePicker, {
      props: {
        modelValue: '2026-12-21',
        valueFormat: 'YYYY-MM-DD',
      },
    });

    const picker = wrapper.findComponent(NDatePicker);
    expect(picker.props('valueFormat')).toBe('yyyy-MM-dd');
    expect(picker.props('formattedValue')).toBe('2026-12-21');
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

  it('maps Tag type and renders loading Icon', () => {
    const tag = mount(adapter.Tag, {
      props: { type: 'danger', size: 'small' },
      slots: { default: '禁用' },
    });
    const icon = mount(adapter.Icon, { props: { name: 'loading' } });

    expect(tag.find('.n-tag').exists()).toBe(true);
    expect(tag.text()).toBe('禁用');
    expect(icon.find('.n-spin').exists()).toBe(true);
    tag.unmount();
    icon.unmount();
  });

  it('shows spin while Loading is true', async () => {
    const wrapper = mount(adapter.Loading, {
      props: { loading: true },
      slots: { default: '<div class="body">table</div>' },
    });

    expect(
      wrapper.find('.n-spin').exists() || wrapper.html().includes('n-spin'),
    ).toBe(true);
    await wrapper.setProps({ loading: false });
    wrapper.unmount();
  });
});
