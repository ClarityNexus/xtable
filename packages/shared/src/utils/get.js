import { isFunction, isArray } from 'lodash-es';

/**
 * 解析静态值或动态函数；候选数组按顺序取首个真值，否则返回最后结果
 * @param {*} key - 静态值、动态函数或候选值数组
 * @param {...*} args - 传递给动态函数的参数
 * @returns {*} 解析后的属性值
 */
export function getPropValue(key, ...args) {
  if (isArray(key)) {
    let resolved;

    for (let i = 0; i < key.length; i += 1) {
      resolved = getPropValue(key[i], ...args);

      if (resolved) return resolved;
    }

    return resolved;
  }

  return isFunction(key) ? key(...args) : key;
}
