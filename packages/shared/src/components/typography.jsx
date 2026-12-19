import {
  ref,
  computed,
  getCurrentInstance,
  onBeforeUnmount,
  onDeactivated,
  h,
} from 'vue';
import { useClipboard, useTimeoutFn } from '@vueuse/core';
import { ELLIPSIS_STR } from '../constants/typography';
import { isLegacyFirefox } from '../utils/browser';
import { createPopper } from '../services/create-popper';
import { getScrollerContainer } from '../utils/dom-scroll';
import {
  checkOverflowByRange,
  checkOverflowByScroll,
} from '../utils/typography-overflow';
import { useLocale } from '../hooks/use-locale';
import { useTypographyMeasure } from '../hooks/use-typography-measure';
import { useUI } from './ui';
import Tooltip from './tooltip';

/** 复制图标的 SVG 路径 */
const COPY_PATH = 'M5 3h8v10H5zM3 5H2v10h8v-1H3zM6 4v8h6V4z';

/** 复制成功状态图标的 SVG 路径 */
const CHECK_PATH = 'm6.2 11.7-3.9-3.9 1.1-1.1 2.8 2.8 6.4-6.4 1.1 1.1z';

/**
 * 文本修饰属性到语义标签的映射
 * @type {Record<string, string>}
 */
const typographyTag = {
  mark: 'mark',
  code: 'code',
  keyboard: 'kbd',
  underline: 'u',
  delete: 'del',
  strong: 'strong',
  italic: 'i',
};

/**
 * 参与语义标签包装的文本修饰属性列表
 * @type {Array<string>}
 */
const typographyTagKeys = Object.keys(typographyTag);

/**
 * 按启用的文本修饰属性逐层包装语义标签
 * @param {{
 *   mark?: boolean,
 *   code?: boolean,
 *   keyboard?: boolean,
 *   underline?: boolean,
 *   delete?: boolean,
 *   strong?: boolean,
 *   italic?: boolean
 * }} props - 文本修饰属性
 * @param {import('vue').VNodeChild} children - 原始子节点
 * @returns {import('vue').VNodeChild} 原始子节点或包装后的节点列表
 */
function wrap(props, children) {
  const active = [...typographyTagKeys].filter((k) => props[k]);

  if (!active.length) return children;

  return active.reduce(
    (prev, cur) => [h(typographyTag[cur], {}, prev)],
    children,
  );
}

/**
 * 复制指定文本并显示复制状态的内部按钮组件
 */
const TypographyCopyable = {
  name: 'TypographyCopyable',
  inheritAttrs: false,
  props: {
    /**
     * 复制开关或配置，内部复制按钮读取规范化后的 text
     */
    copyable: {
      type: [Boolean, Object],
      default: false,
    },
  },
  setup(props) {
    const UI = useUI();

    const { copy, copied } = useClipboard({
      legacy: true,
    });

    const { t } = useLocale();

    const { stop } = useTimeoutFn(() => {
      copied.value = false;
    }, 1000);

    /**
     * 阻止点击默认行为和传播，并复制配置中的文本
     * @param {MouseEvent} e - 复制按钮点击事件
     */
    function onCopyClick(e) {
      e.preventDefault();
      e.stopPropagation();
      copy(props.copyable.text);
    }

    onDeactivated(stop);

    onBeforeUnmount(stop);

    return () => {
      return (
        <Tooltip
          content={t(`clarity.typography.${copied.value ? 'copied' : 'copy'}`)}
          placement="top"
        >
          <UI.Icon
            class="clarity-typography-copy"
            onClick={onCopyClick}
          >
            <svg
              viewBox="0 0 16 16"
              focusable="false"
              data-icon={copied.value ? 'check' : 'copy'}
              width="1em"
              height="1em"
              fill="currentColor"
              aria-hidden="true"
            >
              <path
                d={copied.value ? CHECK_PATH : COPY_PATH}
                fill-rule="evenodd"
              ></path>
            </svg>
          </UI.Icon>
        </Tooltip>
      );
    };
  },
};

// --- 核心组件：Typography ---
/** 核心组件与文本变体共用的运行时属性定义 */
const typographyPropOptions = {
  /** 文本根节点的原生标签名 */
  tag: {
    type: String,
    default: 'span',
  },
  /** 控制文本语义颜色的状态类型 */
  type: {
    /** @type {import('vue').PropType<import('../types').TypographyProps['type']>} */
    type: String,
    default: 'default',
    /**
     * 校验文本状态是否为支持的语义颜色类型
     * @param {string} value - 待校验的状态类型
     * @returns {boolean} 是否为支持的类型
     */
    validator(value) {
      return [
        'default',
        'secondary',
        'primary',
        'success',
        'warning',
        'danger',
      ].includes(value);
    },
  },
  /** 是否使用 mark 标签包装文本 */
  mark: {
    type: Boolean,
    default: false,
  },
  /** 预格式化开关声明，当前渲染未使用此属性 */
  pre: {
    type: Boolean,
    default: false,
  },
  /** 是否使用 code 标签包装文本 */
  code: {
    type: Boolean,
    default: false,
  },
  /** 是否使用 kbd 标签包装文本 */
  keyboard: {
    type: Boolean,
    default: false,
  },
  /** 是否使用 u 标签包装文本 */
  underline: {
    type: Boolean,
    default: false,
  },
  /** 是否使用 del 标签包装文本 */
  delete: {
    type: Boolean,
    default: false,
  },
  /** 是否使用 strong 标签包装文本 */
  strong: {
    type: Boolean,
    default: false,
  },
  /** 是否使用 i 标签包装文本 */
  italic: {
    type: Boolean,
    default: false,
  },
  /** 文本省略开关或配置，提示内容未指定时使用原始文本。 */
  ellipsis: {
    /** @type {import('vue').PropType<import('../types').TypographyProps['ellipsis']>} */
    type: [Boolean, Object],
    default: false,
  },
  /** 复制开关或自定义复制文本配置，未指定 text 时复制原始文本 */
  copyable: {
    /** @type {import('vue').PropType<import('../types').TypographyProps['copyable']>} */
    type: [Boolean, Object],
    default: false,
  },
  /** 非空真值时作为文本内容，否则读取默认插槽中的文本 */
  content: {
    type: [String, Number, Boolean],
    default: '',
  },
  /** 文本省略提示的默认定位方向，可由 ellipsis 配置覆盖 */
  placement: {
    type: String,
    default: 'top',
    /**
     * 校验省略提示的位置是否为支持的浮层位置
     * @param {string} value - 待校验的浮层位置
     * @returns {boolean} 是否为支持的位置
     */
    validator(value) {
      return [
        'top',
        'top-start',
        'top-end',
        'bottom',
        'bottom-start',
        'bottom-end',
        'left',
        'left-start',
        'left-end',
        'right',
        'right-start',
        'right-end',
      ].includes(value);
    },
  },
  /** 文本省略提示的默认皮肤，可由 ellipsis 配置覆盖 */
  effect: {
    type: String,
    default: 'dark',
    validator: (v) => ['dark', 'light'].includes(v),
  },
  /** 文本省略提示的默认附加类名，可由 ellipsis 配置覆盖 */
  popperClass: {
    type: String,
    default: '',
  },
  /** 文本省略提示透传的 Popper 定位配置 */
  popperOptions: {
    /** @type {import('vue').PropType<import('../types').TypographyProps['popperOptions']>} */
    type: Object,
    default: () => ({}),
  },
  /** 是否阻止文本点击事件传播 */
  stopPropagation: {
    type: Boolean,
    default: true,
  },
  /**
   * 是否显示禁用样式并禁止文本点击通知和省略提示
   */
  disabled: {
    type: Boolean,
    default: false,
  },
};

/**
 * 对外默认导出的核心文本组件
 */
const Typography = {
  name: 'Typography',
  inheritAttrs: false,
  props: typographyPropOptions,
  emits: [
    /** 未禁用时通知文本被点击，事件类型由公开组件契约定义。 */
    'click',
  ],
  setup(props, { attrs, slots, emit }) {
    const vm = getCurrentInstance();

    const tRef = ref();

    let removePopper = null;

    // --- 派生 ---
    const children = computed(() => {
      if (props.content) return String(props.content).trim();

      const vnodes = slots.default?.() ?? [];

      return vnodes
        .map((vnode) =>
          typeof vnode.children === 'string' ? vnode.children : '',
        )
        .join('');
    });

    const ellipsis = computed(() => {
      if (!props.ellipsis) return false;

      return {
        rows: 1,
        suffixCount: 0,
        tooltip: '',
        placement: props.placement,
        effect: props.effect,
        popperClass: props.popperClass,
        popperOptions: props.popperOptions,
        ...(typeof props.ellipsis === 'object' ? props.ellipsis : null),
      };
    });

    const copyable = computed(() => {
      if (!props.copyable) return false;

      return {
        text: children.value,
        ...(typeof props.copyable === 'object' ? props.copyable : null),
      };
    });

    const isMeasureMode = computed(
      () => !!ellipsis.value && (ellipsis.value.suffixCount ?? 0) > 0,
    );

    const lineCount = computed(() =>
      ellipsis.value ? ellipsis.value.rows : 1,
    );

    const classes = computed(() => {
      const { type, disabled } = props;

      return [
        'clarity-typography',
        {
          [`clarity-typography-${type}`]: type,
          [`clarity-typography-ellipsis`]: !!ellipsis.value,
          [`clarity-typography-ellipsis-single-line`]:
            !!ellipsis.value && lineCount.value === 1,
          [`clarity-typography-copyable`]: !!copyable.value,
          [`clarity-typography-ellipsis-multiple-line`]:
            !!ellipsis.value && lineCount.value > 1,
          [`clarity-typography-disabled`]: disabled,
        },
      ];
    });

    const styles = computed(() => ({
      WebkitLineClamp:
        !!ellipsis.value && lineCount.value > 1 ? lineCount.value : undefined,
    }));

    const measureState = useTypographyMeasure({
      tRef,
      ellipsis,
      children,
      copyable,
      isMeasureMode,
    });

    // --- Popper 创建与销毁 ---
    /**
     * 清理当前命令式省略提示并释放清理函数引用
     */
    function doDestroy() {
      removePopper?.();
      removePopper = null;
    }

    /**
     * 按省略配置创建提示浮层，替换已有提示并在容器滚动时清理
     * @param {Element} trigger - 提示参考元素
     * @param {import('vue').VNodeChild} content - 提示内容
     */
    function showTooltip(trigger, content) {
      doDestroy();

      const { placement, effect, popperClass, popperOptions } = ellipsis.value;

      removePopper = createPopper({
        props: {
          placement,
          effect,
          offset: 5,
          popperClass,
          popperOptions,
        },
        trigger,
        slots: {
          content: () => content,
        },
        scrollContainer: getScrollerContainer(tRef.value),
        app: vm,
      });
    }

    // --- 样式模式悬停溢出检测 ---
    /**
     * 在 CSS 省略模式下懒检测溢出，按检测结果显示或清理提示
     * @param {MouseEvent} evt - 鼠标进入事件
     */
    function onMouseEnter(evt) {
      if (props.disabled || !ellipsis.value) return;

      const el = tRef.value;

      const { rows: ellipsisRows, tooltip } = ellipsis.value;

      const tooltipContent = tooltip || el.textContent;

      let shouldShow = false;

      if (tooltip) {
        shouldShow = true;
      } else if (isLegacyFirefox()) {
        shouldShow = checkOverflowByRange(el);
      } else {
        shouldShow = checkOverflowByScroll(el, ellipsisRows);
      }

      const trigger = evt.currentTarget ?? el;

      if (shouldShow) {
        showTooltip(trigger, tooltipContent);
      } else {
        doDestroy();
      }
    }

    // --- 事件处理 ---
    /**
     * 按配置阻止传播，未禁用时发送文本点击事件
     * @param {MouseEvent} evt - 文本点击事件
     */
    function onClick(evt) {
      if (props.stopPropagation) evt.stopPropagation();

      if (props.disabled) return;

      emit('click', evt);
    }

    // --- 测量模式溢出提示 ---
    /**
     * 测量模式下仅在确实省略时显示完整文本或配置的提示内容
     * @param {MouseEvent} evt - 鼠标进入事件
     */
    function onMeasureMouseEnter(evt) {
      if (props.disabled || !measureState.ellipsis.value || !ellipsis.value)
        return;

      const { tooltip } = ellipsis.value;

      showTooltip(evt.currentTarget, tooltip || children.value);
    }

    const mouseenterHandler = computed(() => {
      if (isMeasureMode.value) return onMeasureMouseEnter;

      if (ellipsis.value) return onMouseEnter;

      return undefined;
    });

    onBeforeUnmount(() => {
      doDestroy();
    });

    return () => {
      const textNode =
        isMeasureMode.value && measureState.ellipsis.value ? (
          <>
            {measureState.content.value}
            <span aria-hidden="true">{ELLIPSIS_STR}</span>
            {measureState.suffix.value}
          </>
        ) : (
          <>{children.value}</>
        );

      return (
        <props.tag
          {...attrs}
          ref={tRef}
          class={[...classes.value, attrs.class]}
          style={{ ...styles.value, ...attrs.style }}
          onMouseenter={mouseenterHandler.value}
          onClick={onClick}
        >
          {wrap(props, textNode)}
          {copyable.value && <TypographyCopyable copyable={copyable.value} />}
        </props.tag>
      );
    };
  },
};

// --- 变体工厂函数 ---
/**
 * 创建固定标签并复用核心文本属性的组件变体
 * @param {string} name - 变体组件名称
 * @param {string} tag - 固定的原生标签
 * @param {Record<string, *>} [defaultProps] - 透传的变体默认属性，默认为空对象
 * @returns {import('vue').ComponentOptions} 文本变体的运行时组件选项
 */
function createTypographyVariant(name, tag, defaultProps = {}) {
  return {
    name,
    inheritAttrs: false,
    props: typographyPropOptions,
    setup(props, { attrs, slots }) {
      return () => {
        const typographyProps = {
          ...defaultProps,
          ...props,
          ...attrs,
          tag,
        };

        return (
          <Typography
            {...typographyProps}
            v-slots={slots}
          />
        );
      };
    },
  };
}

// --- 变体组件 ---
/**
 * 按标题级别生成 h1 至 h6 标签的文本变体
 */
const TypographyTitle = {
  name: 'TypographyTitle',
  inheritAttrs: false,
  props: {
    /** 决定标题标签的级别，允许一至六 */
    level: {
      /** @type {import('vue').PropType<import('../types').TypographyTitleProps['level']>} */
      type: Number,
      default: 1,
      /**
       * 校验标题级别是否介于一至六
       * @param {number} value - 待校验的标题级别
       * @returns {boolean} 是否为有效标题级别
       */
      validator(value) {
        return [1, 2, 3, 4, 5, 6].includes(value);
      },
    },
    ...typographyPropOptions,
  },
  setup(props, { attrs, slots }) {
    return () => {
      const tag = `h${props.level ?? 1}`;

      const typographyProps = {
        ...props,
        ...attrs,
        tag,
      };

      return (
        <Typography
          {...typographyProps}
          v-slots={slots}
        />
      );
    };
  },
};

/**
 * 使用 div 标签渲染的段落文本变体
 */
const TypographyParagraph = createTypographyVariant(
  'TypographyParagraph',
  'div',
);

/**
 * 使用 a 标签并传入 primary 默认颜色的链接文本变体
 */
const TypographyLink = createTypographyVariant('TypographyLink', 'a', {
  type: 'primary',
});

/**
 * 使用 span 标签渲染的行内文本变体
 */
const TypographyText = createTypographyVariant('TypographyText', 'span');

export { TypographyTitle, TypographyParagraph, TypographyLink, TypographyText };

export default Typography;
