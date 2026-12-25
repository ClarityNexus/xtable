import { provide, inject, h } from 'vue';

export const MdCheckboxStub = {
  name: 'MdCheckboxStub',
  props: {
    modelValue: { type: Boolean, default: false },
    indeterminate: { type: Boolean, default: false },
    disabled: { type: Boolean, default: false },
    size: { type: String, default: undefined },
  },
  emits: ['change'],
  setup(props, { emit }) {
    return () =>
      h('input', {
        type: 'checkbox',
        class: 'md-checkbox-stub',
        checked: props.modelValue,
        disabled: props.disabled,
        onChange: (e) => emit('change', e.target.checked, e),
      });
  },
};

export const MdRadioStub = {
  name: 'MdRadioStub',
  props: {
    modelValue: { type: [String, Number, Boolean], default: undefined },
    value: { type: [String, Number, Boolean], default: undefined },
    disabled: { type: Boolean, default: false },
  },
  setup(props) {
    return () =>
      h('input', {
        type: 'radio',
        class: 'md-radio-stub',
        checked: props.modelValue === props.value,
        disabled: props.disabled,
      });
  },
};

export const genericButtonStub = (name) => ({
  name,
  inheritAttrs: true,
  props: { disabled: Boolean },
  setup(props, { slots }) {
    return () =>
      h('button', { class: `${name}-stub`, disabled: props.disabled }, [
        slots.default?.(),
        slots.icon?.(),
      ]);
  },
});

export const genericStub = (name) => ({
  name,
  setup(_, { slots }) {
    return () => h('div', { class: `${name}-stub` }, slots.default?.());
  },
});

export const globalConfig = {
  components: {
    'md-checkbox': MdCheckboxStub,
    'md-radio': MdRadioStub,
    'md-checkbox-group': genericStub('md-checkbox-group'),
    'md-button': genericStub('md-button'),
    'md-tooltip': genericStub('md-tooltip'),
    Tooltip: genericStub('Tooltip'),
    Popper: genericStub('Popper'),
    'md-popover': genericStub('md-popover'),
    'md-select-v2': genericStub('md-select-v2'),
    'md-image': genericStub('md-image'),
    'md-icon': genericStub('md-icon'),
  },
  directives: {
    loading: { mounted() {}, updated() {} },
  },
};

/**
 * 构造单元测试用的轻量 UI 适配器组件集（Input / Select / Checkbox 等）。
 * @returns {Record<string, object>} 可挂到 Vue app 的组件映射
 */
export function createUiAdapterFixture() {
  const checkboxGroupKey = Symbol('fixture-checkbox-group');
  const Input = {
    props: ['modelValue', 'type', 'disabled', 'size'],
    emits: ['update:modelValue', 'change'],
    setup(props, { emit }) {
      /**
       * @param {Event} event - 原生 input/change 事件
       * @returns {void}
       */
      function update(event) {
        const text = event.target.value;
        const value =
          props.type === 'number' ? (text === '' ? null : Number(text)) : text;
        emit('update:modelValue', value);
        emit('change', value);
      }
      return () =>
        h(props.type === 'textarea' ? 'textarea' : 'input', {
          type: props.type || 'text',
          value: props.modelValue ?? '',
          disabled: props.disabled,
          onInput: update,
          onChange: update,
        });
    },
  };
  const Select = {
    props: [
      'modelValue',
      'options',
      'disabled',
      'multiple',
      'placeholder',
      'size',
    ],
    emits: ['update:modelValue', 'change'],
    setup(props, { emit }) {
      /**
       * @param {Event} event - 原生 change 事件
       * @returns {void}
       */
      function update(event) {
        const options = choices();
        const values = [...event.target.selectedOptions].map(
          (option) => options[option.index]?.value,
        );
        const value = props.multiple ? values : values[0];
        emit('update:modelValue', value);
        emit('change', value);
      }
      /**
       * @returns {Array<{ value: *, label?: string, disabled?: boolean }>} 含可选 placeholder 的选项列表
       */
      function choices() {
        const options = props.options || [];
        return props.placeholder &&
          !options.some((option) => option.value === '')
          ? [{ value: '', label: props.placeholder }, ...options]
          : options;
      }
      return () =>
        h(
          'select',
          {
            disabled: props.disabled,
            multiple: props.multiple,
            onChange: update,
          },
          choices().map((option) =>
            h(
              'option',
              {
                value: option.value,
                disabled: option.disabled,
                selected: props.multiple
                  ? props.modelValue?.includes(option.value)
                  : Object.is(props.modelValue, option.value),
              },
              option.label,
            ),
          ),
        );
    },
  };
  const Checkbox = {
    props: ['modelValue', 'value', 'disabled', 'indeterminate'],
    emits: ['update:modelValue', 'change'],
    setup(props, { emit, slots }) {
      const group = inject(checkboxGroupKey, null);
      /**
       * @param {Event} event - 原生 change 事件
       * @returns {void}
       */
      function update(event) {
        const checked = event.target.checked;
        if (group)
          group.update(
            checked
              ? [...group.props.modelValue, props.value]
              : group.props.modelValue.filter(
                  (value) => !Object.is(value, props.value),
                ),
          );
        emit('update:modelValue', checked);
        emit('change', checked, event);
      }
      return () =>
        h('label', [
          h('input', {
            type: 'checkbox',
            checked: group
              ? group.props.modelValue.includes(props.value)
              : props.modelValue,
            disabled: props.disabled,
            indeterminate: props.indeterminate,
            onChange: update,
          }),
          slots.default?.(),
        ]);
    },
  };
  const Button = {
    props: ['disabled'],
    setup(props, { slots }) {
      return () =>
        h('button', { type: 'button', disabled: props.disabled }, [
          slots.icon?.(),
          slots.default?.(),
        ]);
    },
  };
  return {
    Button,
    Input,
    InputNumber: {
      setup:
        (_, { attrs }) =>
        () =>
          h(Input, { ...attrs, type: 'number' }),
      inheritAttrs: false,
    },
    DatePicker: {
      setup:
        (_, { attrs }) =>
        () =>
          h(Input, { ...attrs, type: 'date' }),
      inheritAttrs: false,
    },
    TimePicker: {
      setup:
        (_, { attrs }) =>
        () =>
          h(Input, { ...attrs, type: 'time' }),
      inheritAttrs: false,
    },
    Select,
    Segmented: Select,
    Checkbox,
    CheckboxGroup: {
      props: { modelValue: { type: Array, default: () => [] } },
      emits: ['update:modelValue'],
      setup(props, { emit, slots }) {
        provide(checkboxGroupKey, {
          props,
          update: (value) => emit('update:modelValue', value),
        });
        return () => h('div', slots.default?.());
      },
    },
    Radio: {
      props: ['modelValue', 'value', 'disabled'],
      setup: (props) => () =>
        h('input', {
          type: 'radio',
          checked: Object.is(props.modelValue, props.value),
          disabled: props.disabled,
        }),
    },
    Icon: {
      setup:
        (_, { slots }) =>
        () =>
          h('span', slots.default?.()),
    },
    Popover: {
      props: ['visible'],
      setup:
        (props, { slots }) =>
        () =>
          h('div', [
            slots.reference?.(),
            props.visible ? slots.default?.() : null,
          ]),
    },
    FixedSizeList: {
      props: ['data', 'total'],
      setup:
        (props, { slots }) =>
        () =>
          h(
            'div',
            Array.from({ length: props.total }, (_, index) =>
              slots.default?.({ data: props.data, index }),
            ),
          ),
    },
    Slider: Input,
    MessageBox: { confirm: async () => true },
    Loading: {
      props: { loading: { type: Boolean, default: false } },
      setup(props, { slots }) {
        return () =>
          h(
            'div',
            {
              class: 'clarity-ui-loading-host',
              'data-test-loading': String(!!props.loading),
            },
            slots.default?.(),
          );
      },
    },
  };
}

export const testUiAdapter = {
  ...createUiAdapterFixture(),
  Button: genericButtonStub('ui-button'),
  Checkbox: MdCheckboxStub,
  Radio: MdRadioStub,
};
