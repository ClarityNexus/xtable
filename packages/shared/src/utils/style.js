import { isClient } from '@vueuse/core';
import { isObject, entries, keys } from 'lodash-es';

/**
 * 将连字符形式的样式名称转换为驼峰形式
 * @param {string} str - 样式名称
 * @returns {string} 驼峰形式的名称
 */
function camelize(str) {
  return str.replace(/-(\w)/g, (_, c) => (c ? c.toUpperCase() : ''));
}

/**
 * 将 CSS 属性名转换为样式对象可读取的键
 * @param {string} str - CSS 属性名
 * @returns {string} 兼容 float 属性的样式键
 */
function normalizeKey(str) {
  const key = camelize(str);

  return key === 'float' ? 'cssFloat' : key;
}

/**
 * 优先读取单项内联样式，否则读取计算样式
 * @param {HTMLElement} element - 目标元素
 * @param {string} styleName - 样式属性名
 * @returns {string|undefined} 样式值或不可用的内联属性值
 */
function getSingleStyle(element, styleName) {
  const key = normalizeKey(styleName);

  try {
    const style = element.style[key];

    if (style) return style;

    const computed = document.defaultView?.getComputedStyle(element, '');

    return computed ? computed[key] : '';
  } catch {
    return element.style[key];
  }
}

/**
 * 复用计算样式批量读取属性，计算失败时回退到内联样式
 * @param {HTMLElement} element - 目标元素
 * @param {Array<string>} props - 要读取的样式属性名
 * @returns {Record<string, string|undefined>} 以原属性名为键的样式值映射
 */
function getMultipleStyles(element, props) {
  const result = {};

  try {
    const computed = document.defaultView?.getComputedStyle(element, '');

    for (const prop of props) {
      const key = normalizeKey(prop);

      result[prop] = element.style[key] || (computed ? computed[key] : '');
    }
  } catch {
    for (const prop of props) {
      const key = normalizeKey(prop);

      result[prop] = element.style[key] || '';
    }
  }

  return result;
}

/**
 * 读取一个或多个样式属性，非浏览器环境或无效输入返回空结果
 * @param {HTMLElement|null|undefined} element - 目标元素
 * @param {string|Array<string>} styleName - 样式属性名或属性名列表
 * @returns {string|Record<string, string|undefined>|undefined} 单项样式值或多项样式映射
 */
export const getStyle = (element, styleName) => {
  if (!isClient || !element || !styleName)
    return Array.isArray(styleName) ? {} : '';

  return Array.isArray(styleName)
    ? getMultipleStyles(element, styleName)
    : getSingleStyle(element, styleName);
};

/**
 * 设置单项内联样式或批量应用样式映射
 * @param {HTMLElement|null|undefined} element - 目标元素
 * @param {string|Record<string, string|number>} styleName - 样式属性名或样式映射
 * @param {string|number} [value] - 设置单项属性时使用的值
 */
export const setStyle = (element, styleName, value) => {
  if (!element || !styleName) return;

  if (isObject(styleName)) {
    entries(styleName).forEach(([prop, val]) => setStyle(element, prop, val));
  } else {
    const key = camelize(styleName);

    element.style[key] = value;
  }
};

/**
 * 清空指定属性或样式映射中各属性的内联样式
 * @param {HTMLElement|null|undefined} element - 目标元素
 * @param {string|Record<string, *>} style - 要清空的属性名或样式映射，仅使用键，值不参与处理
 */
export const removeStyle = (element, style) => {
  if (!element || !style) return;

  if (isObject(style)) {
    keys(style).forEach((prop) => removeStyle(element, prop));
  } else {
    setStyle(element, style, '');
  }
};

/**
 * 读取并去除 CSS 自定义属性值两端的空白
 * @param {Element|null|undefined} element - 目标元素
 * @param {string} propertyName - CSS 自定义属性名
 * @returns {string} 属性值，无法读取时返回空字符串
 */
export function getCssVariable(element, propertyName) {
  if (!isClient || !element || !propertyName) return '';

  try {
    const computed = document.defaultView?.getComputedStyle(element, '');

    return computed ? computed.getPropertyValue(propertyName).trim() : '';
  } catch {
    return '';
  }
}
