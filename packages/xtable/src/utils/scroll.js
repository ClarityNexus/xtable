import {
  getScrollerContainer,
  getScrollTop,
  animateScrollTo,
  getOffsetTopDistance,
  getStickyElementHeightBeforeTarget,
  getColumnKey,
  escapeCssAttr,
  isVirtualExpandRow,
  VIRTUAL_EXPAND_ATTR,
  VIRTUAL_INDEX_ATTR,
  VIRTUAL_SPAN_ROW_ATTR,
} from '@claritynexus/shared';
import { getRowId } from './row';
import {
  cellCoversSpanPosition,
  resolveColumnKey,
  resolveRowDataIndex,
} from './cell';
import { queryAllCached } from './dom-query-cache';

/**
 * 读取表体数据行（排除粘性分组行），复用同帧 query 缓存
 * @param {Element} tableElement - 表格根或表体容器
 * @returns {Array<Element>} 当前可见数据行
 */
function listBodyDataRows(tableElement) {
  return queryAllCached(tableElement, 'tr.clarity-xtable--row').filter(
    (row) =>
      !row.closest('.clarity-xtable--group-sticky') && !isVirtualExpandRow(row),
  );
}

/**
 * 解析滚动目标行为当前页/视口数据中的零基索引
 * 数字视为视图索引；行对象或字符串 id 按 rowKey 查找
 * @param {number|object|string|null|undefined} target - 行索引、行对象或行 id
 * @param {Array<object>} rows - 当前滚动数据源（通常为 pagedData）
 * @param {string|((row: object) => string|number)} rowKey - 行标识
 * @returns {number} 零基索引，未找到为 -1
 */
export function resolveScrollRowIndex(target, rows, rowKey) {
  if (target == null || !Array.isArray(rows)) return -1;

  if (typeof target === 'number' && Number.isFinite(target)) return target;

  const id =
    target != null && typeof target === 'object'
      ? getRowId(target, rowKey)
      : target;

  if (id == null || id === '') return -1;

  const key = String(id);

  return rows.findIndex((row) => String(getRowId(row, rowKey)) === key);
}

/**
 * 解析滚动目标列为叶子列零基索引
 * 数字视为列索引；字段名或列对象按 prop / key 查找
 * @param {number|string|object|null|undefined} target - 列索引、字段或列配置
 * @param {Array<object>} columns - 叶子列列表
 * @returns {number} 零基索引，未找到为 -1
 */
export function resolveScrollColumnIndex(target, columns) {
  if (target == null || !Array.isArray(columns)) return -1;

  if (typeof target === 'number' && Number.isFinite(target)) return target;

  if (typeof target === 'object') {
    const key = getColumnKey(target);

    return columns.findIndex(
      (col, i) => col === target || getColumnKey(col, i) === key,
    );
  }

  const field = String(target);

  return columns.findIndex((col, i) => {
    if (col?.prop === field) return true;

    return getColumnKey(col, i) === field;
  });
}

/**
 * 设置表体滚动偏移，或将已渲染的目标索引行平滑滚入指定位置
 * @param {HTMLElement} el - 表体滚动容器
 * @param {{
 *   left?: number,
 *   top?: number,
 *   index?: number,
 *   position?: string
 * }} [options] - 横纵偏移、行索引与对齐位置，默认空对象
 * @param {number} [options.left] - 横向滚动偏移
 * @param {number} [options.top] - 纵向滚动偏移
 * @param {number} [options.index] - 已渲染行的 DOM 索引
 * @param {string} [options.position] - 行对齐位置，支持 center 和 bottom，默认顶部对齐
 */
export function scrollTableTo(el, { left, top, index, position } = {}) {
  if (!el) return;

  if (left !== undefined) el.scrollLeft = left;

  if (top !== undefined) el.scrollTop = top;

  if (index === undefined) return;

  // DOM 渲染序索引（可为 div/tr），与 getTargetRowAndCell 的 data-v-index 定位不同
  const rowEl = queryAllCached(el, '.clarity-xtable--row')[index];

  if (!rowEl) return;

  let block = 'start';

  if (position === 'center') block = 'center';
  else if (position === 'bottom') block = 'end';

  rowEl.scrollIntoView({ behavior: 'smooth', block });
}

/**
 * 恢复表体记忆位置，并将横向偏移同步到表头
 * @param {HTMLElement} scrollEl - 表体滚动元素
 * @param {HTMLElement} headerEl - 可选的表头滚动元素
 * @param {{
 *   top?: number,
 *   left?: number
 * }} [position] - 包含 top 和 left 的记忆位置，默认空对象
 */
export function applyRememberedScroll(scrollEl, headerEl, position = {}) {
  if (!scrollEl) return;

  const { top, left } = position;

  scrollTableTo(scrollEl, { top, left });

  if (headerEl && left !== undefined && headerEl.scrollLeft !== left) {
    headerEl.scrollLeft = left;
  }
}

/**
 * 扣除上方吸顶元素高度后将外层容器滚动到表格，并替换旧滚动动画
 * 更新动画取消能力
 * @param {HTMLElement} tableElement - 表格根元素
 * @param {{clearAnimate: Function|null}} animateCtx - 保存滚动动画取消函数的上下文，保留调用方其他状态字段
 */
export function ensureTableVisible(tableElement, animateCtx) {
  if (typeof document === 'undefined' || !tableElement) return;

  const containerElement = getScrollerContainer(tableElement);

  if (!containerElement) return;

  const distance = getOffsetTopDistance(tableElement, containerElement);

  const max = containerElement.scrollHeight - containerElement.clientHeight;

  const stickyHeight = getStickyElementHeightBeforeTarget(
    tableElement,
    containerElement,
  );

  const to = Math.min(distance - stickyHeight, max);

  if (animateCtx.clearAnimate) animateCtx.clearAnimate();

  const currentTop = getScrollTop(containerElement);

  animateCtx.clearAnimate = animateScrollTo(containerElement, currentTop, to);
}

/**
 * 按虚拟视窗偏移定位已渲染的目标行与单元格，并累计左固定列宽度
 * @param {{
 *   tableElement: HTMLElement,
 *   rowIndex: number,
 *   columnIndex: number,
 *   columnKey?: string,
 *   startY: number,
 *   isVirtualScrollX: boolean,
 *   startX: number
 * }} options - 表格元素、行列索引与虚拟滚动偏移
 * @param {HTMLElement} options.tableElement - 表格根元素
 * @param {number} options.rowIndex - 目标行的完整视图索引
 * @param {number} options.columnIndex - 目标列的完整视图索引
 * @param {string} [options.columnKey] - 目标列稳定键，优先于窗口索引
 * @param {number} options.startY - 纵向虚拟视窗起始索引
 * @param {boolean} options.isVirtualScrollX - 是否启用横向虚拟滚动
 * @param {number} options.startX - 横向虚拟视窗起始索引
 * @returns {{
 *   targetRow?: HTMLTableRowElement,
 *   targetCell?: HTMLTableCellElement,
 *   fixedLeftWidth?: number
 * }} 目标行、单元格和左固定宽度，未找到时为空对象
 */
export function getTargetRowAndCell({
  tableElement,
  rowIndex,
  columnIndex,
  columnKey,
  startY,
  isVirtualScrollX,
  startX,
}) {
  if (typeof document === 'undefined' || !tableElement?.querySelectorAll) {
    return {};
  }

  // 优先按 data-v-index 精确定位，避免全表扫描后再 find
  const indexed =
    rowIndex != null
      ? tableElement.querySelector(
          `tr.clarity-xtable--row[${VIRTUAL_INDEX_ATTR}="${escapeCssAttr(String(rowIndex))}"]:not([${VIRTUAL_EXPAND_ATTR}])`,
        )
      : null;

  const rows = listBodyDataRows(tableElement);

  const targetRow =
    (indexed && !indexed.closest('.clarity-xtable--group-sticky')
      ? indexed
      : null) ??
    rows.find((row) => resolveRowDataIndex(row) === rowIndex) ??
    rows[rowIndex - (startY ?? 0)];

  if (!targetRow) return {};

  // 横向虚拟列可能在同一帧替换单元格，定位时读取最新 DOM
  const cells = Array.from(
    targetRow.querySelectorAll('td.clarity-xtable--body-cell'),
  );

  // 启用横向虚拟滚动时，DOM 中只包含可见列（加上 spacer），因此原始 columnIndex 需要减去 startX 进行偏移修正
  const adjustedColumnIndex = isVirtualScrollX
    ? columnIndex - (startX ?? 0)
    : columnIndex;

  let targetCell =
    columnKey != null
      ? cells.find((cell) => resolveColumnKey(cell) === String(columnKey))
      : cells[adjustedColumnIndex];

  // 被合并覆盖的目标没有独立 DOM，使用完整列索引查找仍覆盖该位置的主单元格。
  if (!targetCell) {
    const targetRowIndex = rows.indexOf(targetRow);

    for (let index = targetRowIndex; index >= 0 && !targetCell; index -= 1) {
      targetCell = queryAllCached(
        rows[index],
        'td.clarity-xtable--body-cell',
      ).find((cell) => {
        if (cell.hasAttribute(VIRTUAL_SPAN_ROW_ATTR))
          return cellCoversSpanPosition(cell, rowIndex, columnIndex);

        const column = Number(cell.getAttribute('aria-colindex')) - 1;

        return (
          column >= 0 &&
          (cell.colSpan > 1 || cell.rowSpan > 1) &&
          column <= columnIndex &&
          column + cell.colSpan > columnIndex &&
          index + cell.rowSpan > targetRowIndex
        );
      });
    }
  }

  // 横向虚拟窗口可能不包含目标列，保留目标行供 scrollToRow 继续纵向定位
  if (!targetCell) return { targetRow };

  const fixedLeftCells = Array.from(
    targetRow.querySelectorAll('td.clarity-xtable--body-cell-fixed-left'),
  );

  const fixedLeftWidth = fixedLeftCells.reduce(
    (w, el) => w + el.offsetWidth,
    0,
  );

  return { targetRow, targetCell, fixedLeftWidth };
}

/**
 * 计算将目标行垂直居中时的 scrollTop
 * @param {number} offsetTop - 目标相对滚动内容顶部的偏移
 * @param {number} itemHeight - 目标行高度
 * @param {number} clientHeight - 视口高度
 * @param {number} [maxScrollTop] - 最大可滚偏移；省略时不截上界
 * @returns {number} 非负 scrollTop
 */
export function alignScrollTopCenter(
  offsetTop,
  itemHeight,
  clientHeight,
  maxScrollTop,
) {
  const top = offsetTop - (clientHeight - itemHeight) / 2;

  const clamped = Math.max(0, top);

  if (maxScrollTop == null) return clamped;

  return Math.min(Math.max(0, maxScrollTop), clamped);
}

/**
 * 将表体滚到目标单元格，扣除左固定列宽度并可同步纵向位置
 * @param {{
 *   tableElement: HTMLElement,
 *   rowIndex: number,
 *   columnIndex: number,
 *   columnKey?: string,
 *   startY: number,
 *   isVirtualScrollX: boolean,
 *   startX: number,
 *   includeScrollTop?: boolean,
 *   includeScrollLeft?: boolean,
 *   alignCenter?: boolean
 * }} options - 表格元素、目标索引、虚拟偏移与纵向滚动开关
 * @param {HTMLElement} options.tableElement - 表格根元素
 * @param {number} options.rowIndex - 目标行的完整视图索引
 * @param {number} options.columnIndex - 目标列的完整视图索引
 * @param {string} [options.columnKey] - 目标列稳定键，优先于窗口索引
 * @param {number} options.startY - 纵向虚拟视窗起始索引
 * @param {boolean} options.isVirtualScrollX - 是否启用横向虚拟滚动
 * @param {number} options.startX - 横向虚拟视窗起始索引
 * @param {boolean} [options.includeScrollTop] - 是否同步纵向滚动，默认 false
 * @param {boolean} [options.includeScrollLeft] - 是否同步横向滚动，默认 true
 * @param {boolean} [options.alignCenter] - 纵向居中目标行；需配合 includeScrollTop
 */
export function scrollBodyToCell({
  tableElement,
  rowIndex,
  columnIndex,
  columnKey,
  startY,
  isVirtualScrollX,
  startX,
  includeScrollTop = false,
  includeScrollLeft = true,
  alignCenter = false,
}) {
  const { targetRow, targetCell, fixedLeftWidth } = getTargetRowAndCell({
    tableElement,
    rowIndex,
    columnIndex,
    columnKey,
    startY,
    isVirtualScrollX,
    startX,
  });

  // 仅按行定位时没有目标单元格也可以滚动，其他场景仍需单元格才能继续
  if (!targetRow || (!targetCell && !includeScrollTop)) return;

  const scrollEl = tableElement.querySelector('.clarity-xtable--body-wrapper');

  if (!scrollEl) return;

  if (includeScrollTop) {
    // 没有目标单元格时使用行节点计算纵向偏移
    const verticalTarget =
      targetCell?.parentElement === targetRow ? targetCell : targetRow;

    scrollEl.scrollTop = alignCenter
      ? alignScrollTopCenter(
          verticalTarget.offsetTop,
          verticalTarget.offsetHeight,
          scrollEl.clientHeight,
          scrollEl.scrollHeight - scrollEl.clientHeight,
        )
      : verticalTarget.offsetTop;
  }

  if (includeScrollLeft && targetCell)
    scrollEl.scrollLeft = targetCell.offsetLeft - (fixedLeftWidth ?? 0);
}
