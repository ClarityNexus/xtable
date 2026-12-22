import { shallowRef, inject, h, camelize, normalizeClass, nextTick } from 'vue';
import {
  Button,
  Checkbox,
  CheckboxGroup,
  DatePicker,
  Input,
  InputNumber,
  Popover,
  Radio,
  Segmented,
  Select,
  SelectOption,
  Slider,
  Spin,
  Switch,
  Tag,
  TextArea,
  TimePicker,
  Tooltip,
  Modal,
} from 'antdv-next';
import { THEME_SCOPE_KEY } from '@claritynexus/shared';

const themedControls =
  /(?:Button|Checkbox|Input|Select(?:V2)?|StandardSelect|InputNumber|DatePicker|TimePicker|Radio|Slider|Switch|Textarea)$/;

const placements = {
  'top-start': 'topLeft',
  'top-end': 'topRight',
  'bottom-start': 'bottomLeft',
  'bottom-end': 'bottomRight',
  'left-start': 'leftTop',
  'left-end': 'leftBottom',
  'right-start': 'rightTop',
  'right-end': 'rightBottom',
};

const statusColors = {
  primary: 'processing',
  success: 'success',
  warning: 'warning',
  danger: 'error',
  info: 'default',
};

const buttonColors = {
  primary: 'primary',
  success: 'green',
  warning: 'orange',
  danger: 'danger',
  info: 'default',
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
 * 将非传送浮层挂载在触发器附近。
 * @param {HTMLElement} trigger - 浮层触发器
 * @returns {HTMLElement} 浮层容器
 */
function localPopup(trigger) {
  return trigger.parentElement ?? trigger.ownerDocument.body;
}

/**
 * 映射共享控件的浮层定位和挂载点
 * @param {object} props - 共享控件属性
 * @returns {object} Antdv 浮层属性
 */
function mapPopup(props) {
  const { teleported, popperClass, popperOptions, ...rest } = props;

  if (teleported === false) rest.getPopupContainer ??= localPopup;

  return { popperClass, ...rest };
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
 * 把表格主题写到已打开的传送浮层根节点，供密度 token 选择器命中。
 * @param {object|undefined} scope - 表格主题
 * @param {number} [attempt] - 浮层尚未挂载时的重试次数
 */
function stampPopupTheme(scope, attempt = 0) {
  if (typeof document === 'undefined' || !scope?.theme) return;

  nextTick(() => {
    const nodes = document.querySelectorAll(
      `.clarity-ui-popper--${scope.theme}`,
    );

    if (!nodes.length && attempt < 4) {
      stampPopupTheme(scope, attempt + 1);

      return;
    }

    for (const node of nodes) {
      node.setAttribute('data-clarity-theme', scope.theme);
    }
  });
}

/**
 * 在浮层打开后同步主题属性，同时保留调用方原有开关回调。
 * @param {object} props - 控件属性
 * @param {object|undefined} scope - 表格主题
 * @param {'onOpenChange'|'afterOpenChange'} event - 浮层开关事件名
 * @returns {object} 带主题同步回调的控件属性
 */
function withPopupTheme(props, scope, event = 'onOpenChange') {
  const listener = props[event];

  return {
    ...props,
    [event]: (...args) => {
      dispatch(listener, ...args);
      if (args[0] !== false) stampPopupTheme(scope);
    },
  };
}

/**
 * 创建转发属性、插槽和焦点方法的控件包装。
 * @param {string} name - 共享控件名
 * @param {Function} renderControl - 控件渲染函数
 * @param {boolean} scoped - 是否向渲染函数提供表格主题
 * @returns {import('vue').Component} 控件包装组件
 */
function wrap(name, renderControl, scoped = false) {
  return {
    name: `UiAntdvNext${name}`,
    inheritAttrs: false,
    setup(_, { attrs, slots, expose }) {
      const themeScope = inject(THEME_SCOPE_KEY, null);

      const mark = themedControls.test(name);

      const controlRef = shallowRef();

      expose({
        focus: (...args) => controlRef.value?.focus?.(...args),
        blur: (...args) => controlRef.value?.blur?.(...args),
      });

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
          { ...props, ref: controlRef },
          slots,
          mark || scoped ? themeScope?.value : undefined,
        );
      };
    },
  };
}

/**
 * 将共享 v-model 映射到 Antdv 的 value 或 checked。
 * @param {object} props - 共享控件属性
 * @param {string} key - Antdv 模型键
 * @param {Function} normalize - 输入值转换函数
 * @returns {object} Antdv 控件属性
 */
function model(props, key = 'value', normalize = (value) => value) {
  const {
    modelValue,
    modelModifiers,
    'onUpdate:modelValue': update,
    ...rest
  } = props;

  const event = `onUpdate:${key}`;

  if (Object.hasOwn(props, 'modelValue')) rest[key] = normalize(modelValue);

  if (update) {
    rest[event] = modelModifiers?.number
      ? (value) => {
          const parsed = Number.parseFloat(value);

          dispatch(update, Number.isNaN(parsed) ? value : parsed);
        }
      : update;
  }

  return rest;
}

/**
 * 渲染输入框并向共享调用方转发文本值。
 * @param {object} props - 共享输入属性
 * @param {object} slots - 输入插槽
 * @param {import('vue').Component} component - 输入组件
 * @returns {import('vue').VNode} 输入控件节点
 */
function renderInput(props, slots, component) {
  const { clearable, onChange, ...rest } = model(props);

  return h(
    component,
    {
      ...rest,
      allowClear: booleanAttr(clearable) ?? rest.allowClear,
      onChange: onChange && ((event) => dispatch(onChange, event.target.value)),
    },
    slots,
  );
}

/**
 * 用同一选择器渲染数组选项或插槽选项。
 * @param {object} props - 共享选择器属性
 * @param {object} slots - 选择器插槽
 * @param {boolean} virtual - 是否默认启用虚拟选项
 * @param {object|undefined} scope - 表格主题
 * @returns {import('vue').VNode} 选择器节点
 */
function renderSelect(props, slots, virtual, scope) {
  const {
    clearable,
    collapseTags,
    collapseTagsTooltip,
    filterable,
    multiple,
    itemHeight,
    height,
    popperClass,
    ...rest
  } = mapPopup(model(props));

  const mode = booleanAttr(multiple) ? 'multiple' : rest.mode;

  const collapsed = mode === 'multiple' && booleanAttr(collapseTags);

  let selectSlots = slots;

  if (collapsed && booleanAttr(collapseTagsTooltip)) {
    selectSlots = {
      ...slots,
      maxTagPlaceholder: (omittedValues) =>
        h(
          Tooltip,
          {
            title: omittedValues
              .map(({ label, value }) =>
                typeof label === 'string' ? label : value,
              )
              .join(', '),
          },
          {
            default: () => h('span', `+${omittedValues.length}`),
          },
        ),
    };
  }

  return h(
    Select,
    {
      ...withPopupTheme(rest, scope),
      mode,
      showSearch: booleanAttr(filterable)
        ? { optionFilterProp: 'label' }
        : rest.showSearch,
      allowClear: booleanAttr(clearable) ?? rest.allowClear,
      virtual: rest.virtual ?? virtual,
      listHeight: height ?? rest.listHeight,
      listItemHeight: itemHeight ?? rest.listItemHeight,
      maxTagCount: collapsed ? 1 : rest.maxTagCount,
      classes: {
        popup: { root: popupClass(scope, popperClass) },
      },
    },
    selectSlots,
  );
}

/**
 * 将空字符串转为日期控件的空值
 * @param {object} props - 共享日期属性
 * @param {object} slots - 日期控件插槽
 * @param {import('vue').Component} component - 日期或时间控件
 * @param {object|undefined} scope - 表格主题
 * @returns {import('vue').VNode} 日期或时间控件节点
 */
function renderPicker(props, slots, component, scope) {
  const { clearable, popperClass, ...rest } = mapPopup(
    model(props, 'value', (value) => (value === '' ? null : value)),
  );

  return h(
    component,
    {
      ...withPopupTheme(rest, scope),
      allowClear: booleanAttr(clearable) ?? rest.allowClear,
      classes: {
        popup: { root: popupClass(scope, popperClass) },
      },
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
    placement,
    popperClass,
    'onUpdate:visible': update,
    ...rest
  } = mapPopup(props);

  const spreadsheet = scope?.theme === 'spreadsheet';

  const popupWidth = width ?? (spreadsheet ? 160 : undefined);

  const root = popupClass(
    scope,
    normalizeClass([
      popperClass,
      spreadsheet && 'clarity-antdv-next-popup--spreadsheet',
    ]),
  );

  const content = slots.content ?? slots.default;

  if (visible) stampPopupTheme(scope);

  return h(
    Popover,
    {
      ...withPopupTheme(rest, scope, 'afterOpenChange'),
      open: visible,
      trigger: trigger === 'manual' ? [] : trigger,
      placement: Object.hasOwn(placements, placement)
        ? placements[placement]
        : placement,
      classes: { root },
      arrow: booleanAttr(showArrow) ?? rest.arrow,
      destroyOnHidden: persistent === false ? true : rest.destroyOnHidden,
      'onUpdate:open': update,
    },
    {
      default: slots.reference,
      ...(content && {
        content: () =>
          popupWidth == null
            ? content()
            : h(
                'div',
                {
                  style: {
                    width:
                      typeof popupWidth === 'number'
                        ? `${popupWidth}px`
                        : popupWidth,
                  },
                },
                content(),
              ),
      }),
    },
  );
}

/**
 * 将 Site 与共享表格控件契约接入 Antdv Next。
 * @returns {object} 共享组件、示例组件及全局工具的适配映射
 */
export function createAdapter() {
  const selectV2 = wrap(
    'SelectV2',
    (props, slots, scope) => renderSelect(props, slots, true, scope),
    true,
  );

  return {
    Icon: wrap('Icon', ({ name, color, size, style, ...props }, slots) =>
      h(
        'span',
        {
          ...props,
          class: [props.class, 'anticon'],
          style: [
            style,
            { color, fontSize: typeof size === 'number' ? `${size}px` : size },
          ],
        },
        slots.default?.() ??
          (name === 'loading' ? [h(Spin, { size: 'small' })] : []),
      ),
    ),
    Button: wrap('Button', ({ type, plain, text, link, ...props }, slots) => {
      const color = buttonColors[type];

      let variant;

      if (booleanAttr(link)) variant = 'link';
      else if (booleanAttr(text)) variant = 'text';
      else if (booleanAttr(plain)) variant = 'outlined';

      return h(
        Button,
        {
          ...props,
          autoInsertSpace: props.autoInsertSpace ?? false,
          type: color ? undefined : type,
          color: props.color ?? color ?? (variant && 'default'),
          variant: props.variant ?? variant ?? (color && 'solid'),
        },
        slots,
      );
    }),
    Input: wrap('Input', (props, slots) => {
      if (props.type !== 'textarea') return renderInput(props, slots, Input);

      const { type, ...rest } = props;

      return renderInput(rest, slots, TextArea);
    }),
    Textarea: wrap('Textarea', (props, slots) =>
      renderInput(props, slots, TextArea),
    ),
    InputNumber: wrap('InputNumber', ({ controlsPosition, ...props }, slots) =>
      h(InputNumber, model(props), slots),
    ),
    Select: selectV2,
    SelectV2: selectV2,
    StandardSelect: wrap(
      'StandardSelect',
      (props, slots, scope) => renderSelect(props, slots, false, scope),
      true,
    ),
    Option: SelectOption,
    Checkbox: wrap('Checkbox', ({ size, onChange, ...props }, slots) =>
      h(
        Checkbox,
        {
          ...model(props, 'checked'),
          onChange:
            onChange &&
            ((event) =>
              dispatch(
                onChange,
                event.target.checked,
                event.nativeEvent ?? event,
              )),
        },
        slots,
      ),
    ),
    CheckboxGroup: wrap('CheckboxGroup', ({ size, ...props }, slots) =>
      h(CheckboxGroup, model(props), slots),
    ),
    Radio: wrap('Radio', ({ size, modelValue, ...props }, slots) =>
      h(Radio, { ...props, checked: modelValue === props.value }, slots),
    ),
    Switch: wrap('Switch', (props, slots) =>
      h(Switch, model(props, 'checked'), slots),
    ),
    Segmented: wrap('Segmented', (props, slots) =>
      h(Segmented, model(props), slots),
    ),
    Tag: wrap('Tag', ({ type, effect, size, ...props }, slots) =>
      h(
        Tag,
        {
          ...props,
          color: props.color ?? statusColors[type],
          variant:
            props.variant ?? (effect === 'plain' ? 'outlined' : undefined),
        },
        slots,
      ),
    ),
    Popover: wrap('Popover', renderPopover, true),

    DatePicker: wrap(
      'DatePicker',
      (props, slots, scope) => renderPicker(props, slots, DatePicker, scope),
      true,
    ),
    TimePicker: wrap(
      'TimePicker',
      (props, slots, scope) => renderPicker(props, slots, TimePicker, scope),
      true,
    ),
    Slider: wrap(
      'Slider',
      (
        {
          size,
          showTooltip,
          formatTooltip,
          onChange,
          onChangeComplete,
          ...props
        },
        slots,
      ) =>
        h(
          Slider,
          {
            ...model(props),
            tooltip: {
              ...(showTooltip === false && { open: false }),
              formatter: formatTooltip,
              ...props.tooltip,
            },
            // Antdv change fires during the drag; Clarity commits on release.
            onChangeComplete: (value) => {
              dispatch(onChange, value);
              dispatch(onChangeComplete, value);
            },
          },
          slots,
        ),
    ),
    Loading: wrap('Loading', ({ loading }, slots) =>
      h(
        Spin,
        {
          spinning: !!loading,
          classes: { root: 'clarity-ui-loading-host' },
        },
        { default: () => slots.default?.() },
      ),
    ),
    MessageBox: {
      confirm(message, title, options = {}) {
        return new Promise((resolve, reject) => {
          Modal.confirm({
            ...options,
            title: title ?? options.title,
            content: message,
            onOk: () => resolve(true),
            onCancel: () => reject(new Error('cancel')),
          });
        });
      },
    },
  };
}
