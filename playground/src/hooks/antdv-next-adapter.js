import { shallowRef, inject, h, camelize, normalizeClass } from 'vue';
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
} from 'antdv-next';
import { ElLoadingDirective, ElMessageBox } from 'element-plus';
import { THEME_SCOPE_KEY } from '@clarity/shared';
import './antdv-next-adapter.css';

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
 * 创建转发属性、插槽和焦点方法的控件包装。
 * @param {string} name - 共享控件名
 * @param {Function} renderControl - 控件渲染函数
 * @param {boolean} themed - 是否读取表格主题
 * @returns {import('vue').Component} 控件包装组件
 */
function wrap(name, renderControl, themed = false) {
  return {
    name: `UiAntdvNext${name}`,
    inheritAttrs: false,
    setup(_, { attrs, slots, expose }) {
      const themeScope = themed ? inject(THEME_SCOPE_KEY, null) : null;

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

        return renderControl(
          { ...props, ref: controlRef },
          slots,
          themeScope?.value,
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
 * @returns {import('vue').VNode} 选择器节点
 */
function renderSelect(props, slots, virtual) {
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
      ...rest,
      mode,
      showSearch: booleanAttr(filterable)
        ? { optionFilterProp: 'label' }
        : rest.showSearch,
      allowClear: booleanAttr(clearable) ?? rest.allowClear,
      virtual: rest.virtual ?? virtual,
      listHeight: height ?? rest.listHeight,
      listItemHeight: itemHeight ?? rest.listItemHeight,
      maxTagCount: collapsed ? 1 : rest.maxTagCount,
      ...(popperClass && { classes: { popup: { root: popperClass } } }),
    },
    selectSlots,
  );
}

/**
 * 将空字符串转为日期控件的空值
 * @param {object} props - 共享日期属性
 * @param {object} slots - 日期控件插槽
 * @param {import('vue').Component} component - 日期或时间控件
 * @returns {import('vue').VNode} 日期或时间控件节点
 */
function renderPicker(props, slots, component) {
  const { clearable, ...rest } = model(props, 'value', (value) =>
    value === '' ? null : value,
  );

  return h(
    component,
    {
      ...rest,
      allowClear: booleanAttr(clearable) ?? rest.allowClear,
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

  const root = normalizeClass([
    popperClass,
    spreadsheet && 'clarity-antdv-next-popup--spreadsheet',
  ]);

  const content = slots.content ?? slots.default;

  return h(
    Popover,
    {
      ...rest,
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
 * 将 Playground 与共享表格控件契约接入 Antdv Next。
 * @returns {object} 共享组件、示例组件及全局工具的适配映射
 */
export function createAntdvNextAdapter() {
  const selectV2 = wrap('SelectV2', (props, slots) =>
    renderSelect(props, slots, true),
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
    StandardSelect: wrap('StandardSelect', (props, slots) =>
      renderSelect(props, slots, false),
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
    DatePicker: wrap('DatePicker', (props, slots) =>
      renderPicker(props, slots, DatePicker),
    ),
    TimePicker: wrap('TimePicker', (props, slots) =>
      renderPicker(props, slots, TimePicker),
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
    // The existing table directive and confirmation callers use Element's contracts.
    LoadingDirective: ElLoadingDirective,
    MessageBox: ElMessageBox,
  };
}
