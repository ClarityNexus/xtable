import { toValue, watch, onScopeDispose, nextTick } from 'vue';
import { createPopper as createPopperCore } from '@popperjs/core';

/**
 * 将浮层最大宽度限制为视口宽度一半的 Popper 修饰器
 * @type {object}
 */
export const maxWidth = {
  name: 'maxWidth',
  enabled: true,
  phase: 'beforeWrite',
  requires: ['computeStyles'],
  /**
   * 将默认最大宽度写入 Popper 待应用的样式
   * @param {import('@popperjs/core').ModifierArguments<object>} state - Popper 修饰器执行上下文
   */
  fn: (state) => {
    state.state.styles.popper.maxWidth = '50vw';
  },
  /**
   * 在修饰器初始化时直接设置浮层最大宽度
   * @param {import('@popperjs/core').ModifierArguments<object>} state - Popper 修饰器执行上下文
   */
  effect: (state) => {
    state.state.elements.popper.style.maxWidth = '50vw';
  },
};

/**
 * 创建使用指定 CSS 最大宽度的 Popper 修饰器
 * @param {string} value - 最大宽度的 CSS 值
 * @returns {{
 *   name: 'maxWidth',
 *   enabled: boolean,
 *   phase: 'beforeWrite',
 *   requires: Array<string>,
 *   fn: (state: import('@popperjs/core').ModifierArguments<object>) => void,
 *   effect: (state: import('@popperjs/core').ModifierArguments<object>) => void
 * }} 最大宽度修饰器配置
 */
export function createMaxWidthModifier(value) {
  return {
    name: 'maxWidth',
    enabled: true,
    phase: 'beforeWrite',
    requires: ['computeStyles'],
    /**
     * 将指定最大宽度写入 Popper 待应用的样式
     * @param {import('@popperjs/core').ModifierArguments<object>} state - Popper 修饰器执行上下文
     */
    fn: (state) => {
      state.state.styles.popper.maxWidth = value;
    },
    /**
     * 在修饰器初始化时应用指定最大宽度
     * @param {import('@popperjs/core').ModifierArguments<object>} state - Popper 修饰器执行上下文
     */
    effect: (state) => {
      state.state.elements.popper.style.maxWidth = value;
    },
  };
}

/**
 * 将偏移数值或数组转换为 Popper 的双轴偏移，缺省使用十二像素间距
 * @param {number|Array<number>|undefined} offset - 偏移配置
 * @returns {Array<number>} 横向偏移与主轴间距组成的数组
 */
export function normalizeOffset(offset) {
  if (Array.isArray(offset) && offset.length >= 2) {
    return [Number(offset[0]) || 0, Number(offset[1]) || 0];
  }

  if (typeof offset === 'number') return [0, offset];

  return [0, 12];
}

/**
 * 合并定位配置与修饰器，始终保留偏移、翻转和防溢出基础修饰器
 * @param {object} options - 定位配置
 * @param {string} options.placement - 浮层位置
 * @param {string} options.strategy - 定位策略
 * @param {number|Array<number>} options.offset - 偏移配置
 * @param {boolean|string} options.maxWidth - 最大宽度开关或 CSS 值
 * @param {Array<Partial<import('@popperjs/core').Modifier<string, object>>>} [options.modifiers] - 附加修饰器，默认为空列表，修饰器选项由调用方定义
 * @param {Partial<import('@popperjs/core').Options>|null} [options.popperOptions] - 透传的 Popper 配置，默认为 null
 * @returns {{
 *   placement: string,
 *   strategy: string,
 *   modifiers: Array<Partial<import('@popperjs/core').Modifier<string, object>>>
 * }} 合并后的 Popper 配置，保留透传配置的额外字段
 */
export function resolvePopperOptions({
  placement,
  strategy,
  offset,
  maxWidth: maxWidthOpt,
  modifiers = [],
  popperOptions = null,
}) {
  const baseModifiers = [
    {
      name: 'offset',
      options: { offset: normalizeOffset(offset) },
    },
    {
      name: 'flip',
      options: {},
    },
    {
      name: 'preventOverflow',
      options: { padding: 8 },
    },
  ];

  if (maxWidthOpt === true) baseModifiers.push(maxWidth);
  else if (typeof maxWidthOpt === 'string' && maxWidthOpt) {
    baseModifiers.push(createMaxWidthModifier(maxWidthOpt));
  }

  if (modifiers.length) baseModifiers.push(...modifiers);

  const extra = popperOptions || {};

  // 核心 modifiers 始终保留；调用方 modifiers 追加（可含同名覆盖行为由 Popper 决定）
  return {
    placement,
    strategy,
    ...extra,
    modifiers: [...baseModifiers, ...(extra.modifiers || [])],
  };
}

/**
 * 跟随响应式元素、可见性与配置创建定位实例，作用域释放时销毁
 * @param {object} options - 包含 reference、floating 和定位配置的响应式选项
 * @param {import('vue').MaybeRefOrGetter<Element|import('@popperjs/core').VirtualElement|null>} options.reference - 定位参考元素
 * @param {import('vue').MaybeRefOrGetter<HTMLElement|null>} options.floating - 浮层根元素
 * @param {import('vue').MaybeRefOrGetter<boolean>} [options.visible] - 是否显示，默认是
 * @param {import('vue').MaybeRefOrGetter<import('@popperjs/core').Placement>} [options.placement] - 首选位置，默认 bottom
 * @param {import('vue').MaybeRefOrGetter<import('@popperjs/core').PositioningStrategy>} [options.strategy] - 定位策略，默认 fixed
 * @param {import('vue').MaybeRefOrGetter<number|Array<number>>} [options.offset] - 双轴偏移，默认十二像素间距
 * @param {import('vue').MaybeRefOrGetter<boolean|string>} [options.maxWidth] - 最大宽度开关或 CSS 值，默认否
 * @param {import('vue').MaybeRefOrGetter<Array<Partial<import('@popperjs/core').Modifier<string, object>>>>} [options.modifiers] - 追加修饰器，选项由调用方定义
 * @param {import('vue').MaybeRefOrGetter<Partial<import('@popperjs/core').Options>|null>} [options.popperOptions] - 透传定位配置
 * @returns {{
 *   update: () => void,
 *   destroy: () => void,
 *   getInstance: () => import('@popperjs/core').Instance|null
 * }} 更新、销毁和获取定位实例的方法
 */
export function usePopper(options) {
  let instance = null;

  let disposed = false;

  /**
   * 销毁当前 Popper 实例并清空引用
   */
  function destroy() {
    instance?.destroy();
    instance = null;
  }

  /**
   * 等待渲染后读取最新选项，隐藏时销毁，否则重建定位实例
   * @returns {Promise<void>} 定位实例同步完成的任务
   */
  async function sync() {
    await nextTick();

    if (disposed) return;

    const reference = toValue(options.reference);

    const floating = toValue(options.floating);

    const visible = toValue(options.visible ?? true);

    if (!visible || !reference || !floating) {
      destroy();

      return;
    }

    const nextOptions = resolvePopperOptions({
      placement: toValue(options.placement) || 'bottom',
      strategy: toValue(options.strategy) || 'fixed',
      offset: toValue(options.offset) ?? 12,
      maxWidth: toValue(options.maxWidth) ?? false,
      modifiers: toValue(options.modifiers) || [],
      popperOptions: toValue(options.popperOptions) || null,
    });

    if (instance) {
      destroy();
    }

    instance = createPopperCore(reference, floating, nextOptions);
  }

  watch(
    () => [
      toValue(options.reference),
      toValue(options.floating),
      toValue(options.visible ?? true),
      toValue(options.placement),
      toValue(options.offset),
      toValue(options.strategy),
      toValue(options.maxWidth),
      toValue(options.modifiers),
      toValue(options.popperOptions),
    ],
    () => {
      sync();
    },
    { flush: 'post', immediate: true },
  );

  onScopeDispose(() => {
    disposed = true;
    destroy();
  });

  return {
    /**
     * 请求当前定位实例重新计算位置
     * @returns {Promise<Partial<import('@popperjs/core').State>>|undefined} 更新结果任务，无实例时为 undefined
     */
    update: () => instance?.update(),
    destroy,
    /**
     * 获取当前定位实例
     * @returns {import('@popperjs/core').Instance|null} Popper 实例或 null
     */
    getInstance: () => instance,
  };
}
