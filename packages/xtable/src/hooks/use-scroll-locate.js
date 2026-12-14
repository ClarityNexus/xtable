import { computed, onBeforeUnmount, nextTick } from 'vue';
import { getColumnKey } from '@claritynexus/shared';
import { FIXED_DIR } from '../constants/column';
import { filterVisibleColumns } from '../utils/column-visible';
import {
  ensureTableVisible,
  scrollBodyToCell,
  resolveScrollRowIndex,
  resolveScrollColumnIndex,
} from '../utils/scroll';

/**
 * 第二参是否为滚动选项（而非列目标）
 * @param {*} value - 候选参数
 * @returns {boolean} 是否为 `{ isAlignCenter }` 形态
 */
function isScrollAlignOptions(value) {
  return (
    value != null &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    Object.prototype.hasOwnProperty.call(value, 'isAlignCenter') &&
    value.prop == null &&
    value.key == null
  );
}

/**
 * 按行/列目标定位表体视口（与校验解耦）
 * @param {object} options - 视口与数据依赖
 * @param {{
 *   rowKey?: string|((row: object) => string|number)
 * }} options.props - 表格属性（需 rowKey）
 * @param {import('vue').Ref<HTMLElement|{
 *   $el?: HTMLElement
 * }|null>} options.wrapperRef - 表格包装引用
 * @param {import('vue').Ref<Array<object>>} options.tableColumns - 列树
 * @param {import('vue').Ref<Array<object>>} options.filteredData - 筛选后数据
 * @param {import('vue').Ref<Array<object>>} [options.pagedData] - 当前页数据
 * @param {import('vue').Ref<Array<{
 *   key?: string,
 *   prop?: string
 * }>>} [options.leafColumns] - 叶子列
 * @param {Record<string, number>} [options.pagination] - 分页状态
 * @param {(page: number) => void} [options.setPageNo] - 切换页码
 * @param {import('vue').Ref<boolean>} options.isVirtualized - 纵向虚滚
 * @param {import('vue').Ref<boolean>} [options.isVirtualScrollX] - 横向虚滚
 * @param {import('vue').Ref<number>} [options.startX] - 横向窗口起点
 * @param {import('vue').Ref<number>} options.startY - 纵向窗口起点
 * @param {(rowIndex: number, options?: { alignCenter?: boolean }) => void} options.scrollY - 纵向虚滚定位
 * @param {(columnIndex: number) => number} options.getColumnLeft - 完整叶子列的横向偏移
 * @param {Function} options.onVirtualScroll - 同步虚拟视口
 * @returns {{
 *   scrollToRow: (rowOrIndex: number|object|string, fieldOrColumn?: number|string|object|{ isAlignCenter?: boolean }, options?: { isAlignCenter?: boolean }) => void,
 *   scrollToCell: (rowOrIndex: number|object|string, columnOrIndex: number|string|object) => void
 * }} 行/单元格定位 API
 */
export function useScrollLocate({
  props,
  wrapperRef,
  tableColumns,
  filteredData,
  pagedData,
  leafColumns,
  pagination,
  setPageNo,
  isVirtualized,
  isVirtualScrollX,
  startX,
  startY,
  scrollY,
  getColumnLeft,
  onVirtualScroll,
}) {
  const animateCtx = { clearAnimate: null };

  let disposed = false;

  // --- 派生 ---
  const displayColumns = computed(() =>
    filterVisibleColumns(tableColumns.value),
  );

  // --- 方法 ---
  /**
   * 是否具备本地分页切页能力
   * @returns {boolean} 可按筛选全量视图切页时为 true
   */
  function canLocateAcrossPages() {
    return Boolean(
      setPageNo &&
        pagination &&
        props.pager &&
        !props.remote &&
        !props.infiniteScroll,
    );
  }

  /**
   * 按视图下标切到对应页，返回页内零基索引
   * @param {number} viewIndex - 筛选全量视图下标
   * @returns {number} 页内下标；pageSize 无效时原样返回
   */
  function switchPageForViewIndex(viewIndex) {
    const pageSizeField = props.fields?.pageSize ?? 'pageSize';

    const pageNoField = props.fields?.pageNo ?? 'pageNo';

    const pageSize = pagination[pageSizeField];

    if (!pageSize || pageSize <= 0) return viewIndex;

    const pageNo = Math.floor(viewIndex / pageSize) + 1;

    if (pagination[pageNoField] !== pageNo) setPageNo(pageNo);

    return viewIndex % pageSize;
  }

  /**
   * 分页时按筛选全量视图定位目标行并切页，返回当前页内零基索引
   * @param {number|object|string} target - 行索引、行对象或行 id
   * @returns {number} 当前页零基索引，未找到为 -1
   */
  function ensureTargetRowPage(target) {
    if (!canLocateAcrossPages()) {
      return resolveScrollRowIndex(
        target,
        pagedData?.value ?? filteredData.value,
        props.rowKey,
      );
    }

    const rows = filteredData.value;

    if (!Array.isArray(rows) || rows.length === 0) return -1;

    // 数字：视为筛选全量视图下标，切页后换算为页内下标
    if (typeof target === 'number' && Number.isFinite(target)) {
      if (target < 0 || target >= rows.length) return -1;

      return switchPageForViewIndex(target);
    }

    const viewIndex = resolveScrollRowIndex(target, rows, props.rowKey);

    if (viewIndex < 0) return -1;

    const pageSize = pagination[props.fields?.pageSize ?? 'pageSize'];

    if (!pageSize || pageSize <= 0) {
      return resolveScrollRowIndex(
        target,
        pagedData?.value ?? rows,
        props.rowKey,
      );
    }

    return switchPageForViewIndex(viewIndex);
  }

  /**
   * 解析行为当前页数据中的零基索引（必要时先切页）
   * @param {number|object|string} target - 行索引、行对象或行 id
   * @returns {number} 零基索引，未找到为 -1
   */
  function toRowIndex(target) {
    return ensureTargetRowPage(target);
  }

  /**
   * 解析列为叶子列零基索引
   * @param {number|string|object} target - 列索引、字段或列配置
   * @returns {number} 零基索引，未找到为 -1
   */
  function toColumnIndex(target) {
    return resolveScrollColumnIndex(
      target,
      leafColumns?.value ?? displayColumns.value,
    );
  }

  /**
   * 同步虚滚容器 scrollLeft / onVirtualScroll
   * @param {HTMLElement|null|undefined} tableElement - 表格根节点
   * @param {number} columnIdx - 目标列下标
   * @param {boolean} includeScrollLeft - 是否需要横向滚动
   */
  function syncVirtualScrollPosition(
    tableElement,
    columnIdx,
    includeScrollLeft,
  ) {
    const needsSync =
      isVirtualized.value || (includeScrollLeft && isVirtualScrollX?.value);

    if (!needsSync) return;

    const scrollEl = tableElement?.querySelector(
      '.clarity-xtable--body-wrapper',
    );

    if (!scrollEl) return;

    if (includeScrollLeft && isVirtualScrollX?.value)
      scrollEl.scrollLeft = getColumnLeft(columnIdx);

    onVirtualScroll(scrollEl, { skipInfiniteScroll: true });
  }

  /**
   * 组装 scrollBodyToCell 参数（虚滚 defer 时须在 nextTick 内调用以读到新视口）
   * @param {object} options - 定位参数
   * @param {HTMLElement} options.tableElement - 表格根节点
   * @param {number} options.rowIdx - 行下标
   * @param {boolean} options.hasColumn - 是否指定列
   * @param {number} [options.columnIdx] - 列下标
   * @param {string|undefined} options.columnKey - 列标识
   * @param {boolean} options.includeScrollLeft - 是否横向滚动
   * @param {boolean} options.alignCenter - 是否居中
   * @param {boolean} options.includeScrollTop - 是否纵向滚动 DOM
   * @returns {Parameters<typeof scrollBodyToCell>[0]} 滚动参数
   */
  function buildScrollBodyPayload({
    tableElement,
    rowIdx,
    hasColumn,
    columnIdx,
    columnKey,
    includeScrollLeft,
    alignCenter,
    includeScrollTop,
  }) {
    return {
      tableElement,
      rowIndex: rowIdx,
      columnIndex: hasColumn ? columnIdx : 0,
      columnKey,
      startY: startY.value,
      isVirtualScrollX: isVirtualScrollX?.value ?? false,
      startX: startX?.value ?? 0,
      includeScrollTop,
      includeScrollLeft,
      alignCenter,
    };
  }

  /**
   * 调用 scrollBodyToCell；虚滚场景等下一帧再读视口并校正
   * @param {object} options - 定位参数
   * @param {HTMLElement} options.tableElement - 表格根节点
   * @param {number} options.rowIdx - 行下标
   * @param {boolean} options.hasColumn - 是否指定列
   * @param {number} [options.columnIdx] - 列下标
   * @param {string|undefined} options.columnKey - 列标识
   * @param {boolean} options.includeScrollLeft - 是否横向滚动
   * @param {boolean} options.alignCenter - 是否居中
   * @param {boolean} options.defer - 是否 nextTick 后再滚
   * @param {boolean} options.includeScrollTop - 是否纵向滚动 DOM
   */
  function locateBodyCell(options) {
    if (!options.defer) {
      scrollBodyToCell(buildScrollBodyPayload(options));

      return;
    }

    nextTick(() => {
      if (!disposed) scrollBodyToCell(buildScrollBodyPayload(options));
    });
  }

  /**
   * 将视口滚到指定行列；先更新虚拟视口，再等待渲染校正单元格
   * @param {number} rowIdx - 目标行零基索引
   * @param {number} [columnIdx] - 目标列零基索引；省略时仅纵向滚到行
   * @param {{ isAlignCenter?: boolean }} [locateOptions] - 居中等选项
   */
  function scrollViewportTo(rowIdx, columnIdx, locateOptions = {}) {
    if (rowIdx < 0) return;

    const alignCenter = locateOptions.isAlignCenter === true;

    const tableElement = wrapperRef.value?.$el ?? wrapperRef.value;

    ensureTableVisible(tableElement, animateCtx);

    const hasColumn = columnIdx != null && columnIdx >= 0;

    const columnKey = hasColumn
      ? getColumnKey(leafColumns?.value[columnIdx], columnIdx)
      : undefined;

    const includeScrollLeft =
      hasColumn && !leafColumns?.value[columnIdx]?.[FIXED_DIR];

    if (isVirtualized.value) scrollY(rowIdx, { alignCenter });

    if (isVirtualized.value && !hasColumn) return;

    syncVirtualScrollPosition(tableElement, columnIdx, includeScrollLeft);

    const locateOpts = {
      tableElement,
      rowIdx,
      hasColumn,
      columnIdx,
      columnKey,
      includeScrollLeft,
      alignCenter,
    };

    // 虚滚：等视口 patch 后再校正单元格；纯 DOM：同步滚动
    if (isVirtualized.value || isVirtualScrollX?.value) {
      if (!tableElement) return;

      locateBodyCell({
        ...locateOpts,
        defer: true,
        includeScrollTop: !isVirtualized.value,
      });

      return;
    }

    if (!tableElement) return;

    locateBodyCell({
      ...locateOpts,
      defer: false,
      includeScrollTop: true,
    });
  }

  /**
   * 定位目标行；兼容 `(index)` 与 `(row|rowid, fieldOrColumn?, options?)`
   * @param {number|object|string} rowOrIndex - 零基行索引、行对象或行 id
   * @param {number|string|object|{ isAlignCenter?: boolean }} [fieldOrColumn] - 可选列索引 / 字段 / 列配置；或直接传 options
   * @param {{ isAlignCenter?: boolean }} [options] - `isAlignCenter` 时垂直居中目标行
   */
  function scrollToRow(rowOrIndex, fieldOrColumn, options) {
    let field = fieldOrColumn;

    let locateOptions = options;

    if (locateOptions == null && isScrollAlignOptions(field)) {
      locateOptions = field;
      field = undefined;
    }

    const rowIdx = toRowIndex(rowOrIndex);

    if (rowIdx < 0) return;

    if (field == null) {
      scrollViewportTo(rowIdx, undefined, locateOptions ?? {});

      return;
    }

    const columnIdx = toColumnIndex(field);

    scrollViewportTo(
      rowIdx,
      columnIdx < 0 ? undefined : columnIdx,
      locateOptions ?? {},
    );
  }

  /**
   * 定位目标单元格；兼容索引对与 `(row|rowid, field|column)`
   * @param {number|object|string} rowOrIndex - 零基行索引、行对象或行 id
   * @param {number|string|object} columnOrIndex - 零基列索引、字段或列配置
   */
  function scrollToCell(rowOrIndex, columnOrIndex) {
    const rowIdx = toRowIndex(rowOrIndex);

    const columnIdx = toColumnIndex(columnOrIndex);

    if (rowIdx < 0 || columnIdx < 0) return;

    scrollViewportTo(rowIdx, columnIdx);
  }

  // --- 生命周期 ---
  onBeforeUnmount(() => {
    disposed = true;
    if (animateCtx.clearAnimate) animateCtx.clearAnimate();

    animateCtx.clearAnimate = null;
  });

  return { scrollToRow, scrollToCell };
}
