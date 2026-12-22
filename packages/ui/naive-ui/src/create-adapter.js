import { inject, h, camelize, normalizeClass } from 'vue';
import {
  NButton,
  NCheckbox,
  NCheckboxGroup,
  NDatePicker,
  NIcon,
  NInput,
  NInputNumber,
  NPopover,
  NRadio,
  NRadioButton,
  NRadioGroup,
  NSelect,
  NSlider,
  NSpin,
  NSwitch,
  NTag,
  NTimePicker,
  createDiscreteApi,
} from 'naive-ui';
import { THEME_SCOPE_KEY } from '@claritynexus/shared';

const themedControls =
  /(?:Button|Checkbox|Input|Select(?:V2)?|StandardSelect|InputNumber|DatePicker|TimePicker|Radio|Slider|Switch|Textarea)$/;

const tagTypes = {
  primary: 'primary',
  success: 'success',
  warning: 'warning',
  danger: 'error',
  info: 'info',
};

/**
 * 调用单个监听器或 Vue 合并后的监听器数组。
 * @param {Function|Function[]|undefined} listeners - 事件监听器
 * @param {...any} args - 事件参数
 */
function dispatch(listeners, ...args) {
  for (const listener of [].concat(listeners ?? [])) listener(...args);
}

/**
 * 还原未声明的模板布尔属性。
 * @param {boolean|string|undefined} value - 属性值
 * @returns {boolean|string|undefined} 归一化后的值
 */
function booleanAttr(value) {
  return value === '' || value;
}

/**
 * 将 Element Plus 日期格式转为 Naive / date-fns 格式。
 * @param {string|undefined} value - 调用方日期格式
 * @returns {string|undefined} Naive 日期格式
 */
function toNaiveDateFormat(value) {
  if (typeof value !== 'string') return value;

  return value.replaceAll('YYYY', 'yyyy').replaceAll('DD', 'dd');
}

/**
 * 将共享尺寸映射到 Naive Tag
 * @param {string|undefined} size - 共享尺寸
 * @returns {'small'|'medium'|'large'} Naive Tag 尺寸
 */
function tagSize(size) {
  if (size === 'small' || size === 'large') return size;

  return 'medium';
}

/**
 * 生成传送浮层的主题类名。
 * @param {object|undefined} scope - 表格主题
 * @param {string|undefined} extra - 调用方附加类名
 * @returns {string} 浮层类名
 */
function popupClass(scope, extra) {
  return normalizeClass([
    extra,
    scope?.theme && 'clarity-ui-popper',
    scope?.theme && `clarity-ui-popper--${scope.theme}`,
    scope?.size && `clarity-ui-popper--${scope.size}`,
  ]);
}

/**
 * 将共享 v-model 映射到 Naive UI 的 value / checked
 * @param {object} props - 共享控件属性
 * @param {string} [key] - Naive 模型键
 * @param {Function} [normalize] - 输入值转换函数
 * @returns {object} Naive 控件属性
 */
function model(props, key = 'value', normalize = (value) => value) {
  const { modelValue, 'onUpdate:modelValue': update, ...rest } = props;

  if (Object.hasOwn(props, 'modelValue')) rest[key] = normalize(modelValue);

  if (update) rest[`onUpdate:${key}`] = update;

  return rest;
}

/**
 * 创建透传插槽并标记表格主题的 Naive 包装组件
 * @param {string} name - 共享控件名
 * @param {Function} renderControl - 渲染函数
 * @param {boolean} [scoped] - 是否向渲染函数提供表格主题
 * @returns {import('vue').Component} 包装组件
 */
function wrap(name, renderControl, scoped = false) {
  return {
    name: `UiNaive${name}`,
    inheritAttrs: false,
    setup(_, { attrs, slots }) {
      const themeScope = inject(THEME_SCOPE_KEY, null);

      const mark = themedControls.test(name);

      return () => {
        const props = Object.fromEntries(
          Object.entries(attrs).map(([key, value]) => [
            /^(?:aria|data)-/.test(key) ? key : camelize(key),
            value,
          ]),
        );

        if (props.size === 'default' || props.size === 'middle') {
          props.size = 'medium';
        }

        if (mark) {
          props['data-clarity-ui-theme'] =
            props['data-clarity-ui-theme'] ?? themeScope?.value?.theme;
        }

        return renderControl(
          props,
          slots,
          mark || scoped ? themeScope?.value : undefined,
        );
      };
    },
  };
}

/**
 * 站点选项组件，供 StandardSelect 从插槽收集数据。
 * @type {import('vue').Component}
 */
const Option = {
  name: 'UiNaiveOption',
  inheritAttrs: false,
  props: {
    label: { type: [String, Number], default: undefined },
    value: { type: [String, Number, Boolean], default: undefined },
    disabled: { type: Boolean, default: false },
  },
  setup() {
    return () => null;
  },
};

/**
 * 从默认插槽收集 Option 节点，兼容站点 ui-option 写法。
 * @param {object} slots - 选择器插槽
 * @returns {Array<{label: *, value: *, disabled: boolean}>} 选项列表
 */
function collectSlotOptions(slots) {
  const options = [];

  /**
   * 遍历插槽虚拟节点并收集 Option
   * @param {import('vue').VNode|import('vue').VNode[]|undefined} nodes - 插槽节点
   */
  function walk(nodes) {
    for (const node of [].concat(nodes ?? [])) {
      if (node && typeof node === 'object') {
        if (
          node.type === Option ||
          node.type?.name === 'UiNaiveOption' ||
          node.type?.name === 'UiOption'
        ) {
          const { children, props } = node;

          options.push({
            label:
              props?.label ??
              (typeof children === 'string'
                ? children
                : (children?.default?.() ?? props?.value)),
            value: props?.value,
            disabled: booleanAttr(props?.disabled) === true,
          });
        } else if (Array.isArray(node.children)) {
          walk(node.children);
        } else if (typeof node.children?.default === 'function') {
          walk(node.children.default());
        }
      }
    }
  }

  walk(slots.default?.());

  return options;
}

/**
 * 渲染 Naive 选择器并映射共享 Select 契约。
 * @param {object} props - 共享选择器属性
 * @param {object} slots - 选择器插槽
 * @param {object|undefined} scope - 表格主题
 * @param {boolean} virtual - 是否启用虚拟滚动
 * @returns {import('vue').VNode} 选择器节点
 */
function renderSelect(props, slots, scope, virtual) {
  const {
    options,
    multiple,
    filterable,
    clearable,
    collapseTags,
    teleported,
    popperClass,
    ...rest
  } = model(props);

  const slotOptions = collectSlotOptions(slots);

  return h(
    NSelect,
    {
      ...rest,
      options: options ?? slotOptions,
      multiple: booleanAttr(multiple) === true || rest.multiple,
      filterable: booleanAttr(filterable) === true || rest.filterable,
      clearable: booleanAttr(clearable) === true || rest.clearable,
      virtualScroll: rest.virtualScroll ?? virtual,
      maxTagCount:
        booleanAttr(multiple) && booleanAttr(collapseTags)
          ? 1
          : rest.maxTagCount,
      ...(teleported === false && { to: false }),
      menuProps: {
        ...rest.menuProps,
        class: popupClass(scope, popperClass ?? rest.menuProps?.class),
        ...(scope?.theme && { 'data-clarity-theme': scope.theme }),
      },
    },
    slotOptions.length ? undefined : slots,
  );
}

/**
 * 将共享日期 / 时间属性映射到 Naive 控件。
 * @param {object} props - 共享日期属性
 * @param {object} slots - 控件插槽
 * @param {import('vue').Component} component - 日期或时间控件
 * @returns {import('vue').VNode} 日期或时间控件节点
 */
function renderPicker(props, slots, component) {
  const { clearable, valueFormat, format, teleported, popperClass, ...rest } =
    props;

  const mapped = valueFormat
    ? (() => {
        const {
          modelValue,
          'onUpdate:modelValue': update,
          ...pickerRest
        } = rest;

        return {
          ...pickerRest,
          valueFormat: toNaiveDateFormat(valueFormat),
          formattedValue: modelValue === '' ? null : modelValue,
          ...(update && { 'onUpdate:formattedValue': update }),
        };
      })()
    : model(rest, 'value', (value) => (value === '' ? null : value));

  return h(
    component,
    {
      ...mapped,
      ...(format && { format: toNaiveDateFormat(format) }),
      clearable: booleanAttr(clearable) ?? mapped.clearable,
      ...(teleported === false && { to: false }),
      class: normalizeClass([mapped.class, popperClass]),
    },
    slots,
  );
}

/**
 * 映射列筛选浮层的受控状态与插槽
 * @param {object} props - 共享浮层属性
 * @param {object} slots - 浮层插槽
 * @param {object|undefined} scope - 表格主题
 * @returns {import('vue').VNode} 浮层控件节点
 */
function renderPopover(props, slots, scope) {
  const {
    visible,
    trigger,
    width,
    showArrow,
    persistent,
    teleported,
    popperClass,
    placement,
    'onUpdate:visible': update,
    ...rest
  } = props;

  const spreadsheet = scope?.theme === 'spreadsheet';

  const popupWidth = width ?? (spreadsheet ? 160 : undefined);

  const content = slots.content ?? slots.default;

  return h(
    NPopover,
    {
      ...rest,
      show: visible,
      trigger: trigger === 'manual' ? 'manual' : trigger,
      placement,
      showArrow: booleanAttr(showArrow) ?? rest.showArrow,
      displayDirective: persistent === false ? 'if' : rest.displayDirective,
      ...(teleported === false && { to: false }),
      contentClass: popupClass(
        scope,
        normalizeClass([
          popperClass,
          spreadsheet && 'clarity-naive-popup--spreadsheet',
        ]),
      ),
      contentStyle: {
        ...(typeof rest.contentStyle === 'object' ? rest.contentStyle : {}),
        ...(popupWidth != null && {
          width:
            typeof popupWidth === 'number' ? `${popupWidth}px` : popupWidth,
        }),
      },
      'onUpdate:show': update,
    },
    {
      trigger: slots.reference,
      default: content,
    },
  );
}

/**
 * 将 Naive UI 确认框映射为共享 MessageBox.confirm
 * @returns {{confirm: function(string, string=, object=): Promise<*>}} 确认服务
 */
function createMessageBox() {
  let dialog;

  /**
   * 惰性创建离散 dialog API，避免在模块加载时访问 DOM
   * @returns {object} Naive dialog API
   */
  function ensureDialog() {
    dialog ??= createDiscreteApi(['dialog']).dialog;

    return dialog;
  }

  return {
    confirm(message, title, options = {}) {
      return new Promise((resolve, reject) => {
        ensureDialog().warning({
          title: title ?? options.title ?? '确认',
          content: message,
          positiveText: options.confirmButtonText ?? '确定',
          negativeText: options.cancelButtonText ?? '取消',
          onPositiveClick: () => resolve(true),
          onNegativeClick: () => reject(new Error('cancel')),
          onClose: () => reject(new Error('cancel')),
        });
      });
    },
  };
}

/**
 * 将 Naive UI 组件映射为共享 UI 适配器
 * @returns {Record<string, import('vue').Component|object>} 适配器
 */
export function createAdapter() {
  const selectV2 = wrap(
    'SelectV2',
    (props, slots, scope) => renderSelect(props, slots, scope, true),
    true,
  );

  return {
    Icon: wrap('Icon', ({ name, ...props }, slots) =>
      name === 'loading' && !slots.default
        ? h(NSpin, { size: 'small', ...props })
        : h(NIcon, props, { default: () => slots.default?.() }),
    ),
    Button: wrap('Button', ({ type, plain, text, ...props }, slots) =>
      h(
        NButton,
        {
          ...props,
          type: type === 'primary' ? 'primary' : (props.type ?? 'default'),
          secondary: booleanAttr(plain) === true,
          text: booleanAttr(text) === true,
        },
        slots,
      ),
    ),
    Input: wrap('Input', (props, slots) => {
      const { clearable, onChange, type, ...rest } = model(props);

      return h(
        NInput,
        {
          ...rest,
          type: type === 'textarea' ? 'textarea' : rest.type,
          clearable: booleanAttr(clearable) === true || rest.clearable,
          onChange: onChange && ((value) => dispatch(onChange, value)),
        },
        slots,
      );
    }),
    Textarea: wrap('Textarea', (props, slots) => {
      const { clearable, onChange, ...rest } = model(props);

      return h(
        NInput,
        {
          ...rest,
          type: 'textarea',
          clearable: booleanAttr(clearable) === true || rest.clearable,
          onChange: onChange && ((value) => dispatch(onChange, value)),
        },
        slots,
      );
    }),
    InputNumber: wrap('InputNumber', (props, slots) =>
      h(NInputNumber, model(props), slots),
    ),
    Select: selectV2,
    SelectV2: selectV2,
    StandardSelect: wrap(
      'StandardSelect',
      (props, slots, scope) => renderSelect(props, slots, scope, false),
      true,
    ),
    Option,
    Checkbox: wrap('Checkbox', (props, slots) => {
      const { onChange, ...rest } = model(props, 'checked');

      return h(
        NCheckbox,
        {
          ...rest,
          'onUpdate:checked': (checked) => {
            dispatch(rest['onUpdate:checked'], checked);
            dispatch(onChange, checked);
          },
        },
        slots,
      );
    }),
    CheckboxGroup: wrap('CheckboxGroup', (props, slots) =>
      h(NCheckboxGroup, model(props), slots),
    ),
    Radio: wrap('Radio', ({ modelValue, value, ...props }, slots) =>
      h(
        NRadio,
        {
          ...props,
          value,
          checked: modelValue === value,
        },
        slots,
      ),
    ),
    Switch: wrap('Switch', (props, slots) =>
      h(NSwitch, model(props, 'value'), slots),
    ),
    Tag: wrap('Tag', ({ type, effect, size, ...props }, slots) =>
      h(
        NTag,
        {
          ...props,
          size: tagSize(size),
          type: props.color ? undefined : (tagTypes[type] ?? type),
          bordered: effect === 'plain' ? true : props.bordered,
        },
        slots,
      ),
    ),
    Segmented: wrap('Segmented', (props, slots) => {
      const options = props.options ?? [];

      return h(NRadioGroup, model(props), {
        default: () =>
          slots.default?.() ??
          options.map((option) =>
            h(
              NRadioButton,
              { value: option.value, disabled: option.disabled },
              { default: () => option.label ?? option.value },
            ),
          ),
      });
    }),
    Popover: wrap('Popover', renderPopover, true),
    DatePicker: wrap(
      'DatePicker',
      (props, slots) => renderPicker(props, slots, NDatePicker),
      true,
    ),
    TimePicker: wrap(
      'TimePicker',
      (props, slots) => renderPicker(props, slots, NTimePicker),
      true,
    ),
    Slider: wrap('Slider', (props, slots) =>
      h(
        NSlider,
        {
          ...model(props),
          range: booleanAttr(props.range) === true || props.range,
        },
        slots,
      ),
    ),
    Loading: wrap('Loading', ({ loading }, slots) =>
      h(
        NSpin,
        { show: !!loading, class: 'clarity-ui-loading-host' },
        { default: () => slots.default?.() },
      ),
    ),
    MessageBox: createMessageBox(),
  };
}
