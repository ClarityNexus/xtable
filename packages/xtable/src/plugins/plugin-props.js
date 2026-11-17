/**
 * 将连字符属性名转换为驼峰形式
 * @param {string} str - 原始属性名
 * @returns {string} 驼峰属性名
 */
function camelize(str) {
  return str.replace(/-(\w)/g, (_, c) => (c ? c.toUpperCase() : ''));
}

/**
 * 判断运行时属性定义是否包含 Boolean 类型
 * @param {import('vue').Prop<unknown>|undefined} def - 运行时属性定义
 * @returns {boolean} 是否包含布尔类型
 */
function isBooleanProp(def) {
  if (!def) return false;

  const t = def.type;

  if (t === Boolean) return true;

  if (Array.isArray(t)) return t.includes(Boolean);

  return false;
}

/**
 * 读取属性默认值，非布尔属性的函数默认值按工厂调用
 * @param {import('vue').Prop<unknown>|undefined} def - 运行时属性定义
 * @returns {*} 解析后的默认值，未配置时返回 undefined
 */
function getDefaultValue(def) {
  if (!def || def.default === undefined) return undefined;

  if (typeof def.default === 'function' && !isBooleanProp(def)) {
    return def.default();
  }

  return def.default;
}

/**
 * 创建核心与插件属性的只读访问代理，兼容驼峰、连字符名称和布尔属性转换
 * @param {Record<string, *>} userAttrs - 用户透传属性，字段和值由调用方决定
 * @param {Record<string, import('vue').Prop<unknown>>} corePropDefs - 核心运行时属性定义
 * @param {Record<string, import('vue').Prop<unknown>>} pluginPropDefs - 插件运行时属性定义
 * @param {Record<string, *>} rawProps - Vue 已解析的核心属性，值类型由运行时定义决定
 * @returns {Record<string, *>} 按访问时的当前值解析属性的代理，额外键由插件定义和透传属性决定
 */
export function resolveMergedProps(
  userAttrs,
  corePropDefs,
  pluginPropDefs,
  rawProps,
) {
  const allDefs = { ...corePropDefs, ...pluginPropDefs };

  const kebabKeys = new Map(
    Object.keys(allDefs).map((key) => [
      key,
      key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`),
    ]),
  );

  return new Proxy(Object.create(null), {
    /**
     * 按核心属性、透传属性和默认值的优先级解析属性值
     * @param {object} _ - 代理目标
     * @param {string|symbol} key - 待读取的属性键
     * @returns {*} 转换后的属性值
     */
    get(_, key) {
      if (typeof key !== 'string') return undefined;

      const def = allDefs[key];

      let kebab;

      let value;

      if (Object.hasOwn(rawProps, key)) {
        value = rawProps[key];
      } else if (Object.hasOwn(userAttrs, key)) {
        value = userAttrs[key];
      } else {
        kebab =
          kebabKeys.get(key) ??
          key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
        value = Object.hasOwn(userAttrs, kebab)
          ? userAttrs[kebab]
          : getDefaultValue(def);
      }

      if (!def || !isBooleanProp(def)) return value;

      kebab ??=
        kebabKeys.get(key) ??
        key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

      if (value === '' || value === kebab || value === key) return true;

      if (value === undefined || value === null) return false;

      return value;
    },

    /**
     * 检查定义与用户输入中是否存在指定属性或其连字符别名
     * @param {object} _ - 代理目标
     * @param {string|symbol} key - 待检查的属性键
     * @returns {boolean} 是否存在该属性
     */
    has(_, key) {
      if (typeof key !== 'string') return false;

      const kebab =
        kebabKeys.get(key) ??
        key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

      return (
        Object.hasOwn(allDefs, key) ||
        Object.hasOwn(rawProps, key) ||
        Object.hasOwn(userAttrs, key) ||
        Object.hasOwn(userAttrs, kebab)
      );
    },

    /**
     * 合并定义和用户输入的键，并将透传键归一为驼峰形式
     * @returns {Array<string>} 去重后的属性键列表
     */
    ownKeys() {
      const keys = new Set([
        ...Object.keys(allDefs),
        ...Object.keys(rawProps),
        ...Object.keys(userAttrs).map(camelize),
      ]);

      return [...keys];
    },

    /**
     * 为已定义或直接传入的属性提供可枚举的只读描述符
     * @param {object} _ - 代理目标
     * @param {string|symbol} key - 待检查的属性键
     * @returns {{
     *   configurable: true,
     *   enumerable: true,
     *   writable: false
     * }|undefined} 属性描述符，未匹配时返回 undefined
     */
    getOwnPropertyDescriptor(_, key) {
      if (
        Object.hasOwn(allDefs, key) ||
        Object.hasOwn(rawProps, key) ||
        Object.hasOwn(userAttrs, key)
      ) {
        return { configurable: true, enumerable: true, writable: false };
      }

      return undefined;
    },
  });
}

/**
 * 按插件顺序合并运行时属性定义，后注册的同名属性覆盖前者
 * @param {Array<{
 *   name: string,
 *   apiVersion: number,
 *   props?: Record<string, import('vue').Prop<unknown>>,
 *   setup: (ctx: object) => void|object
 * }>} plugins - 插件列表
 * @returns {Record<string, import('vue').Prop<unknown>>} 无原型的插件属性定义集合
 */
export function collectPluginProps(plugins) {
  const defs = Object.create(null);

  for (const plugin of plugins || []) {
    if (plugin?.props) {
      Object.assign(defs, plugin.props);
    }
  }

  return defs;
}

/**
 * 从透传 attrs 中剔除插件运行时 props，得到可落到根 DOM 的 fallthrough 属性
 * （核心 props / 已声明 emits 本就不在 attrs 中）
 * @param {Record<string, *>} attrs - setup 透传属性
 * @param {Record<string, import('vue').Prop<unknown>>} [pluginPropDefs] - 插件 props 定义
 * @returns {Record<string, *>} 可安全合并到 wrapper 的属性
 */
export function pickWrapperFallthroughAttrs(attrs, pluginPropDefs = {}) {
  const out = Object.create(null);

  if (!attrs) return out;

  for (const key of Object.keys(attrs)) {
    const blocked =
      Object.hasOwn(pluginPropDefs, key) ||
      (key.includes('-') && Object.hasOwn(pluginPropDefs, camelize(key)));

    if (!blocked) out[key] = attrs[key];
  }

  return out;
}
