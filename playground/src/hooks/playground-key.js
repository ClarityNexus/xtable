import { inject, toRefs } from 'vue';

/**
 * 示例表格上下文的依赖注入键
 * @type {symbol}
 */
export const PG_KEY = Symbol('playground');

/**
 * 获取父级提供的示例上下文，缺失时提示面板使用约束
 * @returns {{
 *   handlers: {[name: string]: Function|import('vue').Ref<string>},
 *   [key: string]: unknown
 * }} 父级注入的共享上下文，其他字段与 usePlayground 解包后的返回结构一致
 * @throws {Error} 面板不在提供示例上下文的组件下时抛出
 */
export function usePlaygroundContext() {
  const context = inject(PG_KEY);

  if (!context) {
    throw new Error('示例面板需要在 usePlayground() 的子组件里使用');
  }

  return context;
}

/**
 * 按字段提取面板状态，优先使用处理函数，否则保留响应式引用
 * @param {{
 *   handlers: {[key: string]: Function},
 *   [key: string]: *
 * }} context - 示例共享上下文，状态字段由组合的示例模块决定
 * @param {string[]} keys - 面板需要的状态或处理函数名称
 * @returns {{[key: string]: Function|import('vue').Ref<*>}} 面板使用的处理函数与状态引用，键由 keys 决定
 */
export function usePanelState(context, keys) {
  const refs = toRefs(context);

  const state = {};

  for (let i = 0; i < keys.length; i += 1) {
    const key = keys[i];

    state[key] = context.handlers[key] ?? refs[key];
  }

  return state;
}
