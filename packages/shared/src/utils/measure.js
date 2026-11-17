import { ELLIPSIS_STR } from '../constants/typography';
import { getStyle } from './style';

let canvasContext = null;

/**
 * 懒创建并复用文本测量用的二维画布上下文
 * @returns {CanvasRenderingContext2D|null} 画布上下文，服务端或创建失败时为 null
 */
export function getCanvasContext() {
  if (typeof document === 'undefined') return null;

  if (!canvasContext) {
    const canvas = document.createElement('canvas');

    canvasContext = canvas.getContext('2d');
  }

  return canvasContext;
}

let domInstance = null;

/**
 * 获取共用测量元素，未连接时创建并挂载到 document.body
 * @returns {HTMLDivElement} 用于测量文本布局的元素
 */
export function getMeasureDom() {
  if (!domInstance?.isConnected) {
    domInstance = document.createElement('div');

    document.body.appendChild(domInstance);
  }

  return domInstance;
}

/**
 * 移除共用测量元素并释放缓存的画布上下文
 */
export function disposeMeasureDom() {
  if (domInstance?.parentNode) {
    domInstance.parentNode.removeChild(domInstance);
  }

  domInstance = null;
  canvasContext = null;
}

/**
 * 创建可独立释放的文本宽度测量器，画布不可用时按字符数估算
 * @returns {{
 *   measureText: (text: *, font?: string) => number,
 *   dispose: () => void
 * }} 包含测量与释放方法的测量器
 */
export function createTextMeasurer() {
  let canvas = null;

  /**
   * 使用指定字体测量文本宽度，无法使用画布时每字符按八像素估算
   * @param {*} text - 要测量的文本值
   * @param {string} [font] - 画布字体配置，默认为 14px sans-serif
   * @returns {number} 文本宽度，单位为像素
   */
  function measureText(text, font = '14px sans-serif') {
    const value = text == null ? '' : String(text);

    if (typeof document === 'undefined') return value.length * 8;

    if (!canvas) canvas = document.createElement('canvas');

    let context;

    try {
      context = canvas.getContext?.('2d');
    } catch {
      context = null;
    }

    if (!context) return value.length * 8;

    context.font = font;

    return context.measureText(value).width;
  }

  return {
    measureText,
    /**
     * 释放当前测量器持有的画布引用
     */
    dispose() {
      canvas = null;
    },
  };
}

/**
 * 在指定宽度和容器字体下测量文本换行后的高度
 * @param {HTMLElement} container - 提供字体的容器
 * @param {number} width - 测量宽度，单位为像素
 * @param {string} text - 要测量的文本
 * @returns {number} 文本布局高度，单位为像素
 */
function measureTextHeight(container, width, text) {
  const dom = getMeasureDom();

  const font = getStyle(container, 'font');

  dom.style.cssText = `
    position: fixed;
    top: -9999px;
    z-index: -9999;
    width: ${width}px;
    font: ${font};
    word-break: break-word;
  `;

  dom.textContent = text;

  const height = dom.clientHeight;

  return height;
}

/**
 * 二分查找追加省略符与后缀后仍满足尺寸限制的文本前缀
 * @param {string} text - 原始文本
 * @param {string} suffix - 省略符后的附加文本
 * @param {(candidate: string) => number} measureFn - 测量候选文本尺寸的函数
 * @param {number} maxSize - 允许的最大尺寸
 * @returns {string} 不包含省略符与后缀的截断前缀
 */
function binaryTruncate(text, suffix, measureFn, maxSize) {
  let start = 0;

  let end = text.length;

  while (start <= end) {
    const mid = Math.floor((start + end) / 2);

    if (
      measureFn(`${text.substring(0, mid)}${ELLIPSIS_STR}${suffix}`) <= maxSize
    ) {
      start = mid + 1;
    } else {
      end = mid - 1;
    }
  }

  return text.substring(0, end);
}

/**
 * 使用 DOM 布局判断多行文本是否溢出并计算可显示前缀
 * @param {HTMLElement} container - 提供字体的容器
 * @param {string} text - 原始文本
 * @param {string} suffix - 省略符后的附加文本
 * @param {object} dimensions - 可显示区域尺寸
 * @param {number} dimensions.width - 可显示宽度，单位为像素
 * @param {number} dimensions.height - 可显示高度，单位为像素
 * @returns {{
 *   ellipsis: boolean,
 *   content: string
 * }} 是否省略及可显示文本的结果
 */
export function measureTextByDom(container, text, suffix, { width, height }) {
  const visibleMaxHeight = Math.ceil(height);

  const maxHeight = measureTextHeight(container, width, text);

  if (maxHeight <= visibleMaxHeight) {
    return {
      ellipsis: false,
      content: text,
    };
  }

  return {
    ellipsis: true,
    content: binaryTruncate(
      text,
      suffix,
      (s) => measureTextHeight(container, width, s),
      visibleMaxHeight,
    ),
  };
}

/**
 * 使用画布判断单行文本是否溢出，画布不可用时回退到 DOM 测量
 * @param {HTMLElement} container - 提供字体与回退高度的容器
 * @param {string} text - 原始文本
 * @param {string} suffix - 省略符后的附加文本
 * @param {object} dimensions - 可显示区域尺寸
 * @param {number} dimensions.width - 可显示宽度，单位为像素
 * @returns {{
 *   ellipsis: boolean,
 *   content: string
 * }} 是否省略及可显示文本的结果
 */
export function measureTextByCanvas(container, text, suffix, { width }) {
  const ctx = getCanvasContext();

  if (!ctx)
    return measureTextByDom(container, text, suffix, {
      width,
      height: container.clientHeight,
    });

  ctx.font = getStyle(container, 'font');

  if (ctx.measureText(text).width <= width) {
    return {
      ellipsis: false,
      content: text,
    };
  }

  return {
    ellipsis: true,
    content: binaryTruncate(
      text,
      suffix,
      (s) => ctx.measureText(s).width,
      width,
    ),
  };
}
