import {
  ref,
  computed,
  watch,
  nextTick,
  cloneVNode,
  Fragment,
  Teleport,
  Comment,
  Text,
} from 'vue';
import { usePopper } from '../hooks/use-popper';
import { usePopperTrigger } from '../hooks/use-popper-trigger';
import { useThemeScope } from '../hooks/use-theme-scope';

/**
 * 递归查找插槽中首个非文本、非注释节点，展开 Fragment 子节点
 * @param {(() => Array<import('vue').VNodeChild>|import('vue').VNodeChild)|undefined} [slot] - 要读取的插槽函数
 * @returns {import('vue').VNode|null} 首个可用虚拟节点，无节点时为 null
 */
function firstElementVNode(slot) {
  const nodes = (slot?.() || []).filter(
    (node) => node && node.type !== Comment && node.type !== Text,
  );

  for (const node of nodes) {
    if (node.type === Fragment) {
      const child = firstElementVNode(() =>
        Array.isArray(node.children) ? node.children : [],
      );

      if (child) return child;
    } else {
      return node;
    }
  }

  return null;
}

/**
 * 克隆触发节点并收集其根元素，同时回写原有引用
 * @param {import('vue').VNode} vnode - 触发元素的虚拟节点
 * @param {import('vue').Ref<Element|null>} referenceRef - 保存参考元素的响应式引用
 * @returns {import('vue').VNode} 附加引用收集逻辑的虚拟节点
 */
function withReferenceRef(vnode, referenceRef) {
  const existing = vnode.ref;

  return cloneVNode(vnode, {
    /**
     * 收集原生元素或组件根元素，并同步原节点引用
     * @param {Element|import('vue').ComponentPublicInstance|null} el - 节点元素或组件实例
     */
    ref: (el) => {
      referenceRef.value = el?.$el ?? el ?? null;

      if (typeof existing === 'function') existing(el);
      else if (existing && typeof existing === 'object') existing.value = el;
    },
  });
}

export default {
  name: 'Popper',
  inheritAttrs: false,
  props: {
    /** 受控可见状态，未指定时由触发交互维护内部状态 */
    visible: { type: Boolean, default: undefined },
    /**
     * 浮层触发方式，数组用于组合 hover、click、focus 等方式
     * @type {string|Array<string>}
     */
    trigger: { type: [String, Array], default: 'hover' },
    /** 浮层相对于参考元素的首选定位方向 */
    placement: { type: String, default: 'bottom' },
    /**
     * 浮层间距，数组依次指定横向偏移和主轴间距
     * @type {number|Array<number>}
     */
    offset: { type: [Number, Array], default: 12 },
    /** Popper 使用的 CSS 定位策略 */
    strategy: { type: String, default: 'fixed' },
    /** 是否禁用触发交互并阻止显示请求 */
    disabled: { type: Boolean, default: false },
    /** 是否渲染箭头并启用对应定位修饰器 */
    showArrow: { type: Boolean, default: true },
    /** 浮层皮肤，none 使用不带提示框皮肤的样式 */
    effect: {
      type: String,
      default: 'dark',
      validator: (value) => ['dark', 'light', 'none'].includes(value),
    },
    /** 无 content 插槽时显示的文本或数值内容 */
    content: { type: [String, Number], default: '' },
    /**
     * 浮层附加类名，支持类名字符串、类名数组及调用方定义的动态类名映射
     * @type {string|Array<string|Record<string, boolean>>|Record<string, boolean>}
     */
    popperClass: { type: [String, Array, Object], default: '' },
    /**
     * 透传的 Popper 定位配置，修饰器追加到基础配置
     * @type {Partial<import('@popperjs/core').Options>|null}
     */
    popperOptions: { type: Object, default: null },
    /**
     * 替代触发节点的真实元素或虚拟定位参考对象
     * @type {Element|import('@popperjs/core').VirtualElement|null}
     */
    virtualRef: { type: Object, default: null },
    /**
     * 浮层 Teleport 目标的选择器或 DOM 元素
     * @type {string|HTMLElement}
     */
    appendTo: { type: [String, Object], default: 'body' },
    /** 悬停触发时是否允许移入浮层并延迟隐藏 */
    enterable: { type: Boolean, default: true },
    /** 悬停或聚焦触发显示的延迟，单位为毫秒 */
    showAfter: { type: Number, default: 0 },
    /** 调度隐藏时的延迟，单位为毫秒 */
    hideAfter: { type: Number, default: 200 },
    /** 最大宽度配置，true 限制为半个视口，false 不限制，字符串为 CSS 值 */
    maxWidth: { type: [Boolean, String], default: true },
    /** 浮层根元素的层叠顺序 */
    zIndex: { type: Number, default: 2000 },
    /** 浮层根元素的无障碍角色 */
    role: { type: String, default: 'tooltip' },
    /**
     * 追加到基础定位配置中的 Popper 修饰器列表，选项由各修饰器定义
     * @type {Array<Partial<import('@popperjs/core').Modifier<string, object>>>}
     */
    modifiers: { type: Array, default: () => [] },
  },
  emits: [
    /**
     * 请求更新浮层可见状态
     * @param {boolean} next - 期望的可见状态，true 表示显示，false 表示隐藏
     */
    'update:visible',
    /**
     * 非受控浮层切换为显示时通知
     */
    'show',
    /**
     * 非受控浮层切换为隐藏时通知
     */
    'hide',
  ],
  setup(props, { slots, emit, expose, attrs }) {
    const referenceRef = ref(null);

    const floatingRef = ref(null);

    const arrowRef = ref(null);

    const referenceEl = computed(
      () => props.virtualRef || referenceRef.value || null,
    );

    const themeScope = useThemeScope(referenceEl);

    const {
      triggers,
      isVisible,
      show,
      hide,
      toggle,
      clearTimers,
      scheduleHide,
    } = usePopperTrigger(props, { referenceEl, floatingRef, emit });

    const classes = computed(() => {
      const { size } = themeScope.value;

      const tooltip = props.effect !== 'none';

      return [
        'clarity-popper',
        size && `clarity-popper--${size}`,
        tooltip ? 'clarity-popper--tooltip' : 'clarity-popper--plain',
        tooltip && `clarity-popper--${props.effect}`,
        props.showArrow && 'clarity-popper--has-arrow',
        props.popperClass,
      ];
    });

    const modifiers = computed(() => {
      const list = [...(props.modifiers || [])];

      if (props.showArrow && arrowRef.value) {
        list.push({
          name: 'arrow',
          options: { element: arrowRef.value, padding: 6 },
        });
      }

      return list;
    });

    const { update } = usePopper({
      reference: () => referenceEl.value,
      floating: floatingRef,
      visible: () => isVisible.value,
      placement: () => props.placement,
      offset: () => props.offset,
      strategy: () => props.strategy,
      maxWidth: () => props.maxWidth,
      modifiers,
      popperOptions: () => props.popperOptions,
    });

    watch(isVisible, async (visible) => {
      if (!visible) return;

      await nextTick();
      update();
    });

    watch(arrowRef, () => {
      if (isVisible.value) update();
    });

    expose({
      /**
       * 取消延迟任务并立即请求显示浮层，禁用时不显示
       */
      show,
      /**
       * 取消延迟任务并立即请求隐藏浮层
       */
      hide,
      /**
       * 根据当前可见状态请求切换浮层显示或隐藏
       */
      toggle,
      /**
       * 请求当前定位实例重新计算位置
       * @returns {Promise<Partial<import('@popperjs/core').State>>|undefined} 定位状态更新任务，无定位实例时为 undefined
       */
      update,
      /**
       * 作为 show 的别名取消延迟任务并请求显示浮层
       */
      onOpen: show,
    });

    /**
     * 可进入的悬停浮层在鼠标进入时取消延迟隐藏
     */
    function handleFloatingEnter() {
      if (props.enterable && triggers.value.has('hover')) clearTimers();
    }

    /**
     * 可进入的悬停浮层在鼠标离开时调度隐藏
     */
    function handleFloatingLeave() {
      if (props.enterable && triggers.value.has('hover')) scheduleHide();
    }

    /**
     * 根据箭头开关渲染 Popper 定位所需的箭头元素
     * @returns {import('vue').VNode|null} 箭头虚拟节点，关闭时为 null
     */
    function renderArrow() {
      if (!props.showArrow) return null;

      return (
        <span
          ref={arrowRef}
          class="clarity-popper__arrow"
          data-popper-arrow
        />
      );
    }

    return () => {
      const rawTrigger = props.virtualRef
        ? null
        : firstElementVNode(slots.default);

      const triggerNode = rawTrigger
        ? withReferenceRef(rawTrigger, referenceRef)
        : null;

      const contentNodes = slots.content?.();

      const content =
        contentNodes ??
        (props.content !== '' && props.content != null
          ? String(props.content)
          : null);

      const floating = isVisible.value ? (
        <Teleport to={props.appendTo}>
          <div
            ref={floatingRef}
            {...attrs}
            class={[classes.value, attrs.class]}
            data-clarity-theme={themeScope.value.theme}
            role={props.role}
            style={{ zIndex: props.zIndex }}
            onMouseenter={handleFloatingEnter}
            onMouseleave={handleFloatingLeave}
          >
            <div class="clarity-popper__content">{content}</div>
            {renderArrow()}
          </div>
        </Teleport>
      ) : null;

      if (props.virtualRef) return floating;

      return (
        <>
          {triggerNode}
          {floating}
        </>
      );
    };
  },
};
