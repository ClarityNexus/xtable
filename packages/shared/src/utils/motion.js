import { getStyle } from './style';

/**
 * Web Animations API 的 fill 模式
 * @typedef {'none'|'forwards'|'backwards'|'both'|'auto'} MotionFillMode
 */

/**
 * 元素淡出与高度折叠动画的时长，单位为毫秒
 * @type {number}
 */
export const EXIT_MS = 220;

/**
 * 元素展开淡入动画的时长，单位为毫秒
 * @type {number}
 */
export const ENTER_MS = 200;

/**
 * 元素闪烁提示的时长，单位为毫秒
 * @type {number}
 */
export const FLASH_MS = 180;

/**
 * 等待至少一帧动画调度后完成，调用环境需支持 requestAnimationFrame
 * @param {number} [count] - 要等待的帧数，默认为二
 * @returns {Promise<void>} 指定帧数经过后完成的任务
 */
export function waitFrames(count = 2) {
  return new Promise((resolve) => {
    let left = Math.max(1, count);

    /**
     * 递减剩余帧数并继续调度，帧数耗尽时完成等待
     */
    function tick() {
      left -= 1;

      if (left <= 0) {
        resolve();

        return;
      }

      requestAnimationFrame(tick);
    }

    requestAnimationFrame(tick);
  });
}

/**
 * 检查减少动态效果偏好和动画 API 支持情况
 * @param {Element} [el] - 可选的目标元素
 * @returns {boolean} 是否应跳过动画
 */
export function shouldSkipMotion(el) {
  if (
    typeof matchMedia === 'function' &&
    matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    return true;
  }

  if (el && typeof el.animate !== 'function') return true;

  return (
    typeof Element === 'undefined' ||
    typeof Element.prototype.animate !== 'function'
  );
}

/**
 * 等待动画结束，并将取消动画导致的拒绝转为正常完成
 * @param {Animation} animation - 要等待的动画实例
 * @returns {Promise<void>} 动画结束或取消后完成的任务
 */
export function settleAnimation(animation) {
  return animation.finished.then(
    () => undefined,
    () => undefined,
  );
}

/**
 * 同时播放多个元素的动画并等待全部结束，不支持动画时直接完成
 * @param {Array<Element>} elements - 要播放动画的元素
 * @param {Parameters<HTMLElement['animate']>[0]} keyframes - 动画关键帧，结构遵循原生 Web Animations API
 * @param {number} duration - 动画时长，单位为毫秒
 * @param {{ easing?: string, fill?: MotionFillMode }} [options] - easing 默认 ease-in；fill 默认 none，避免 forwards 钉死 background
 * @returns {Promise<void>} 全部动画结束或取消后完成的任务
 */
export function animateAll(elements, keyframes, duration, options = {}) {
  const easing = options.easing ?? 'ease-in';

  const fill = options.fill ?? 'none';

  if (!elements.length || shouldSkipMotion(elements[0])) {
    return Promise.resolve();
  }

  const animations = elements.map((el) =>
    el.animate(keyframes, {
      duration,
      easing,
      fill,
    }),
  );

  return Promise.all(
    animations.map((animation) => settleAnimation(animation)),
  ).then(() => {
    // 结束后取消，防止个别环境仍保留合成样式压过 sticky 单元格背景
    animations.forEach((animation) => {
      try {
        animation.cancel();
      } catch {
        /* ignore */
      }
    });

    return undefined;
  });
}

/**
 * 播放元素淡出与高度折叠动画，并保留退出状态供调用方移除元素
 * @param {HTMLElement|null|undefined} el - 要退出的元素
 * @returns {Promise<void>} 退出动画完成的任务
 */
export function playElementExit(el) {
  if (!el?.isConnected || shouldSkipMotion(el)) return Promise.resolve();

  const { height } = el.getBoundingClientRect();

  const style = getStyle(el, [
    'marginTop',
    'marginBottom',
    'paddingTop',
    'paddingBottom',
  ]);

  el.classList.add('clarity-xtable--item-exiting');
  el.style.overflow = 'hidden';
  el.style.boxSizing = 'border-box';

  return settleAnimation(
    el.animate(
      [
        {
          opacity: 1,
          height: `${height}px`,
          marginTop: style.marginTop,
          marginBottom: style.marginBottom,
          paddingTop: style.paddingTop,
          paddingBottom: style.paddingBottom,
        },
        {
          opacity: 0,
          height: '0px',
          marginTop: '0px',
          marginBottom: '0px',
          paddingTop: '0px',
          paddingBottom: '0px',
        },
      ],
      { duration: EXIT_MS, easing: 'ease-in', fill: 'forwards' },
    ),
  );
}

/**
 * 播放元素展开淡入动画，结束后清理临时类名和布局样式
 * @param {HTMLElement|null|undefined} el - 要进入的元素
 * @returns {Promise<void>} 进入动画和状态清理完成的任务
 */
export function playElementEnter(el) {
  if (!el?.isConnected || shouldSkipMotion(el)) return Promise.resolve();

  const { height } = el.getBoundingClientRect();

  el.classList.add('clarity-xtable--item-entering');
  el.style.overflow = 'hidden';
  el.style.boxSizing = 'border-box';

  return settleAnimation(
    el.animate(
      [
        {
          opacity: 0,
          height: '0px',
          transform: 'translateY(-4px)',
        },
        {
          opacity: 1,
          height: `${height}px`,
          transform: 'translateY(0)',
        },
      ],
      { duration: ENTER_MS, easing: 'ease-out', fill: 'forwards' },
    ),
  ).then(() => {
    el.classList.remove('clarity-xtable--item-entering');
    el.style.overflow = '';
    el.style.boxSizing = '';

    return undefined;
  });
}

/**
 * 为已连接的目标元素播放闪烁提示并清理提示类名
 * 用 inset box-shadow 叠色，不改 background-color，避免固定/冻结列动画瞬间透底
 * @param {HTMLElement|Array<HTMLElement>} targets - 单个元素或元素列表
 * @param {string} [color] - 闪烁叠色，默认为 rgba(64, 158, 255, 0.18)
 * @returns {Promise<void>} 闪烁动画和类名清理完成的任务
 */
export function playElementsFlash(targets, color = 'rgba(64, 158, 255, 0.18)') {
  const list = (Array.isArray(targets) ? targets : [targets]).filter(
    (el) => el?.isConnected,
  );

  if (!list.length || shouldSkipMotion(list[0])) return Promise.resolve();

  const flash = `inset 0 0 0 9999px ${color}`;

  list.forEach((el) => el.classList.add('clarity-xtable--flash'));

  return animateAll(
    list,
    [
      { boxShadow: flash },
      { boxShadow: flash, offset: 0.35 },
      { boxShadow: 'inset 0 0 0 9999px rgba(0, 0, 0, 0)' },
    ],
    FLASH_MS,
    { easing: 'ease-out', fill: 'none' },
  ).then(() => {
    list.forEach((el) => {
      el.classList.remove('clarity-xtable--flash');
      el.style.removeProperty('box-shadow');
      // 兼容旧闪烁残留的 background 钉死
      el.style.removeProperty('background-color');
    });

    return undefined;
  });
}
