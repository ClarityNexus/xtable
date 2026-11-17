import { cloneDeep } from 'lodash-es';

/**
 * 深拷贝数据，优先使用原生结构化克隆；调用方负责先剥除 Vue 代理
 * @param {*} val - 待克隆的数据（宜为 raw）
 * @returns {*} 与原始数据独立的副本
 */
export function deepClone(val) {
  const cloneFn =
    typeof structuredClone === 'function' ? structuredClone : cloneDeep;

  return cloneFn(val);
}
