import { ref, computed, watch, onBeforeUnmount } from 'vue';
import { onClickOutside } from '@vueuse/core';

/**
 * 将单个或多个触发方式归一化为去重集合，空配置默认使用 hover
 * @param {string|Array<string>} trigger - 浮层触发方式
 * @returns {Set<string>} 触发方式集合
 */
export function resolveTriggers(trigger) {
  const list = Array.isArray(trigger) ? trigger : [trigger || 'hover'];

  return new Set(list);
}

/**
 * 清理旧触发监听，并按当前配置重新绑定参考元素事件
 * @param {{
 *   el: Element|import('@popperjs/core').VirtualElement|null,
 *   triggers: Set<string>,
 *   disabled: boolean,
 *   enterable: boolean,
 *   listeners: Array<[Element, string, (event: Event) => void]>,
 *   scheduleShow: () => void,
 *   scheduleHide: () => void,
 *   hide: () => void,
 *   show: () => void,
 *   toggle: () => void
 * }} ctx - 元素、触发方式、行为回调与监听记录上下文
 */
function bindReferenceEvents(ctx) {
  const { el, triggers, disabled, listeners } = ctx;

  while (listeners.length) {
    const [node, type, handler] = listeners.pop();

    node.removeEventListener(type, handler);
  }

  if (!el || disabled) return;

  // VirtualElement 仅有 getBoundingClientRect，不能绑 DOM 事件
  if (typeof el.addEventListener !== 'function') return;

  /**
   * 绑定参考元素事件并记录监听信息以便后续移除
   * @param {string} type - DOM 事件名称
   * @param {(event: Event) => void} handler - 事件处理函数
   */
  function bind(type, handler) {
    el.addEventListener(type, handler);
    listeners.push([el, type, handler]);
  }

  if (triggers.has('hover')) {
    bind('mouseenter', ctx.scheduleShow);
    bind('mouseleave', () => {
      if (ctx.enterable) ctx.scheduleHide();
      else ctx.hide();
    });
  }

  if (triggers.has('focus')) {
    bind('focusin', ctx.scheduleShow);
    bind('focusout', ctx.scheduleHide);
  }

  if (triggers.has('click')) {
    bind('click', (event) => {
      event.stopPropagation();
      ctx.toggle();
    });
  }

  if (triggers.has('contextmenu')) {
    bind('contextmenu', (event) => {
      event.preventDefault();
      ctx.show();
    });
  }
}

/**
 * 管理浮层受控与非受控可见性、延迟触发以及外部点击关闭
 * @param {{
 *   trigger: string|Array<string>,
 *   visible?: boolean,
 *   disabled: boolean,
 *   enterable: boolean,
 *   showAfter: number,
 *   hideAfter: number
 * }} props - 浮层触发与可见性属性，保留调用组件的其他属性
 * @param {object} context - 触发上下文
 * @param {import('vue').ComputedRef<Element|import('@popperjs/core').VirtualElement|null>} context.referenceEl - 参考元素引用
 * @param {import('vue').Ref<HTMLElement|null>} context.floatingRef - 浮层元素引用
 * @param {(event: string, ...args: Array<*>) => void} context.emit - 组件事件发送函数
 * @returns {{
 *   triggers: import('vue').ComputedRef<Set<string>>,
 *   isVisible: import('vue').ComputedRef<boolean>,
 *   show: () => void,
 *   hide: () => void,
 *   toggle: () => void,
 *   clearTimers: () => void,
 *   scheduleHide: () => void
 * }} 触发集合、可见状态和显示隐藏操作方法
 */
export function usePopperTrigger(props, { referenceEl, floatingRef, emit }) {
  const innerVisible = ref(false);

  let showTimer = null;

  let hideTimer = null;

  const listeners = [];

  const triggers = computed(() => resolveTriggers(props.trigger));

  const isControlled = computed(() => props.visible !== undefined);

  const isVisible = computed(() =>
    isControlled.value ? !!props.visible : innerVisible.value,
  );

  /**
   * 取消待执行的延迟显示和隐藏任务
   */
  function clearTimers() {
    if (showTimer) {
      clearTimeout(showTimer);
      showTimer = null;
    }

    if (hideTimer) {
      clearTimeout(hideTimer);
      hideTimer = null;
    }
  }

  /**
   * 更新可见性或发送受控更新请求，禁用时禁止显示
   * @param {boolean} next - 期望的可见状态
   */
  function setVisible(next) {
    if (props.disabled && next) return;

    clearTimers();

    if (isControlled.value) {
      emit('update:visible', next);

      return;
    }

    if (innerVisible.value === next) return;

    innerVisible.value = next;
    emit('update:visible', next);
    emit(next ? 'show' : 'hide');
  }

  /**
   * 按显示延迟调度打开浮层，并取消原有定时任务
   */
  function scheduleShow() {
    if (props.disabled) return;

    clearTimers();

    if (props.showAfter <= 0) {
      setVisible(true);

      return;
    }

    showTimer = setTimeout(() => setVisible(true), props.showAfter);
  }

  /**
   * 按隐藏延迟调度关闭浮层，并取消原有定时任务
   */
  function scheduleHide() {
    clearTimers();

    if (props.hideAfter <= 0) {
      setVisible(false);

      return;
    }

    hideTimer = setTimeout(() => setVisible(false), props.hideAfter);
  }

  /**
   * 取消延迟任务并立即请求显示浮层
   */
  function show() {
    clearTimers();
    setVisible(true);
  }

  /**
   * 取消延迟任务并立即请求隐藏浮层
   */
  function hide() {
    clearTimers();
    setVisible(false);
  }

  /**
   * 根据当前可见状态切换浮层显示或隐藏
   */
  function toggle() {
    if (isVisible.value) hide();
    else show();
  }

  watch(
    () => props.disabled,
    (disabled) => {
      if (disabled) hide();
    },
  );

  watch(
    [referenceEl, triggers, () => props.disabled, () => props.enterable],
    () => {
      bindReferenceEvents({
        el: referenceEl.value,
        triggers: triggers.value,
        disabled: props.disabled,
        enterable: props.enterable,
        scheduleShow,
        scheduleHide,
        hide,
        show,
        toggle,
        listeners,
      });
    },
    { flush: 'post', immediate: true },
  );

  onClickOutside(
    floatingRef,
    () => {
      if (!isVisible.value) return;

      if (!triggers.value.has('click') && !triggers.value.has('contextmenu')) {
        return;
      }

      hide();
    },
    { ignore: [referenceEl] },
  );

  onBeforeUnmount(() => {
    clearTimers();
    bindReferenceEvents({
      el: null,
      triggers: triggers.value,
      disabled: true,
      enterable: props.enterable,
      scheduleShow,
      scheduleHide,
      hide,
      show,
      toggle,
      listeners,
    });
  });

  return {
    triggers,
    isVisible,
    show,
    hide,
    toggle,
    clearTimers,
    scheduleHide,
  };
}
