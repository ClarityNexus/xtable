const ease = [0.2, 0.8, 0.2, 1];

const settled = { opacity: 1, x: 0, y: 0, scale: 1 };

const fromByKind = {
  fade: { opacity: 0 },
  rise: { opacity: 0, y: 18 },
  left: { opacity: 0, x: -20 },
  right: { opacity: 0, x: 24 },
  pop: { opacity: 0, y: 14, scale: 0.94 },
};

const reduced =
  typeof window !== 'undefined' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * 生成首次可见时的入场动画配置，减少动态效果偏好下直接使用终态
 * @param {string} kind - 动画类型，未知类型使用上浮效果
 * @param {number} [index] - 用于错峰延迟的元素索引，默认为零
 * @returns {{
 *   initial: {
 *     opacity: number,
 *     x?: number,
 *     y?: number,
 *     scale?: number
 *   },
 *   visibleOnce: {
 *     opacity: number,
 *     x: number,
 *     y: number,
 *     scale: number,
 *     transition?: {
 *       delay: number,
 *       duration: number,
 *       ease: Array<number>
 *     }
 *   }
 * }} 初始状态与首次可见动画状态
 */
export function enterMotion(kind, index = 0) {
  if (reduced) {
    return { initial: settled, enter: settled, visibleOnce: settled };
  }

  let duration = 0.7;

  if (kind === 'fade') duration = 0.42;

  const visible = {
    ...settled,
    transition: {
      delay: index * 0.05,
      duration,
      ease,
    },
  };

  return {
    initial: fromByKind[kind] || fromByKind.rise,
    enter: visible,
    visibleOnce: visible,
  };
}
