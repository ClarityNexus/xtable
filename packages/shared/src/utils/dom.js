/**
 * 兼容入口：按职责拆到 dom-scroll / dom-geom / dom-attr 后仍从这里转发
 */
export {
  easeInOutCubic,
  isScrollerContainer,
  getScrollerContainer,
  getScrollTop,
  animateScrollTo,
} from './dom-scroll';
export {
  getStickyElementHeightBeforeTarget,
  getOffsetTopDistance,
  getPadding,
} from './dom-geom';
export {
  VIRTUAL_INDEX_ATTR,
  VIRTUAL_COL_KEY_ATTR,
  VIRTUAL_SPAN_ROW_ATTR,
  VIRTUAL_EXPAND_ATTR,
  VIRTUAL_ROW_KEY_ATTR,
  escapeCssAttr,
  resolveColumnKey,
  resolveRowDataIndex,
  resolveRowKey,
  isVirtualExpandRow,
  resolveSpanDataIndex,
} from './dom-attr';

/**
 * 阻止事件继续传播
 * @param {Event} e - 要阻止传播的事件
 */
export function stopPropagation(e) {
  e.stopPropagation();
}
