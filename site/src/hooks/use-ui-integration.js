import { h, ref, shallowReactive } from 'vue';
import { createAdapter as createAntdvNextAdapter } from '@claritynexus/ui-antdv-next';
import { createAdapter as createElementPlusAdapter } from '@claritynexus/ui-element-plus';
import { createAdapter as createNaiveUiAdapter } from '@claritynexus/ui-naive-ui';
import '@claritynexus/ui-antdv-next/theme/index.css';
import '@claritynexus/ui-element-plus/theme/index.css';
import '@claritynexus/ui-naive-ui/theme/index.css';
import '../integrations/index.scss';

const STORAGE_KEY = 'clarity-ui-integration';

const siteComponents = [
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
];

export const integrations = [
  { value: 'antdv-next', label: 'Antdv Next' },
  { value: 'element-plus', label: 'Element Plus' },
  { value: 'naive-ui', label: 'Naive UI' },
];

const adapters = {
  'antdv-next': createAntdvNextAdapter(),
  'element-plus': createElementPlusAdapter(),
  'naive-ui': createNaiveUiAdapter(),
};

const stored = localStorage.getItem(STORAGE_KEY);

const integration = ref(
  Object.hasOwn(adapters, stored) ? stored : 'antdv-next',
);

const adapter = shallowReactive({ ...adapters[integration.value] });

const componentNames = siteComponents.filter((name) =>
  Object.values(adapters).every((entry) =>
    name === 'Select' ? entry.StandardSelect : entry[name],
  ),
);

/**
 * 创建跟随当前适配器切换的站点控件
 * @param {string} name - 适配器组件名
 * @returns {import('vue').ComponentOptions} 站点全局控件
 */
export function createSiteUiComponent(name) {
  return {
    name: `Ui${name}`,
    inheritAttrs: false,
    setup(_, { attrs, slots }) {
      return () => {
        const component =
          name === 'Select' ? adapter.StandardSelect : adapter[name];

        return component ? h(component, attrs, slots) : null;
      };
    },
  };
}

/**
 * 管理示例 UI 集成并同步共享适配器与持久化选择
 * @returns {{
 *   integration: import('vue').Ref<'antdv-next'|'element-plus'|'naive-ui'>,
 *   adapter: object,
 *   componentNames: string[],
 *   setIntegration: Function
 * }} 集成状态、适配器与切换函数
 */
export function useUiIntegration() {
  /**
   * 切换有效 UI 集成并更新组件映射
   * @param {string} id - 集成标识
   */
  function setIntegration(id) {
    if (!Object.hasOwn(adapters, id)) return;

    for (const key of Object.keys(adapter)) delete adapter[key];

    Object.assign(adapter, adapters[id]);

    integration.value = id;

    localStorage.setItem(STORAGE_KEY, id);
  }

  return { integration, adapter, componentNames, setIntegration };
}
