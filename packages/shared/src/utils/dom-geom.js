import { getStyle } from './style';

/**
 * 累加容器中按 DOM 顺序位于目标之前的 sticky 元素高度
 * @param {Element|null|undefined} targetElement - 目标元素
 * @param {Element|Window|null|undefined} containerElement - 搜索容器
 * @returns {number} 累计高度，窗口容器或无效输入返回零
 */
export function getStickyElementHeightBeforeTarget(
  targetElement,
  containerElement,
) {
  if (!targetElement || !containerElement) return 0;

  if (containerElement === window) return 0;

  // TreeWalker 按文档序前进并在目标处停止，避免大表 querySelectorAll('*') 分配全量 NodeList
  if (typeof document !== 'undefined' && document.createTreeWalker) {
    const walker = document.createTreeWalker(
      containerElement,
      NodeFilter.SHOW_ELEMENT,
    );

    let total = 0;

    let current = walker.currentNode;

    while (current) {
      if (current === targetElement) return total;

      if (
        current !== containerElement &&
        getStyle(current, 'position') === 'sticky'
      ) {
        total += current.offsetHeight;
      }

      current = walker.nextNode();
    }

    return total;
  }

  let total = 0;

  const elements = containerElement.querySelectorAll('*');

  for (let i = 0, len = elements.length; i < len; i += 1) {
    const element = elements[i];

    if (element === targetElement) return total;

    if (getStyle(element, 'position') === 'sticky') {
      total += element.offsetHeight;
    }
  }

  return total;
}

/**
 * 沿 offsetParent 链累加元素的纵向布局偏移
 * @param {HTMLElement|null|undefined} el - 起始元素
 * @returns {number} 累计纵向偏移，单位为像素
 */
function getOffsetTop(el) {
  let offset = 0;

  let parent = el;

  while (parent) {
    offset += parent.offsetTop;
    parent = parent.offsetParent;
  }

  return offset;
}

/**
 * 计算元素与容器累计纵向布局偏移的绝对差
 * @param {HTMLElement} el - 目标元素
 * @param {HTMLElement} containerEl - 参照容器
 * @returns {number} 纵向距离，单位为像素
 */
export const getOffsetTopDistance = (el, containerEl) => {
  return Math.abs(getOffsetTop(el) - getOffsetTop(containerEl));
};

/**
 * 读取元素四边内边距并转换为整数像素值
 * @param {HTMLElement} el - 目标元素
 * @returns {{
 *   left: number,
 *   right: number,
 *   top: number,
 *   bottom: number
 * }} 四边内边距，无法解析的属性值为 NaN
 */
export function getPadding(el) {
  const styles = getStyle(el, [
    'paddingLeft',
    'paddingRight',
    'paddingTop',
    'paddingBottom',
  ]);

  return {
    left: Number.parseInt(styles.paddingLeft, 10),
    right: Number.parseInt(styles.paddingRight, 10),
    top: Number.parseInt(styles.paddingTop, 10),
    bottom: Number.parseInt(styles.paddingBottom, 10),
  };
}
