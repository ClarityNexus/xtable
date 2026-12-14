import { computed, toRef } from 'vue';
import { useVirtualScroll, isGroupRow } from '@claritynexus/shared';
import { COLUMN_BUFFER } from '../constants/column';
import { resolveDefaultRowHeight } from '../utils/row-height';

/**
 * 装配纵向/横向虚拟滚动与粘性分组行（须在列宽解析之后、列视窗之前）。
 * 直接 props 用 `toRef` / getter-ref 接入 shared `unref`；仅派生值保留 `computed`。
 * @param {object} options - 容器、页数据与虚滚开关
 * @param {Record<string, *>} options.props - 表格属性
 * @param {import('vue').Ref<HTMLElement|null>} options.wrapperRef - 表格包装
 * @param {import('vue').Ref<Array<object>>} options.pagedData - 当前页行
 * @param {import('vue').Ref<number>} options.rowEpoch - 行字段修订
 * @param {import('vue').Ref<number>} options.dataRevision - 结构修订
 * @param {import('vue').Ref<boolean>} options.isVirtualScrollY - 纵向虚滚开关
 * @param {import('vue').Ref<boolean>} options.isVirtualScrollX - 横向虚滚开关
 * @param {import('vue').ComputedRef<Array<number>>|null} options.virtualColumnWidths - 列宽数组
 * @param {import('vue').ComputedRef<(row: object) => string|number>} options.rowKeyFn - 行键
 * @param {() => void} options.onInfiniteScroll - 触底加载
 * @param {import('vue').Ref<number>} [options.frozenRowCount] - 表内顶部冻结行数
 * @returns {ReturnType<typeof useVirtualScroll> & {
 *   stickyGroupRow: import('vue').ComputedRef<object|null>
 * }} 虚滚状态与粘性分组行
 */
export function useTableVirtualScroll({
  props,
  wrapperRef,
  pagedData,
  rowEpoch,
  dataRevision,
  isVirtualScrollY,
  isVirtualScrollX,
  virtualColumnWidths,
  rowKeyFn,
  onInfiniteScroll,
  frozenRowCount,
}) {
  // --- 状态 / 派生（虚滚内核） ---
  const virtual = useVirtualScroll({
    wrapperRef,
    data: pagedData,
    rowEpoch,
    structureEpoch: dataRevision,
    isVirtualScrollY,
    isVirtualScrollX,
    virtualColumnWidths,
    itemHeight: computed(() => resolveDefaultRowHeight(props)),
    buffer: toRef(props, 'buffer'),
    columnBuffer: computed(() => props.columnBuffer ?? COLUMN_BUFFER),
    estimateRowHeight: toRef(props, 'estimateRowHeight'),
    delay: toRef(props, 'throttle'),
    updateInterval: toRef(props, 'updateInterval'),
    infiniteScroll: toRef(props, 'infiniteScroll'),
    infiniteDistance: toRef(props, 'infiniteDistance'),
    infiniteDisabled: toRef(props, 'infiniteDisabled'),
    /**
     * 为虚拟滚动读取当前行的稳定标识
     * @param {object} row - 待读取标识的行
     * @returns {string} 行标识
     */
    getRowKey: (row) => rowKeyFn.value(row),
    skipUniformRowKeys: computed(() => typeof props.rowKey !== 'function'),
    onLoadMore: onInfiniteScroll,
    scrollContainer: '.clarity-xtable--body-wrapper',
    actualContainer: '.clarity-xtable--body-inner',
    translateContainer: '.clarity-xtable--body-table',
    pinnedPrefixCount: frozenRowCount,
  });

  // --- 派生 ---
  const stickyGroupRow = computed(() => {
    if (!virtual.isVirtualized.value) return null;

    // 未启用分组时禁止每帧向上线性扫描
    if (!props.groupBy) return null;

    const rows = pagedData.value;

    if (!rows?.length) return null;

    const start = virtual.startY.value;

    for (let i = Math.min(start, rows.length) - 1; i >= 0; i -= 1) {
      if (isGroupRow(rows[i])) return rows[i];
    }

    return null;
  });

  return {
    ...virtual,
    list: virtual.list,
    stickyGroupRow,
  };
}
