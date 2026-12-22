import { inject, watch, h, normalizeClass, withDirectives } from 'vue';
import * as elementPlus from 'element-plus';
import { THEME_SCOPE_KEY } from '@claritynexus/shared';

/**
 * 创建透传 attrs / slots 的 Element Plus 适配包装组件
 * @param {{
 *   name: string,
 *   component?: import('vue').Component,
 *   getComponent?: () => import('vue').Component,
 *   mapAttrs?: (attrs: Record<string, unknown>) => Record<string, unknown>
 * }} options - 包装选项
 * @returns {import('vue').ComponentOptions} Vue 组件选项对象
 */
function createUiAdapterComponent({ name, component, getComponent, mapAttrs }) {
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
 * 用 Element Plus loading 指令实现适配器 Loading，包装默认插槽
 * @returns {import('vue').ComponentOptions} Loading 组件选项
 */
function createLoading() {
  return {
    name: 'UiElementPlusLoading',
    inheritAttrs: false,
    props: {
      loading: {
        type: Boolean,
        default: false,
      },
    },
    setup(props, { attrs, slots }) {
      return () =>
        withDirectives(
          h(
            'div',
            {
              ...attrs,
              class: ['clarity-ui-loading-host', attrs.class],
            },
            slots.default?.(),
          ),
          [[elementPlus.ElLoadingDirective, !!props.loading]],
        );
    },
  };
}

/**
 * 包装 Element Plus Icon，并在 name 为 loading 时给出加载图标
 * @param {import('vue').Component} Icon - 已包装的 ElIcon
 * @returns {import('vue').ComponentOptions} Icon 组件
 */
function createIcon(Icon) {
  return {
    name: 'UiElementPlusIcon',
    inheritAttrs: false,
    setup(_, { attrs, slots }) {
      return () => {
        if (attrs.name !== 'loading' || slots.default) {
          return h(Icon, attrs, slots);
        }

        const { name, ...rest } = attrs;

        return h(
          Icon,
          { ...rest, class: [rest.class, 'is-loading'] },
          {
            default: () =>
              h(
                'svg',
                {
                  viewBox: '0 0 1024 1024',
                  xmlns: 'http://www.w3.org/2000/svg',
                  'aria-hidden': 'true',
                },
                [
                  h('path', {
                    fill: 'currentColor',
                    d: 'M512 64a32 32 0 0 1 32 32v192a32 32 0 0 1-64 0V96a32 32 0 0 1 32-32m0 640a32 32 0 0 1 32 32v192a32 32 0 1 1-64 0V736a32 32 0 0 1 32-32m448-192a32 32 0 0 1-32 32H736a32 32 0 1 1 0-64h192a32 32 0 0 1 32 32m-640 0a32 32 0 0 1-32 32H96a32 32 0 0 1 0-64h192a32 32 0 0 1 32 32M195.2 195.2a32 32 0 0 1 45.248 0L376.32 331.008a32 32 0 0 1-45.248 45.248L195.2 240.448a32 32 0 0 1 0-45.248m452.544 452.544a32 32 0 0 1 45.248 0L828.8 783.552a32 32 0 0 1-45.248 45.248L647.744 692.992a32 32 0 0 1 0-45.248zM828.8 195.2a32 32 0 0 1 0 45.248L692.992 376.32a32 32 0 0 1-45.248-45.248L783.552 195.2a32 32 0 0 1 45.248 0M376.32 647.744a32 32 0 0 1 0 45.248L240.448 828.8a32 32 0 0 1-45.248-45.248l135.808-135.808a32 32 0 0 1 45.248 0z',
                  }),
                ],
              ),
          },
        );
      };
    },
  };
}

/**
 * 将 Element Plus 组件映射为共享 UI 适配器
 * @returns {Record<string, import('vue').Component|object>} 适配器
 */
export function createAdapter() {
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
  adapter.Textarea = adapter.Input;
  adapter.Loading = createLoading();
  adapter.Icon = createIcon(adapter.Icon);

  return adapter;
}
