/**
 * 同帧内按 root+selector 缓存 querySelectorAll 结果，下一帧失效
 * 用于键盘导航、滚动定位、列/行拖拽与菜单强调等短生命周期 DOM 扫描
 */

/** @type {WeakMap<Element, Map<string, Array<Element>>>} */
const CACHE = new WeakMap();

/** @type {WeakMap<Element, number>} */
const FRAME = new WeakMap();

/**
 * 读取并缓存 root.querySelectorAll(selector)
 * @param {Element|null|undefined} root - 查询根
 * @param {string} selector - CSS 选择器
 * @returns {Array<Element>} 匹配节点列表（浅拷贝数组，可安全 filter/map）
 */
export function queryAllCached(root, selector) {
  if (!root?.querySelectorAll) return [];

  let bySel = CACHE.get(root);

  if (!bySel) {
    bySel = new Map();
    CACHE.set(root, bySel);
  }

  const hit = bySel.get(selector);

  if (hit) return hit;

  const nodes = Array.from(root.querySelectorAll(selector));

  bySel.set(selector, nodes);

  if (typeof requestAnimationFrame === 'function' && !FRAME.has(root)) {
    const id = requestAnimationFrame(() => {
      FRAME.delete(root);
      CACHE.delete(root);
    });

    FRAME.set(root, id);
  }

  return nodes;
}
