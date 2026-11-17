import { toRaw } from 'vue';

/** 按行身份和功能命名空间隔离的旁路元数据。 */
const ROW_FEATURE_META = new WeakMap();

/**
 * 读取功能旁路元数据，响应式代理与原始行共享身份
 * @template {object} [M=Record<string, unknown>]
 * @param {object} row - 业务行
 * @param {string} namespace - 功能命名空间
 * @returns {M|undefined} 元数据；未登记时为 undefined
 */
export function getRowFeatureMeta(row, namespace) {
  return ROW_FEATURE_META.get(toRaw(row))?.get(namespace);
}

/**
 * 登记功能旁路元数据，不修改业务行或其他功能的元数据
 * @template {object} M
 * @param {object} row - 业务行
 * @param {string} namespace - 功能命名空间
 * @param {M} meta - 元数据对象
 */
export function setRowFeatureMeta(row, namespace, meta) {
  const target = toRaw(row);

  if (target == null || typeof target !== 'object') return;

  let features = ROW_FEATURE_META.get(target);

  if (!features) {
    features = new Map();
    ROW_FEATURE_META.set(target, features);
  }

  features.set(namespace, meta);
}
