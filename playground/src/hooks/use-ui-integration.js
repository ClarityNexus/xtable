import { ref, shallowReactive, watch, inject, h, normalizeClass } from 'vue';
import * as mdesign3 from 'mdesign3';
import * as elementPlus from 'element-plus';
import { THEME_SCOPE_KEY } from '@clarity/shared';
import '../integrations/index.scss';
import '../integrations/mdesign3/index.scss';
import '../integrations/element-plus/index.scss';

const STORAGE_KEY = 'clarity-ui-integration';

export const integrations = [
  { id: 'mdesign3', label: 'Mdesign3' },
  { id: 'element-plus', label: 'Element Plus' },
];

/**
 * 创建透传 attrs / slots 的 UI 适配包装组件
 * @param {{
 *   name: string,
 *   component?: import('vue').Component,
 *   getComponent?: () => import('vue').Component,
 *   mapAttrs?: (attrs: Record<string, unknown>) => Record<string, unknown>
 * }} options - 包装选项
 * @returns {import('vue').ComponentOptions} Vue 组件选项对象
 */
export function createUiAdapterComponent({
  name,
  component,
  getComponent,
  mapAttrs,
}) {
  return {
    name,
    inheritAttrs: false,
    setup(_, { attrs, slots }) {
      const themeScope = inject(THEME_SCOPE_KEY, null);

      const popover = name.endsWith('Popover');

      const tooltip = name.endsWith('Tooltip');

      const scopedPopup =
        popover || tooltip || /(?:Select(?:V2)?|DatePicker)$/.test(name);

      let popupClass = 'clarity-ui-popper';

      if (popover) popupClass = 'clarity-xtable--filter-popper';
      else if (tooltip) popupClass = 'clarity-ui-tooltip';

      /**
       * 将虚拟选项行高与浮层控件密度同步，保留调用方的显式高度
       * @returns {number} 选项行高，单位为像素
       */
      function optionHeight() {
        const scope = themeScope?.value;

        const heights =
          scope?.theme === 'spreadsheet' ? [20, 24, 28] : [24, 28, 32];

        let index = 1;

        if (scope?.size === 'small') index = 0;
        else if (scope?.size === 'large') index = 2;

        return attrs.itemHeight ?? heights[index];
      }

      /**
       * 同步浮层主题缓存与自有尺寸类，保留 UI 库的定位属性和类名
       * @param {import('@popperjs/core').State} state - 定位实例状态
       */
      function syncScope(state) {
        const scope = themeScope?.value;

        const element = state.elements.popper;

        if (!popover) element.classList.toggle(popupClass, !!scope?.theme);

        if (!popover && !tooltip) {
          if (scope?.theme) {
            element.style.setProperty(
              '--clarity-ui-option-height',
              `${optionHeight()}px`,
            );
          } else {
            element.style.removeProperty('--clarity-ui-option-height');
          }
        }

        state.attributes.popper ||= {};
        state.attributes.popper['data-clarity-theme'] = scope?.theme ?? false;

        if (scope?.theme != null) {
          element.setAttribute('data-clarity-theme', scope.theme);
        } else {
          element.removeAttribute('data-clarity-theme');
        }

        for (const size of ['small', 'default', 'large']) {
          element.classList.toggle(
            `${popupClass}--${size}`,
            scope?.size === size,
          );
        }
      }

      const themeModifier = {
        name: 'clarityThemeScope',
        enabled: true,
        phase: 'beforeWrite',
        fn({ state }) {
          syncScope(state);
        },
        effect({ state }) {
          return watch(
            () => themeScope?.value,
            () => syncScope(state),
            { immediate: true, flush: 'sync' },
          );
        },
      };

      return () => {
        const target = getComponent ? getComponent() : component;

        const mappedAttrs = mapAttrs ? mapAttrs(attrs) : attrs;

        const controlAttrs =
          /(?:Button|Checkbox|Input|Select(?:V2)?|InputNumber|DatePicker|Radio|Slider|Switch|Textarea)$/.test(
            name,
          )
            ? {
                ...mappedAttrs,
                'data-clarity-ui-theme': themeScope?.value?.theme,
              }
            : mappedAttrs;

        // Slider 内部 Tooltip 仅开放类名；两种主题共用提示密度，保留库的皮肤。
        if (name.endsWith('Slider')) {
          const scope = themeScope?.value;

          return h(
            target,
            {
              ...controlAttrs,
              tooltipClass: normalizeClass([
                mappedAttrs.tooltipClass,
                scope?.theme && 'clarity-ui-slider-tooltip',
                scope?.theme &&
                  scope.size &&
                  `clarity-ui-slider-tooltip--${scope.size}`,
              ]),
            },
            slots,
          );
        }

        return h(
          target,
          scopedPopup
            ? {
                ...controlAttrs,
                ...(popover &&
                normalizeClass(mappedAttrs.popperClass)
                  .split(/\s+/)
                  .includes('clarity-xtable--filter-popper') &&
                themeScope?.value?.theme === 'spreadsheet'
                  ? { width: mappedAttrs.width ?? 160 }
                  : {}),
                ...(name.endsWith('SelectV2') && themeScope?.value?.theme
                  ? { itemHeight: optionHeight() }
                  : {}),
                popperOptions: {
                  ...mappedAttrs.popperOptions,
                  modifiers: [
                    ...(mappedAttrs.popperOptions?.modifiers || []),
                    themeModifier,
                  ],
                },
              }
            : controlAttrs,
          slots,
        );
      };
    },
  };
}

/**
 * 将 Mdesign3 组件映射为共享 UI 适配器并透传属性与插槽
 * @returns {{[name: string]: import('vue').Component|Function|import('vue').Directive}} 组件名到适配组件、消息框服务或加载指令的动态映射
 */
export function createMdesign3Adapter() {
  const adapter = {};

  for (const [key, component] of Object.entries(mdesign3).filter(([name]) =>
    name.startsWith('Md'),
  )) {
    const name = key.slice(2);

    adapter[name] =
      key === 'MdMessageBox'
        ? component
        : createUiAdapterComponent({
            name: `UiMdesign3${name}`,
            component,
            mapAttrs:
              key === 'MdSelectV2'
                ? (attrs) => ({ ...attrs, options: attrs.options ?? [] })
                : undefined,
          });
  }

  adapter.StandardSelect = adapter.Select;
  adapter.Select = adapter.SelectV2;
  adapter.LoadingDirective = mdesign3.MdLoadingDirective;

  return adapter;
}

/**
 * 将 Element Plus 组件与虚拟选择器映射为共享 UI 适配器
 * @returns {{[name: string]: import('vue').Component|Function|import('vue').Directive}} 组件名到适配组件、消息框服务或加载指令的动态映射
 */
export function createElementPlusAdapter() {
  const adapter = {};

  for (const [key, component] of Object.entries(elementPlus).filter(([name]) =>
    name.startsWith('El'),
  )) {
    const name = key.slice(2);

    adapter[name] =
      key === 'ElMessageBox'
        ? component
        : createUiAdapterComponent({
            name: `UiElementPlus${name}`,
            component,
            mapAttrs:
              key === 'ElSelectV2'
                ? (attrs) => ({ ...attrs, options: attrs.options ?? [] })
                : undefined,
          });
  }

  adapter.StandardSelect = adapter.Select;
  adapter.Select = adapter.SelectV2;
  adapter.LoadingDirective = elementPlus.ElLoadingDirective;

  return adapter;
}

const adapters = {
  mdesign3: createMdesign3Adapter(),
  'element-plus': createElementPlusAdapter(),
};

const stored = localStorage.getItem(STORAGE_KEY);

const integration = ref(Object.hasOwn(adapters, stored) ? stored : 'mdesign3');

const adapter = shallowReactive({ ...adapters[integration.value] });

/**
 * 管理示例 UI 集成并同步共享适配器与持久化选择
 * @returns {{
 *   integration: import('vue').Ref<'mdesign3'|'element-plus'>,
 *   adapter: object,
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

  return { integration, adapter, setIntegration };
}
