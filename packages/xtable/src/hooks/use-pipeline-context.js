import { inject } from 'vue';
import { PIPELINE_CONTEXT_KEY, ROOT_SURFACE_KEY } from '../constants/inject';

/** 标记 root.surface 上的惰性配置 getter（勿与零参 handler 混淆） */
export const SURFACE_LAZY = Symbol('root.surface.lazy');

/**
 * 包装惰性配置 getter，供 createRootSurface 使用。
 * 非 use* 生命周期钩子：纯标记工厂，与 inject 无关；与本文件 surface 读取同居。
 * @param {() => *} getter - 零参读取函数
 * @returns {() => *} 带 SURFACE_LAZY 标记的 getter
 */
export function surfaceLazy(getter) {
  getter[SURFACE_LAZY] = true;

  return getter;
}

/**
 * 读取管线分域上下文
 * @returns {object|undefined} pipeline.context
 */
export function usePipelineContext() {
  return inject(PIPELINE_CONTEXT_KEY, undefined);
}

/**
 * 读取根层 header/body/pager/menu 稳定表面
 * @returns {{
 *   header?: object,
 *   body?: object,
 *   pager?: object,
 *   menu?: object
 * }|undefined} root.surface
 */
export function useRootSurface() {
  return inject(ROOT_SURFACE_KEY, undefined);
}

/**
 * 解包 surface 字段：仅调用 surfaceLazy 标记的 getter
 * @param {*} value - surface 上的原始值
 * @returns {*} 解包后的值
 */
function resolveSurfaceValue(value) {
  return typeof value === 'function' && value[SURFACE_LAZY] ? value() : value;
}

/**
 * 注入根表面切片，并提供 prop 优先的读取协议
 * @param {'header'|'body'|'pager'|'menu'} slice - 根表面分区
 * @param {Record<string, *>} props - 组件 props（显式传入优先于 surface）
 * @returns {{
 *   surface: object|undefined,
 *   readSurface: (key: string, fallback?: *) => *
 * }} 切片与读取器
 */
export function useRootSurfaceSlice(slice, props) {
  const surface = useRootSurface()?.[slice];

  /**
   * 读取 prop 或 root.surface 切片字段
   * @param {string} key - 字段名
   * @param {*} [fallback] - prop 与 surface 皆空时的回退
   * @returns {*} 字段值
   */
  function readSurface(key, fallback) {
    if (props[key] !== undefined && props[key] !== null) return props[key];

    const resolved = resolveSurfaceValue(surface?.[key]);

    return resolved !== undefined && resolved !== null ? resolved : fallback;
  }

  return { surface, readSurface };
}
