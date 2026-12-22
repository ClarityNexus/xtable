import { provide, inject } from 'vue';
import DefaultLoading from './loading';

/**
 * 共享组件 UI 适配器的依赖注入键（跨 bundle，须 Symbol.for）
 * @type {symbol}
 */
export const UI_ADAPTER_KEY = Symbol.for('clarity.ui.adapter');

/**
 * 向当前组件后代提供共享组件所需的 UI 适配器
 * @param {{
 *   Icon: import('vue').Component,
 *   Button: import('vue').Component,
 *   Input: import('vue').Component,
 *   InputNumber: import('vue').Component,
 *   Select: import('vue').Component,
 *   Checkbox: import('vue').Component,
 *   CheckboxGroup: import('vue').Component,
 *   Radio: import('vue').Component,
 *   Popover: import('vue').Component,
 *   DatePicker: import('vue').Component,
 *   TimePicker: import('vue').Component,
 *   Slider: import('vue').Component,
 *   Segmented: import('vue').Component,
 *   Loading?: import('vue').Component,
 *   MessageBox: {confirm: function(string, string, object=): Promise<*>}
 * }} adapter - UI 组件适配器，confirm 的选项与结果由接入 UI 库定义
 */
export function provideUiAdapter(adapter) {
  provide(UI_ADAPTER_KEY, adapter);
}

const loadingFallbacks = new WeakMap();

/**
 * 为缺少 Loading 的适配器补上内置遮罩，同时保留原对象的后续变更
 * @param {object} adapter - 已注入的 UI 适配器
 * @returns {object} 可读取 Loading 的适配器
 */
function withLoadingFallback(adapter) {
  let view = loadingFallbacks.get(adapter);

  if (!view) {
    view = new Proxy(adapter, {
      get(target, key, receiver) {
        if (key === 'Loading' && target.Loading == null) return DefaultLoading;

        return Reflect.get(target, key, receiver);
      },
    });
    loadingFallbacks.set(adapter, view);
  }

  return view;
}

/**
 * 获取已注入的 UI 适配器，缺失时提示应用入口完成配置
 * @returns {{
 *   Icon: import('vue').Component,
 *   Button: import('vue').Component,
 *   Input: import('vue').Component,
 *   InputNumber: import('vue').Component,
 *   Select: import('vue').Component,
 *   Checkbox: import('vue').Component,
 *   CheckboxGroup: import('vue').Component,
 *   Radio: import('vue').Component,
 *   Popover: import('vue').Component,
 *   DatePicker: import('vue').Component,
 *   TimePicker: import('vue').Component,
 *   Slider: import('vue').Component,
 *   Segmented: import('vue').Component,
 *   Loading: import('vue').Component,
 *   MessageBox: {confirm: function(string, string, object=): Promise<*>}
 * }} UI 组件适配器，confirm 的选项与结果由接入 UI 库定义
 * @throws {Error} 当前上下文未提供 UI 适配器时抛出
 */
export function useUI() {
  const adapter = inject(UI_ADAPTER_KEY, null);

  if (!adapter) {
    throw new Error(
      '[ui-adapter] No UI adapter provided. Call provideUiAdapter() in your app entry.',
    );
  }

  return withLoadingFallback(adapter);
}
