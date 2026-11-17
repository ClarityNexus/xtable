import { createPublicApiData } from './create-public-api-data';
import { createPublicApiInteraction } from './create-public-api-interaction';
import { createPublicApiRender } from './create-public-api-render';

/**
 * 汇集核心、覆盖层与插件公开能力，按数据 / 交互 / 渲染域组装后检查冲突并暴露
 * @param {object} options - 核心业务能力、扩展构建器与插件方法
 * @param {object} [options.extension] - 管线扩展容器
 * @param {Array<(options: object) => Record<string, *>>} [options.extension.buildPublicApi] - 依次接收 options 并返回覆盖字段的同步构建器
 * @param {Record<string, (...args: Array<*>) => *>} [options.pluginMethods] - 插件已注册的方法集合
 * @param {object} [options.data] - 数据域能力；缺省时从 options 扁平字段读取
 * @param {object} [options.interaction] - 交互域能力；缺省时从 options 扁平字段读取
 * @param {object} [options.render] - 渲染域能力；缺省时从 options 扁平字段读取
 * @param {(api: Record<string, *>) => void} expose - Vue 组件实例公开注册函数
 */
export function createPublicApi(options, expose) {
  const dataApi = options.data ?? options;

  const interactionApi = options.interaction ?? options;

  const renderApi = options.render ?? options;

  // --- 方法 ---
  const publicApi = {
    ...createPublicApiData(dataApi),
    ...createPublicApiInteraction(interactionApi),
    ...createPublicApiRender(renderApi),
  };

  // 扩展构建器仍接收扁平能力面（兼容 plugin-pivot 等读 options.applyFilter）
  const extensionOptions = {
    ...options,
    ...dataApi,
    ...interactionApi,
    ...renderApi,
  };

  for (const build of options.extension?.buildPublicApi || []) {
    Object.assign(publicApi, build(extensionOptions) || {});
  }

  for (const [name, method] of Object.entries(options.pluginMethods || {})) {
    if (publicApi[name] !== undefined && publicApi[name] !== method) {
      throw new Error(`Plugin method conflicts with table API: ${name}`);
    }

    publicApi[name] = method;
  }

  expose(publicApi);
}
