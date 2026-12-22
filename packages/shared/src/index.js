/**
 * 共享包入口，加载公共样式并转发组件、组合式函数与工具接口
 * @module
 */
import './index.scss';
import _A11yTag from './components/a11y-tag';
import _SelectionFrame from './components/selection-frame';
import _Empty from './components/empty';
import _Scrollbar from './components/scrollbar';
import _VirtualList from './components/virtual-list';
import _Popper from './components/popper';
import _Tooltip from './components/tooltip';
import _ContextMenu from './components/context-menu';
import _Typography, {
  TypographyTitle as _TypographyTitle,
  TypographyParagraph as _TypographyParagraph,
  TypographyLink as _TypographyLink,
  TypographyText as _TypographyText,
} from './components/typography';

/**
 * 语义化标签组件
 * @type {import('./types').A11yTagComponent}
 */
export const A11yTag = _A11yTag;
/**
 * 选区外框组件
 * @type {import('./types').SelectionFrameComponent}
 */
export const SelectionFrame = _SelectionFrame;
/**
 * 空数据提示组件
 * @type {import('./types').EmptyComponent}
 */
export const Empty = _Empty;
/**
 * 双轴滚动条组件
 * @type {import('./types').ScrollbarComponent}
 */
export const Scrollbar = _Scrollbar;
/**
 * 虚拟列表组件
 * @type {import('./types').VirtualListComponent}
 */
export const VirtualList = _VirtualList;
/**
 * 浮层组件
 * @type {import('./types').PopperComponent}
 */
export const Popper = _Popper;
/**
 * 提示组件
 * @type {import('./types').TooltipComponent}
 */
export const Tooltip = _Tooltip;
/**
 * 右键菜单组件
 * @type {import('./types').ContextMenuComponent}
 */
export const ContextMenu = _ContextMenu;
/**
 * 核心文本组件
 * @type {import('./types').TypographyComponent}
 */
export const Typography = _Typography;
/**
 * 标题文本组件
 * @type {import('./types').TypographyTitleComponent}
 */
export const TypographyTitle = _TypographyTitle;
/**
 * 段落文本组件
 * @type {import('./types').TypographyParagraphComponent}
 */
export const TypographyParagraph = _TypographyParagraph;
/**
 * 链接文本组件
 * @type {import('./types').TypographyLinkComponent}
 */
export const TypographyLink = _TypographyLink;
/**
 * 行内文本组件
 * @type {import('./types').TypographyTextComponent}
 */
export const TypographyText = _TypographyText;
export { UI_ADAPTER_KEY, provideUiAdapter, useUI } from './components/ui';
export { default as Loading } from './components/loading';
export { THEME_SCOPE_KEY } from './constants/theme';
export {
  SELECTION_RANGE_KEY,
  NORMALIZE_PIVOT_CELL_RULES_KEY,
  PIVOT_FORMAT_RESOLVER_KEY,
  PIVOT_EXPORT_ADAPTER_KEY,
  APPEND_SUPPLEMENTARY_KEY,
  PIVOT_CAPABILITY_KEY,
} from './constants/inject';

export {
  COLUMN_INDEX,
  COLUMN_KEY,
  TABLE_COMPONENT_KEY,
} from './constants/column';
export {
  CHECKBOX_KEY,
  DRAG_KEY,
  EXPAND_KEY,
  INDEX_KEY,
  RADIO_KEY,
  SPECIAL_TYPE_KEYS,
} from './constants/type';
export { ELLIPSIS_STR } from './constants/typography';

export { useVirtualScroll } from './hooks/use-virtual-scroll';
export { useInfiniteScroll } from './hooks/use-infinite-scroll';
export {
  useSharedResizeObserver,
  useResizeObserver,
} from './hooks/use-resize-observer';
export { useIntersectionObserver } from './hooks/use-intersection-observer';
export {
  usePopper,
  maxWidth,
  createMaxWidthModifier,
  normalizeOffset,
  resolvePopperOptions,
} from './hooks/use-popper';
export { onAppStateChange } from './hooks/on-app-state-change';
export { useLocale } from './hooks/use-locale';
export { useThemeScope } from './hooks/use-theme-scope';

export { createPopper } from './services/create-popper';
export { createTableActionRuntime } from './utils/table-action-plan';
export {
  getRowFeatureMeta,
  setRowFeatureMeta,
} from './services/row-feature-meta';

export { FenwickTree } from './utils/fenwick-tree';
export { isWindow, isLegacyFirefox } from './utils/browser';
export { rAF, cAF } from './utils/raf';
export {
  beginWorkerSettle,
  scheduleWorkerTimeout,
} from './utils/worker-session';
export { getStyle, setStyle, removeStyle, getCssVariable } from './utils/style';
export {
  easeInOutCubic,
  isScrollerContainer,
  getScrollerContainer,
  getScrollTop,
  animateScrollTo,
} from './utils/dom-scroll';
export {
  getStickyElementHeightBeforeTarget,
  getOffsetTopDistance,
  getPadding,
} from './utils/dom-geom';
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
} from './utils/dom-attr';
export { stopPropagation } from './utils/dom';
export {
  getCanvasContext,
  getMeasureDom,
  disposeMeasureDom,
  createTextMeasurer,
  measureTextByDom,
  measureTextByCanvas,
} from './utils/measure';
export {
  EXIT_MS,
  ENTER_MS,
  FLASH_MS,
  waitFrames,
  shouldSkipMotion,
  settleAnimation,
  animateAll,
  playElementExit,
  playElementEnter,
  playElementsFlash,
} from './utils/motion';
export {
  noteClipboard,
  readClipboard,
  writeClipboard,
} from './utils/clipboard';
export {
  flattenLeafColumns,
  resolveLabelText,
  getColumnKey,
  getHeaderText,
} from './utils/column-key';
export { getPropValue } from './utils/get';
export {
  isColumnAlwaysEditable,
  isInternalRowProp,
  transferRowMeta,
  transferRowEditMeta,
  isRowMarkedEditable,
  setRowMarkedEditable,
  isRowKeepEditable,
  setRowKeepEditable,
  getRowInternalId,
  ensureRowInternalId,
  getRowLevel,
  setRowLevel,
  getRowTreeIndex,
  setRowTreeIndex,
  isGroupRow,
  isGroupFooter,
  getGroupKey,
  getGroupField,
  getGroupValue,
  getGroupCount,
  getGroupChildren,
  setGroupChildren,
  getGroupAggregates,
  setGroupAggregates,
  createGroupRow,
  createGroupFooterRow,
} from './utils/editability';
export { formatNumber, numberFormat } from './utils/number-format';
export { default as withInstall } from './utils/with-install';
