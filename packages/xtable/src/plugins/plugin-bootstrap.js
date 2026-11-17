import { inject } from 'vue';
import { installPlugins } from './plugin-host';

/** 应用级默认插件列表注入键（跨 bundle，须 Symbol.for） */
const pluginsKey = Symbol.for('clarity.plugins');

/**
 * 为 Vue 应用提供默认表格插件列表，复制数组避免外部修改列表
 * @param {import('vue').App} app - Vue 应用实例
 * @param {Array<object>} plugins - 默认插件列表
 */
export function registerTablePlugins(app, plugins) {
  app.provide(pluginsKey, [...plugins]);
}

/**
 * 优先使用显式插件列表，未提供时读取应用注入的默认列表
 * @param {Array<object>} plugins - 组件显式插件列表
 * @returns {Array<{
 *   name: string,
 *   apiVersion: number,
 *   props?: Record<string, import('vue').Prop<unknown>>,
 *   setup: (ctx: object) => void|object
 * }>} 当前表格使用的插件列表
 */
export function resolveTablePlugins(plugins) {
  return plugins ?? inject(pluginsKey, []);
}

/**
 * 安装表格插件并创建对应宿主
 * @param {Array<object>} plugins - 插件列表
 * @param {object|(() => object)} context - 安装上下文或上下文工厂
 * @returns {{
 *   register: (name: string, impl: (...args: Array<*>) => *) => void,
 *   call: (name: string, ...args: Array<*>) => *,
 *   has: (name: string) => boolean,
 *   hook: (name: string, fn: (...args: Array<*>) => *) => void,
 *   run: (name: string, initial: *, payload?: object) => *,
 *   runFirst: (name: string, initial: *, payload?: object) => *,
 *   runVoid: (name: string, payload?: object) => void,
 *   slot: (name: string, render: (...args: Array<*>) => import('vue').VNodeChild) => void,
 *   renderSlots: (name: string, ...args: Array<*>) => Array<import('vue').VNodeChild>,
 *   expose: (methods: Record<string, (...args: Array<*>) => *>) => void,
 *   provide: (key: string|symbol, value: *) => void,
 *   inject: (key: string|symbol, fallback?: *) => *,
 *   getMethods: () => Record<string, (...args: Array<*>) => *>
 * }} 已安装插件的宿主
 */
export function bootTablePlugins(plugins, context) {
  return installPlugins(plugins, context);
}

/**
 * 执行插件表格绑定钩子，并读取注册后的公开方法
 * @param {object} host - 插件宿主
 * @param {object} bindCtx - 完整表格绑定上下文
 * @returns {*} 插件公开方法集合
 */
export function bindTablePlugins(host, bindCtx) {
  host.runVoid('table.bind', bindCtx);

  return host.getMethods();
}

export {
  pluginApiVersion,
  createPluginHost,
  installPlugins,
} from './plugin-host';
