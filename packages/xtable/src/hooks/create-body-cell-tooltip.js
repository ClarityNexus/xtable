import { getScrollerContainer, createPopper } from '@claritynexus/shared';
import {
  closestTableCell,
  closestBodyRow,
  resolveColumnKey,
  resolveRowKey,
  resolveTooltipFormatterContent,
} from '../utils/cell';

/**
 * 创建表体溢出提示控制器（短延迟合并划过，单例浮层）
 * @param {object} options - 提示依赖
 * @param {Record<string, *>} options.props - 表格属性
 * @param {{ appContext?: object }} options.popperApp - Popper 应用上下文
 * @param {() => Map<string, object>} options.getColumnKeyMap - 当前列键映射
 * @param {() => Map<string, object>} options.getRowKeyMap - 当前行键映射
 * @returns {{
 *   showCellTooltip: (event: MouseEvent) => void,
 *   hideCellTooltip: () => void
 * }} 显示与销毁接口
 */
export function createBodyCellTooltip({
  props,
  popperApp,
  getColumnKeyMap,
  getRowKeyMap,
}) {
  let removeCellTooltip = null;

  let lastTooltipEl = null;

  let tooltipDelayTimer = 0;

  let pendingTooltipEvent = null;

  /**
   * 销毁当前单元格溢出提示并清空触发节点缓存
   */
  function hideCellTooltip() {
    if (tooltipDelayTimer) {
      clearTimeout(tooltipDelayTimer);
      tooltipDelayTimer = 0;
    }

    pendingTooltipEvent = null;

    removeCellTooltip?.();

    removeCellTooltip = null;
    lastTooltipEl = null;
  }

  /**
   * 为文本实际溢出的单元格创建提示；短延迟合并快速划过，保持单例浮层
   * @param {MouseEvent} e - 鼠标悬停事件
   */
  function showCellTooltip(e) {
    const textEl = e.target?.closest?.('.clarity-xtable--cell-text') ?? null;

    if (textEl === lastTooltipEl) return;

    pendingTooltipEvent = e;

    if (tooltipDelayTimer) clearTimeout(tooltipDelayTimer);

    tooltipDelayTimer = setTimeout(() => {
      tooltipDelayTimer = 0;

      const latest = pendingTooltipEvent;

      pendingTooltipEvent = null;

      const el =
        latest?.target?.closest?.('.clarity-xtable--cell-text') ?? null;

      if (el === lastTooltipEl) return;

      hideCellTooltip();

      lastTooltipEl = el;

      if (!el || el.scrollWidth - el.clientWidth <= 1) return;

      const tdEl = closestTableCell(el);

      const column = tdEl
        ? getColumnKeyMap().get(resolveColumnKey(tdEl))
        : null;

      const trEl = closestBodyRow(tdEl);

      // 提示挂在可视行上，不用 owner（合并覆盖格无独立 DOM）
      const row = trEl ? getRowKeyMap().get(resolveRowKey(trEl)) : null;

      const raw = column?.prop && row ? row[column.prop] : undefined;

      const formatted = resolveTooltipFormatterContent({
        columnFormatter: column?.tooltipFormatter,
        tableFormatter: props.tooltipFormatter,
        row,
        column,
        cellValue: raw,
      });

      const content =
        formatted != null && formatted !== ''
          ? String(formatted)
          : el.textContent;

      const ellipsis =
        typeof column?.ellipsis === 'object' ? column.ellipsis : null;

      removeCellTooltip = createPopper({
        props: {
          placement: ellipsis?.placement || 'top',
          effect: ellipsis?.effect || props.tooltipEffect || 'dark',
          offset: 5,
          popperClass: ellipsis?.popperClass,
          popperOptions: props.tooltipOptions,
        },
        trigger: el,
        slots: {
          /**
           * 读取当前单元格的溢出提示文本
           * @returns {string} 格式化提示或原始文本
           */
          content: () => content,
        },
        scrollContainer: getScrollerContainer(el),
        app: popperApp,
      });
    }, 50);
  }

  return { showCellTooltip, hideCellTooltip };
}
