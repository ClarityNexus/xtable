import { isWindow } from './browser';
import { rAF, cAF } from './raf';
import { getStyle } from './style';

/**
 * 计算三次缓入缓出曲线在当前时间的位置
 * @param {number} current - 已经过的时间
 * @param {number} start - 起始值
 * @param {number} end - 结束值
 * @param {number} duration - 总持续时间
 * @returns {number} 当前插值结果
 */
export function easeInOutCubic(current, start, end, duration) {
  let time = current;

  const change = (end - start) / 2;

  time /= duration / 2;

  if (time < 1) {
    return change * time * time * time + start;
  }

  time -= 2;

  return change * (time * time * time + 2) + start;
}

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
 * 根据指定轴的 overflow 样式判断元素是否配置为滚动容器
 * @param {HTMLElement} el - 要检查的元素
 * @param {string} [axis] - 检查轴，可为 x、y 或 both，默认为 both
 * @returns {boolean} 是否配置了可滚动的溢出样式
 */
export function isScrollerContainer(el, axis = 'both') {
  const key =
    { x: 'overflow-x', y: 'overflow-y', both: 'overflow' }[axis] ?? 'overflow';

  const overflow = getStyle(el, key);

  return ['auto', 'scroll', 'overlay'].some((s) => overflow.includes(s));
}

/**
 * 从当前元素向上寻找指定轴的滚动容器，找不到时返回窗口
 * @param {HTMLElement|null|undefined} el - 搜索起点
 * @param {string} [axis] - 检查轴，可为 x、y 或 both，默认为 both
 * @returns {HTMLElement|Window} 最近的滚动容器
 */
export function getScrollerContainer(el, axis = 'both') {
  let parent = el;

  while (parent) {
    if ([window, document, document.documentElement].includes(parent)) {
      return window;
    }

    if (isScrollerContainer(parent, axis)) {
      return parent;
    }

    parent = parent.parentNode;
  }

  return parent || window;
}

/**
 * 统一读取元素或当前窗口的纵向滚动偏移
 * @param {HTMLElement|Window} el - 滚动目标
 * @returns {number} 纵向滚动偏移，单位为像素
 */
export function getScrollTop(el) {
  return isWindow(el) ? window.pageYOffset : el.scrollTop;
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
 * 在三百毫秒内平滑滚动到目标纵向位置，并提供取消调度入口
 * @param {HTMLElement|Window} el - 滚动目标
 * @param {number} from - 起始滚动偏移
 * @param {number} to - 目标滚动偏移
 * @param {() => void} [callback] - 滚动完成后的回调
 * @returns {() => void} 取消后续动画帧的函数
 */
export function animateScrollTo(el, from, to, callback) {
  let handle;

  const duration = 300;

  const startTime = Date.now();

  /**
   * 按已过时间更新滚动位置，继续调度或通知完成
   */
  function scroll() {
    const timestamp = Date.now();

    const time = timestamp - startTime;

    const nextScrollTop = easeInOutCubic(
      time > duration ? duration : time,
      from,
      to,
      duration,
    );

    if (isWindow(el)) {
      el.scrollTo(window.pageXOffset, nextScrollTop);
    } else {
      el.scrollTop = nextScrollTop;
    }

    if (time < duration) {
      handle = rAF(scroll);
    } else if (typeof callback === 'function') {
      callback();
    }
  }

  scroll();

  return () => {
    if (handle) {
      cAF(handle);
    }
  };
}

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

/**
 * 阻止事件继续传播
 * @param {Event} e - 要阻止传播的事件
 */
export function stopPropagation(e) {
  e.stopPropagation();
}

/**
 * 转义属性选择器双引号内的值；优先 CSS.escape，否则转义反斜杠与引号
 * @param {*} value - 属性值
 * @returns {string} 可安全写入 `[attr="..."]` 的字符串
 */
export function escapeCssAttr(value) {
  const text = String(value ?? '');

  if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') {
    return CSS.escape(text);
  }

  return text.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

/**
 * 读取单元格列标识（data-v-col-key）
 * @param {Element|null|undefined} cell - 单元格节点
 * @returns {string|null} 列键
 */
export function resolveColumnKey(cell) {
  const key = cell?.getAttribute?.('data-v-col-key');

  return key == null || key === '' ? null : key;
}

/**
 * 读取行节点的数据视图下标（data-v-index）
 * @param {Element|null|undefined} rowEl - 行节点
 * @returns {number} 零基下标；缺失或非数字时为 NaN
 */
export function resolveRowDataIndex(rowEl) {
  const raw = rowEl?.getAttribute?.('data-v-index');

  if (raw == null || raw === '') return NaN;

  return Number(raw);
}

/**
 * 解析单元格对应的数据视图行下标：合并主格用 span-row，否则用 tr 的 data-v-index
 * @param {Element|null|undefined} cell - 单元格节点
 * @param {Element|null|undefined} [rowEl] - 行节点；缺省时从 cell 向上查找
 * @returns {number} 零基行下标；缺失或非数字时为 NaN
 */
export function resolveSpanDataIndex(cell, rowEl) {
  const row = rowEl ?? cell?.closest?.('tr[data-v-index]');

  const raw =
    cell?.getAttribute?.('data-v-span-row') ??
    row?.getAttribute?.('data-v-index');

  if (raw == null || raw === '') return NaN;

  return Number(raw);
}
