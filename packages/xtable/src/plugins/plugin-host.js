import { toRaw } from 'vue';

/** 插件安装时必须匹配的核心插件 API 版本 */
export const pluginApiVersion = 1;

/**
 * 创建插件端口、流水线钩子、渲染插槽和共享能力的注册与调用宿主
 * @returns {{
 *   register: (name: string, impl: Function) => void,
 *   call: (name: string, ...args: Array<unknown>) => unknown,
 *   has: (name: string) => boolean,
 *   hook: (name: string, fn: Function) => void,
 *   run: (name: string, input: unknown, ...args: Array<unknown>) => unknown,
 *   runFirst: (name: string, ...args: Array<unknown>) => unknown,
 *   runVoid: (name: string, ...args: Array<unknown>) => void,
 *   slot: (name: string, render: (props: Record<string, unknown>) => import('vue').VNodeChild) => void,
 *   renderSlots: (name: string, props?: Record<string, unknown>) => Array<import('vue').VNodeChild>,
 *   expose: (methodName: string, method: Function) => void,
 *   provide: (key: unknown, value: unknown) => void,
 *   inject: (key: unknown, fallback?: unknown) => unknown,
 *   getMethods: () => Record<string, (...args: Array<*>) => *>
 * }} 插件注册、执行、渲染和能力共享接口，端口、钩子与公开方法的参数和返回值由各插件定义
 */
export function createPluginHost() {
  const ports = new Map();

  const hooks = new Map();

  const slots = new Map();

  const bag = new Map();

  const methods = Object.create(null);

  /**
   * 注册唯一命名的插件端口，非法或重复注册时抛出错误
   * @param {string} name - 端口名称
   * @param {(...args: Array<*>) => *} impl - 端口实现，参数数量、类型与返回值由命名端口定义
   */
  function register(name, impl) {
    if (typeof name !== 'string' || !name || typeof impl !== 'function') {
      throw new Error(`Invalid plugin port: ${name}`);
    }

    if (ports.has(name)) {
      throw new Error(`Duplicate plugin port: ${name}`);
    }

    ports.set(name, impl);
  }

  /**
   * 调用已注册的端口，未注册时返回 undefined
   * @param {string} name - 端口名称
   * @param {...*} args - 传给端口实现的参数
   * @returns {*} 端口执行结果
   */
  function call(name, ...args) {
    const impl = ports.get(name);

    return impl ? impl(...args) : undefined;
  }

  /**
   * 检查指定插件端口是否已注册
   * @param {string} name - 端口名称
   * @returns {boolean} 是否已注册
   */
  function has(name) {
    return ports.has(name);
  }

  /**
   * 向命名钩子追加处理函数，保持注册顺序
   * @param {string} name - 钩子名称
   * @param {(...args: Array<*>) => *} fn - 钩子处理函数，参数与返回值由命名钩子及 run、runFirst 或 runVoid 调用方式定义
   */
  function hook(name, fn) {
    if (typeof name !== 'string' || !name || typeof fn !== 'function') {
      throw new Error(`Invalid plugin hook: ${name}`);
    }

    const list = hooks.get(name) || [];

    list.push(fn);
    hooks.set(name, list);
  }

  /**
   * 按注册顺序执行钩子，将每次输出传给下一个处理函数
   * @param {string} name - 钩子名称
   * @param {*} input - 初始输入值
   * @param {...*} args - 传给各处理函数的附加参数
   * @returns {*} 最终处理结果，未注册时保持输入值
   */
  function run(name, input, ...args) {
    const list = hooks.get(name) || [];

    let value = input;

    for (const fn of list) {
      value = fn(value, ...args);
    }

    return value;
  }

  /**
   * 顺序执行钩子并返回首个非 null、非 undefined 的结果
   * @param {string} name - 钩子名称
   * @param {...*} args - 传给处理函数的参数
   * @returns {*} 首个有效结果，全部未命中时返回 undefined
   */
  function runFirst(name, ...args) {
    const list = hooks.get(name) || [];

    for (const fn of list) {
      const value = fn(...args);

      if (value !== undefined && value !== null) return value;
    }

    return undefined;
  }

  /**
   * 顺序执行所有同名钩子，不收集处理结果
   * @param {string} name - 钩子名称
   * @param {...*} args - 传给处理函数的参数
   */
  function runVoid(name, ...args) {
    const list = hooks.get(name) || [];

    for (const fn of list) {
      fn(...args);
    }
  }

  /**
   * 向命名插件插槽追加渲染函数
   * @param {string} name - 插槽名称
   * @param {(props: Record<string, unknown>) => import('vue').VNodeChild} render - 插槽渲染函数，属性字段由命名插槽定义
   */
  function slot(name, render) {
    if (typeof name !== 'string' || !name || typeof render !== 'function') {
      throw new Error(`Invalid plugin slot: ${name}`);
    }

    const list = slots.get(name) || [];

    list.push(render);
    slots.set(name, list);
  }

  /**
   * 顺序渲染同名插件插槽，展开数组并过滤空节点
   * @param {string} name - 插槽名称
   * @param {Record<string, *>} [props] - 传给渲染函数的插槽属性，默认空对象，字段由插槽调用方决定
   * @returns {Array<import('vue').VNodeChild>} 汇集后的渲染节点
   */
  function renderSlots(name, props = {}) {
    const list = slots.get(name) || [];

    const nodes = [];

    for (const render of list) {
      const result = render(props);

      if (Array.isArray(result)) nodes.push(...result.filter(Boolean));
      else if (result) nodes.push(result);
    }

    return nodes;
  }

  /**
   * 注册唯一命名的插件公开方法，非法或重名时抛出错误
   * @param {string} methodName - 公开方法名称
   * @param {(...args: Array<*>) => *} method - 公开方法实现，参数与返回值由各插件定义
   */
  function expose(methodName, method) {
    if (
      typeof methodName !== 'string' ||
      !methodName ||
      typeof method !== 'function' ||
      Object.hasOwn(methods, methodName)
    ) {
      throw new Error(`Invalid or duplicate plugin method: ${methodName}`);
    }

    methods[methodName] = method;
  }

  /**
   * 向宿主共享容器写入能力或状态，覆盖同键旧值
   * @param {*} key - 共享能力标识
   * @param {*} value - 共享值
   */
  function provide(key, value) {
    bag.set(key, value);
  }

  /**
   * 读取宿主共享值，未提供时使用调用方回退值
   * @param {*} key - 共享能力标识
   * @param {*} [fallback] - 未提供时的回退值，省略时为 undefined
   * @returns {*} 共享值或回退值
   */
  function inject(key, fallback) {
    return bag.has(key) ? bag.get(key) : fallback;
  }

  return {
    register,
    call,
    has,
    hook,
    run,
    runFirst,
    runVoid,
    slot,
    renderSlots,
    /**
     * 注册插件公开方法，非法或重名时抛出错误
     * @param {string} methodName - 公开方法名称
     * @param {(...args: Array<*>) => *} method - 公开方法实现，调用参数与返回值遵循该实现
     */
    expose,
    provide,
    inject,
    /**
     * 读取插件已注册的公开方法集合
     * 无参数
     * @returns {Record<string, (...args: Array<*>) => *>} 宿主维护的方法集合引用，方法签名遵循各插件实现
     */
    getMethods: () => methods,
  };
}

/**
 * 校验插件名称与 API 版本，创建宿主后按顺序执行各插件的 setup
 * @param {Array<{
 *   name: string,
 *   apiVersion: number,
 *   props?: Record<string, import('vue').Prop<unknown>>,
 *   setup: (context: object) => unknown
 * }>} plugins - 待安装插件列表
 * @param {object|Function} context - 基础上下文或接收宿主的上下文工厂
 * @returns {{
 *   register: (name: string, impl: Function) => void,
 *   call: (name: string, ...args: Array<unknown>) => unknown,
 *   has: (name: string) => boolean,
 *   hook: (name: string, fn: Function) => void,
 *   run: (name: string, input: unknown, ...args: Array<unknown>) => unknown,
 *   runFirst: (name: string, ...args: Array<unknown>) => unknown,
 *   runVoid: (name: string, ...args: Array<unknown>) => void,
 *   slot: (name: string, render: (props: Record<string, unknown>) => import('vue').VNodeChild) => void,
 *   renderSlots: (name: string, props?: Record<string, unknown>) => Array<import('vue').VNodeChild>,
 *   expose: (methodName: string, method: Function) => void,
 *   provide: (key: unknown, value: unknown) => void,
 *   inject: (key: unknown, fallback?: unknown) => unknown,
 *   getMethods: () => Record<string, (...args: Array<*>) => *>
 * }} 安装完成的插件宿主，端口、钩子与公开方法的参数和返回值由各插件定义
 */
export function installPlugins(plugins, context) {
  const host = createPluginHost();

  const list = plugins || [];

  const names = new Set();

  for (const plugin of list) {
    if (
      !plugin?.name ||
      plugin.apiVersion !== pluginApiVersion ||
      typeof plugin.setup !== 'function'
    ) {
      throw new Error('Invalid table plugin or unsupported API version');
    }

    if (names.has(plugin.name)) {
      throw new Error(`Duplicate table plugin: ${plugin.name}`);
    }

    names.add(plugin.name);
  }

  const base =
    typeof context === 'function'
      ? context(host)
      : {
          ...context,
          register: host.register,
          call: host.call,
          has: host.has,
          hook: host.hook,
          slot: host.slot,
          expose: host.expose,
          provide: host.provide,
          inject: host.inject,
        };

  for (const plugin of list) {
    plugin.setup({
      ...base,
      register: host.register,
      call: host.call,
      has: host.has,
      hook: host.hook,
      slot: host.slot,
      /**
       * 将插件公开方法注册请求转发给宿主
       * @param {...*} args - 方法名称与实现
       */
      expose: (...args) => {
        host.expose(...args);
      },
      provide: host.provide,
      inject: host.inject,
      plugin: toRaw(plugin),
    });
  }

  return host;
}
