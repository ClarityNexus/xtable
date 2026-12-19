import { getPadding } from './dom-geom';

/**
 * 在容差之外比较两个尺寸，避免子像素误差误判溢出
 * @param {number} a - 待比较尺寸
 * @param {number} b - 参照尺寸
 * @param {number} [epsilon] - 允许的尺寸误差，默认为 0.03
 * @returns {boolean} 前者是否超过后者与容差之和
 */
export function isGreaterThan(a, b, epsilon = 0.03) {
  return a - b > epsilon;
}

/**
 * 使用内容 Range 与内边距判断文本溢出，兼容旧版 Firefox
 * @param {HTMLElement|null|undefined} el - 文本元素
 * @returns {boolean} 文本是否超出元素可见尺寸
 */
export function checkOverflowByRange(el) {
  if (typeof document === 'undefined' || !el) return false;

  const range = document.createRange();

  range.setStart(el, 0);

  range.setEnd(el, el.childNodes.length);

  const { width: rangeWidth, height: rangeHeight } =
    range.getBoundingClientRect();

  const { width: elWidth, height: elHeight } = el.getBoundingClientRect();

  const { left, right, top, bottom } = getPadding(el);

  const horizontalPadding = left + right;

  const verticalPadding = top + bottom;

  return (
    isGreaterThan(rangeWidth + horizontalPadding, elWidth) ||
    isGreaterThan(rangeHeight + verticalPadding, elHeight) ||
    (isGreaterThan(el.scrollWidth, el.clientWidth) &&
      isGreaterThan(el.scrollWidth, elWidth))
  );
}

/**
 * 单行比较滚动宽度，多行比较滚动高度以判断文本溢出
 * @param {HTMLElement} el - 文本元素
 * @param {number} rows - 文本行数限制
 * @returns {boolean} 文本是否超出可见区域
 */
export function checkOverflowByScroll(el, rows) {
  if (rows === 1) {
    return isGreaterThan(el.scrollWidth, el.clientWidth, 0);
  }

  return isGreaterThan(el.scrollHeight, el.clientHeight, 0);
}
