import { escapeCssAttr, VIRTUAL_COL_KEY_ATTR } from '@claritynexus/shared';
import { queryAllCached } from './dom-query-cache';

/** 列宽拖拽辅助线的类名 */
export const CLS_COL_GUIDE = 'clarity-xtable--col-resize-guide';

/** 列宽拖拽期间文档根节点的状态类名 */
export const CLS_RESIZING_COL = 'clarity-xtable-resizing-col';

/** 表头、单元格与列宽节点保存列标识的属性 */
export const ATTR_COL_KEY = VIRTUAL_COL_KEY_ATTR;

/** 标记表头是否允许调整列宽的属性 */
export const ATTR_RESIZABLE = 'data-v-col-resizable';

/**
 * 创建列宽拖拽上下文，统一初始与复位时的字段
 * @returns {{
 *   startX: number,
 *   startW: number,
 *   col: object|null,
 *   thEl: HTMLElement|null,
 *   liveCols: Array<HTMLElement>,
 *   columnMin: number,
 *   columnMax: number,
 *   snapshots: Array<{node: HTMLElement, width: string}>
 * }} 空白拖拽上下文，数值与节点为默认值
 */
export function createResizeCtx() {
  return {
    startX: 0,
    startW: 0,
    col: null,
    thEl: null,
    liveCols: [],
    columnMin: 0,
    columnMax: Infinity,
    snapshots: [],
  };
}

/**
 * 计算表头右边框内侧相对表格根节点的位置
 * @param {HTMLElement} th - 表头单元格
 * @param {HTMLElement} root - 表格根节点
 * @returns {number} 引导线右边缘的横向位置
 */
export function getResizeGuideEdge(th, root) {
  return (
    th.getBoundingClientRect().right -
    root.getBoundingClientRect().left -
    (parseFloat(getComputedStyle(th).borderRightWidth) || 0)
  );
}

/**
 * 同步列宽引导线位置与像素读数，不改变悬停或拖拽状态
 * @param {HTMLElement} root - 表格根节点
 * @param {HTMLElement} th - 表头单元格
 * @param {number} width - 当前列宽
 */
export function placeColumnGuide(root, th, width) {
  const guide = root?.querySelector(`.${CLS_COL_GUIDE}`);

  if (!guide || !th) return;

  const edge = getResizeGuideEdge(th, root);

  guide.style.transform = `translateX(${Math.round(edge)}px) translateX(-100%)`;

  const readout = guide.querySelector('.clarity-xtable--resize-readout');

  if (readout) readout.textContent = String(width);
}

/**
 * 收集表格中同一列标识对应的列宽和单元格节点
 * @param {HTMLElement} root - 表格根元素
 * @param {string} key - 列标识
 * @returns {Array<HTMLElement>} 匹配的 DOM 节点
 */
export function getColumnNodes(root, key) {
  if (!root || !key) return [];

  return queryAllCached(root, `[${ATTR_COL_KEY}="${escapeCssAttr(key)}"]`);
}

/**
 * 将像素宽度原地写入匹配列节点的内联样式
 * @param {Array<HTMLElement>} nodes - 列相关节点
 * @param {number} width - 目标像素宽度
 */
export function applyColumnWidth(nodes, width) {
  const px = `${width}px`;

  for (let i = 0; i < nodes.length; i += 1) {
    nodes[i].style.width = px;
  }
}

/**
 * 恢复拖拽开始前保存的列节点宽度
 * @param {Array<{node: HTMLElement, width: string}>} snapshots - 宽度快照
 */
export function restoreColumnSnapshots(snapshots) {
  snapshots.forEach(({ node, width }) => {
    node.style.width = width;
  });
}
