import { isVirtualExpandRow } from '../../utils/dom-attr';

/**
 * 将展开行解析为对应的数据行，供行高索引按数据下标记账
 * @param {Element|null|undefined} el - 数据行或展开行
 * @returns {Element|null} 数据行节点；无法解析时为 null
 */
export function resolveVirtualMeasureRow(el) {
  if (!el) return null;

  if (isVirtualExpandRow(el)) return el.previousElementSibling ?? null;

  return el;
}

/**
 * 读取数据行占用高度；若紧随展开行则计入展开高度
 * @param {Element|null|undefined} el - 数据行或展开行
 * @param {number} [boxHeight] - ResizeObserver 给出的 border-box 高度
 * @returns {number} 合并后的行高；无法测量时为 NaN
 */
export function measureVirtualRowHeight(el, boxHeight) {
  const row = resolveVirtualMeasureRow(el);

  if (!row) return NaN;

  let height =
    row === el && Number.isFinite(boxHeight) && boxHeight > 0
      ? boxHeight
      : row.getBoundingClientRect().height;

  const next = row.nextElementSibling;

  if (isVirtualExpandRow(next)) {
    height += next.getBoundingClientRect().height;
  }

  return height;
}
