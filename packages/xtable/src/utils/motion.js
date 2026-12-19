import {
  EXIT_MS,
  ENTER_MS,
  escapeCssAttr,
  getStyle,
  shouldSkipMotion,
  settleAnimation,
  animateAll,
  playElementsFlash,
  waitFrames,
  VIRTUAL_COL_KEY_ATTR,
  VIRTUAL_ROW_KEY_ATTR,
} from '@claritynexus/shared';
import { queryAllCached } from './dom-query-cache';

/** 复制及提交单元格操作成功时使用的闪烁背景色 */
export const FLASH_OK = 'rgba(103, 194, 58, 0.2)';

/** 清空单元格操作使用的闪烁背景色 */
export const FLASH_CLEAR = 'rgba(230, 162, 60, 0.22)';

/** 行列进入及强调操作使用的闪烁背景色 */
export const FLASH_ACCENT = 'rgba(64, 158, 255, 0.2)';

/**
 * 转义列标识，生成用于查找列节点的属性选择器
 * @param {string} columnKey - 列标识
 * @returns {string} 列属性选择器
 */
function columnSelector(columnKey) {
  return `[${VIRTUAL_COL_KEY_ATTR}="${escapeCssAttr(columnKey)}"]`;
}

/**
 * 转义行标识，生成用于查找表格行的属性选择器
 * @param {string|number} rowKey - 行标识
 * @returns {string} 行属性选择器
 */
function rowSelector(rowKey) {
  return `tr[${VIRTUAL_ROW_KEY_ATTR}="${escapeCssAttr(rowKey)}"]`;
}

/**
 * 从行或单元格上下文获取所属表格根节点
 * @param {object} ctx - 包含行节点或单元格节点的上下文
 * @returns {Element|null} 所属表格根节点，未找到时返回 null
 */
export function tableRootOf(ctx) {
  return (
    ctx?.rowEl?.closest?.('.clarity-xtable--grid') ||
    ctx?.cell?.closest?.('.clarity-xtable--grid') ||
    null
  );
}

/**
 * 查找指定列的表头及单元格节点，排除 col 元素
 * @param {Element} root - 表格根节点
 * @param {string} columnKey - 列标识
 * @returns {Array<Element>} 对应列的可视节点
 */
export function columnCells(root, columnKey) {
  if (!root || !columnKey) return [];

  return queryAllCached(root, columnSelector(columnKey)).filter(
    (el) => el.tagName !== 'COL',
  );
}

/**
 * 按行标识查找已渲染的表格行
 * @param {Element} root - 表格根节点
 * @param {string|number} rowKey - 行标识
 * @returns {Element|null} 对应行节点，未渲染时返回 null
 */
export function findRowEl(root, rowKey) {
  if (!root || rowKey == null || rowKey === '') return null;

  return root.querySelector(rowSelector(rowKey));
}

/**
 * 标记行退出状态并播放单元格删除动画
 * @param {Element} rowEl - 待退出的行节点
 * @returns {Promise} 动画结束或跳过动画时完成的任务
 */
export function playRowExit(rowEl) {
  if (!rowEl?.isConnected || shouldSkipMotion(rowEl)) return Promise.resolve();

  rowEl.classList.add('clarity-xtable--row-exiting');
  rowEl.setAttribute('aria-hidden', 'true');

  const cells = [...rowEl.children];

  if (!cells.length) return Promise.resolve();

  return animateAll(
    cells,
    [
      {
        opacity: 1,
        backgroundColor: 'transparent',
        transform: 'translateX(0)',
      },
      {
        opacity: 1,
        backgroundColor: 'rgba(255, 77, 79, 0.14)',
        transform: 'translateX(0)',
        offset: 0.18,
      },
      {
        opacity: 0,
        backgroundColor: 'transparent',
        transform: 'translateX(-10px)',
      },
    ],
    EXIT_MS,
    { easing: 'ease-in' },
  );
}

/**
 * 播放行进入动画，并在结束后移除进入状态类
 * @param {Element} rowEl - 待进入的行节点
 * @returns {Promise<void>} 动画及状态清理完成的任务
 */
export function playRowEnter(rowEl) {
  if (!rowEl?.isConnected || shouldSkipMotion(rowEl)) return Promise.resolve();

  rowEl.classList.add('clarity-xtable--row-entering');

  const cells = [...rowEl.children];

  if (!cells.length) return Promise.resolve();

  return animateAll(
    cells,
    [
      {
        opacity: 0,
        backgroundColor: FLASH_ACCENT,
        transform: 'translateY(-6px)',
      },
      {
        opacity: 1,
        backgroundColor: 'transparent',
        transform: 'translateY(0)',
      },
    ],
    ENTER_MS,
    { easing: 'ease-out' },
  ).then(() => {
    rowEl.classList.remove('clarity-xtable--row-entering');

    return undefined;
  });
}

/**
 * 收缩列宽并淡出列节点，根据隐藏或删除模式选择提示色
 * @param {Element} root - 表格根节点
 * @param {string} columnKey - 列标识
 * @param {'hide'|'delete'} [mode] - 列退出模式，默认 hide
 * @returns {Promise<void>} 所有列节点退出动画完成的任务
 */
export function playColumnExit(root, columnKey, mode = 'hide') {
  if (!root || !columnKey || shouldSkipMotion(root)) return Promise.resolve();

  const nodes = queryAllCached(root, columnSelector(columnKey));

  if (!nodes.length) return Promise.resolve();

  nodes.forEach((el) => {
    el.classList.add(
      mode === 'delete'
        ? 'clarity-xtable--col-exiting-delete'
        : 'clarity-xtable--col-exiting',
    );
  });

  const cols = nodes.filter((el) => el.tagName === 'COL');

  const cells = nodes.filter((el) => el.tagName !== 'COL');

  const sample = cells[0];

  const fromWidth = sample ? `${sample.getBoundingClientRect().width}px` : null;

  const columnAnimations = cols.map((col) => {
    if (fromWidth) {
      col.style.width = fromWidth;
      col.style.minWidth = fromWidth;
    }

    return settleAnimation(
      col.animate(
        [
          {
            width: fromWidth || col.style.width || 'auto',
            minWidth: fromWidth || col.style.minWidth || 'auto',
          },
          { width: '0px', minWidth: '0px' },
        ],
        { duration: EXIT_MS, easing: 'ease-in', fill: 'forwards' },
      ),
    );
  });

  const tint =
    mode === 'delete' ? 'rgba(255, 77, 79, 0.12)' : 'rgba(0, 0, 0, 0.04)';

  const cellAnims = cells.map((cell) => {
    const width = `${cell.getBoundingClientRect().width}px`;

    const pad = getStyle(cell, ['paddingLeft', 'paddingRight']);

    return settleAnimation(
      cell.animate(
        [
          {
            opacity: 1,
            width,
            minWidth: width,
            paddingLeft: pad.paddingLeft,
            paddingRight: pad.paddingRight,
            backgroundColor: 'transparent',
          },
          {
            opacity: 1,
            backgroundColor: tint,
            offset: 0.2,
          },
          {
            opacity: 0,
            width: '0px',
            minWidth: '0px',
            paddingLeft: '0px',
            paddingRight: '0px',
            backgroundColor: 'transparent',
          },
        ],
        { duration: EXIT_MS, easing: 'ease-in', fill: 'forwards' },
      ),
    );
  });

  return Promise.all([...columnAnimations, ...cellAnims]).then(() => undefined);
}

/**
 * 播放列单元格进入动画，并清理进入状态类
 * @param {Element} root - 表格根节点
 * @param {string} columnKey - 列标识
 * @returns {Promise<void>} 动画及状态清理完成的任务
 */
export function playColumnEnter(root, columnKey) {
  if (!root || !columnKey || shouldSkipMotion(root)) return Promise.resolve();

  const cells = columnCells(root, columnKey);

  if (!cells.length) return Promise.resolve();

  cells.forEach((el) => el.classList.add('clarity-xtable--col-entering'));

  return animateAll(
    cells,
    [
      {
        opacity: 0,
        backgroundColor: FLASH_ACCENT,
        transform: 'translateY(-4px)',
      },
      {
        opacity: 1,
        backgroundColor: 'transparent',
        transform: 'translateY(0)',
      },
    ],
    ENTER_MS,
    { easing: 'ease-out' },
  ).then(() => {
    cells.forEach((el) => el.classList.remove('clarity-xtable--col-entering'));

    return undefined;
  });
}

/**
 * 闪烁强调一个或多个列的可视单元格
 * @param {Element} root - 表格根节点
 * @param {string|Array<string>} columnKeys - 需要强调的列标识
 * @returns {Promise} 闪烁完成或无目标节点时完成的任务
 */
export function playColumnPulse(root, columnKeys) {
  const keys = (Array.isArray(columnKeys) ? columnKeys : [columnKeys]).filter(
    Boolean,
  );

  if (!root || !keys.length) return Promise.resolve();

  const cells = keys.flatMap((key) => columnCells(root, key));

  return playElementsFlash(cells, FLASH_ACCENT);
}

/**
 * 为冻结状态发生变化的列播放强调动画
 * @param {Element} root - 表格根节点
 * @param {string|Array<string>} columnKeys - 冻结状态变化的列标识
 * @returns {Promise} 列强调动画完成的任务
 */
export function playFreezePulse(root, columnKeys) {
  return playColumnPulse(root, columnKeys);
}

/**
 * 等待两帧以便新增行完成渲染，再播放行进入动画
 * @param {Element} root - 表格根节点
 * @param {string|number} rowKey - 新增行标识
 * @returns {Promise<void>} 新增行动画完成的任务
 */
export async function playInsertedRow(root, rowKey) {
  await waitFrames(2);

  await playRowEnter(findRowEl(root, rowKey));
}

/**
 * 等待两帧以便新增列完成渲染，再播放列进入动画
 * @param {Element} root - 表格根节点
 * @param {string} columnKey - 新增列标识
 * @returns {Promise<void>} 新增列动画完成的任务
 */
export async function playInsertedColumn(root, columnKey) {
  await waitFrames(2);

  await playColumnEnter(root, columnKey);
}
