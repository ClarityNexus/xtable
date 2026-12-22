import { mount } from '@vue/test-utils';
import { defineComponent, h, nextTick } from 'vue';
import {
  createSiteUiComponent,
  useUiIntegration,
} from '../../src/hooks/use-ui-integration';

const UiSelect = createSiteUiComponent('Select');
const UiOption = createSiteUiComponent('Option');
const UiButton = createSiteUiComponent('Button');
const UiTag = createSiteUiComponent('Tag');

const libraries = [
  ['antdv-next', '.ant-btn', '.ant-select', '.ant-tag'],
  ['element-plus', '.el-button', '.el-select', '.el-tag'],
  ['naive-ui', '.n-button', '.n-select', '.n-tag'],
];

describe('site UI integration', () => {
  const { adapter, componentNames, setIntegration } = useUiIntegration();

  afterEach(() => {
    setIntegration('antdv-next');
  });

  it('registers only the site panel controls', () => {
    expect(componentNames).toEqual([
      'Button',
      'DatePicker',
      'Icon',
      'Input',
      'InputNumber',
      'Option',
      'Segmented',
      'Select',
      'SelectV2',
      'Switch',
      'Tag',
    ]);
  });

  it.each(libraries)(
    'renders %s button, select options and tag',
    async (library, button, select, tag) => {
      setIntegration(library);

      const Host = defineComponent({
        setup() {
          return () =>
            h('div', [
              h(UiButton, null, { default: () => '保存' }),
              h(
                UiSelect,
                { modelValue: 'default' },
                {
                  default: () => [
                    h(UiOption, { label: '默认', value: 'default' }),
                    h(UiOption, { label: '电子表格', value: 'spreadsheet' }),
                  ],
                },
              ),
              h(UiTag, { type: 'success' }, { default: () => '启用' }),
            ]);
        },
      });
      const wrapper = mount(Host, { attachTo: document.body });

      await nextTick();
      expect(wrapper.find(button).exists()).toBe(true);
      expect(wrapper.find(select).exists()).toBe(true);
      expect(wrapper.find(tag).text()).toBe('启用');
      expect(wrapper.text()).toContain('默认');
      wrapper.unmount();
    },
  );

  it('switches mounted site controls to the selected adapter', async () => {
    const Host = defineComponent({
      setup() {
        return () => h(UiButton, null, { default: () => '保存' });
      },
    });
    const wrapper = mount(Host);

    expect(wrapper.find('.ant-btn').exists()).toBe(true);

    setIntegration('element-plus');
    await nextTick();
    expect(wrapper.find('.el-button').exists()).toBe(true);

    setIntegration('naive-ui');
    await nextTick();
    expect(wrapper.find('.n-button').exists()).toBe(true);
    expect(adapter.Button).toBeTruthy();
    wrapper.unmount();
  });
});
