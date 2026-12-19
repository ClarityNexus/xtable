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
