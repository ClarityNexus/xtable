import { computed, unref } from 'vue';
import {
  VIRTUAL_SPACER,
  VIRTUAL_SPACER_WIDTH,
  VISIBLE_COLS_WIDTH,
  VISIBLE_WIDTH,
  LEAF_COLUMNS,
  ALL_RIGHT_FIXED,
  SORT_INDEX,
} from '../constants/column';
import { isLeftFixed } from '../utils/column-fixed';
import { readColumnKey } from '../utils/column-tree';
import { getColumnRenderWidth } from '../utils/column-width';
import { getVisibleHeaderRows } from '../utils/header';

// --- 方法 ---
/**
 * 查找表头单元格所含叶子列在展示顺序中的最小位置
 * @param {object} cell - 表头单元格描述
 * @param {Map<string, number>} orderMap - 列标识到展示位置的映射
 * @returns {number} 最小展示位置，无匹配叶子列时为 Infinity
 */
function getCellMinOrder(cell, orderMap) {
  const leaves = cell[LEAF_COLUMNS];

  if (!leaves || leaves.length === 0) return Infinity;

  let min = Infinity;

  for (let i = 0; i < leaves.length; i += 1) {
    const key = readColumnKey(leaves[i]);

    const idx = orderMap.get(key);

    if (idx != null && idx < min) min = idx;
  }

  return min;
}

/**
 * 写入表头排序标记并返回排序后的行副本，右固定分组排在末尾
 * @param {Array<object>} row - 表头行单元格列表
 * @param {Map<string, number>} orderMap - 列标识到展示位置的映射
 * @returns {Array<object>} 按展示顺序排列的表头单元格
 */
function reorderHeaderRowWithOrder(row, orderMap) {
  const result = row.map((cell) => {
    const order = getCellMinOrder(cell, orderMap);

    let sortIndex;

    if (order === Infinity) {
      sortIndex = Infinity;
    } else if (cell[ALL_RIGHT_FIXED]) {
      sortIndex = 0x1fffffff + order;
    } else {
      sortIndex = order;
    }

    return { ...cell, [SORT_INDEX]: sortIndex };
  });

  return result.sort((a, b) => a[SORT_INDEX] - b[SORT_INDEX]);
}

/**
 * 派生当前渲染列、固定列计数、占位宽度及匹配列顺序的可见表头
 * @param {object} options - 虚拟滚动开关、完整与视窗列、表头结构和列宽能力
 * @param {import('vue').Ref<boolean>} options.isVirtualScrollX - 横向虚拟滚动开关
 * @param {import('vue').Ref<boolean>} [options.isHeaderVirtualScrollX] - 表头是否按视窗列虚拟化
 * @param {import('vue').Ref<Array<object>>} options.allLeafColumns - 完整展示顺序的叶子列
 * @param {import('vue').Ref<Array<Array<{
 *   col: object,
 *   rowspan: number,
 *   colspan: number,
 *   level: number
 * }>>>} options.headerRows - 完整表头行结构，保留内部 Symbol 元数据
 * @param {import('vue').Ref<Array<object>>} options.viewportLeafColumns - 当前视窗叶子列及占位列
 * @param {(key: string) => (number|undefined)} options.getLayoutWidth - 读取布局宽度
 * @param {import('vue').ComputedRef<Record<string, number>>} [options.layoutWidths] - 当前布局宽度映射，用于在视窗列宽度变化时驱动重算
 * @returns {{
 *   allLeafColumns: import('vue').Ref<Array<object>>,
 *   renderColumns: import('vue').ComputedRef<Array<object>>,
 *   headerRenderColumns: import('vue').ComputedRef<Array<object>>,
 *   spacerCol: import('vue').ComputedRef<object|null>,
 *   headerSpacerCol: import('vue').ComputedRef<object|null>,
 *   leftFixedCount: import('vue').ComputedRef<number>,
 *   visibleTableWidth: import('vue').ComputedRef<string|undefined>,
 *   headerRenderRows: import('vue').ComputedRef<Array<Array<{
 *     col: object,
 *     rowspan: number,
 *     colspan: number,
 *     level: number
 *   }>>>
 * }} 响应式渲染列与表头行，列配置开放，占位列和表头另携带内部 Symbol 元数据
 */
export function useColumnRender({
  isVirtualScrollX,
  isHeaderVirtualScrollX = isVirtualScrollX,
  allLeafColumns,
  headerRows,
  viewportLeafColumns,
  getLayoutWidth,
  layoutWidths,
}) {
  // --- 派生 ---
  const renderColumns = computed(() =>
    isVirtualScrollX.value ? viewportLeafColumns.value : allLeafColumns.value,
  );

  const headerRenderColumns = computed(() =>
    isHeaderVirtualScrollX.value ? renderColumns.value : allLeafColumns.value,
  );

  const columnStats = computed(() => {
    let leftFixed = 0;

    let spacer = null;

    for (let i = 0; i < renderColumns.value.length; i += 1) {
      const c = renderColumns.value[i];

      if (c[VIRTUAL_SPACER]) {
        spacer = c;
      } else if (isLeftFixed(c)) {
        leftFixed += 1;
      }
    }

    return { spacer, leftFixed };
  });

  const spacerCol = computed(() => columnStats.value.spacer);

  const headerSpacerCol = computed(() =>
    isHeaderVirtualScrollX.value ? spacerCol.value : null,
  );

  const leftFixedCount = computed(() => columnStats.value.leftFixed);

  const visibleTableWidth = computed(() => {
    const viewportColumns = viewportLeafColumns.value;

    const viewportVisibleWidth =
      viewportColumns != null ? viewportColumns[VISIBLE_COLS_WIDTH] : undefined;

    if (viewportVisibleWidth != null) {
      // 视窗列已按布局宽度累加过总宽，此处只注册列宽依赖以便宽度变化时重算
      unref(layoutWidths);

      return `${viewportVisibleWidth}px`;
    }

    const cols = renderColumns.value;

    let colsWidth = 0;

    for (let i = 0; i < cols.length; i += 1) {
      const col = cols[i];

      if (!col[VIRTUAL_SPACER]) {
        colsWidth += getColumnRenderWidth(
          col,
          readColumnKey(col),
          getLayoutWidth,
        );
      }
    }

    const spacerWidth = spacerCol.value?.[VIRTUAL_SPACER_WIDTH] ?? 0;

    return colsWidth ? `${colsWidth + spacerWidth}px` : undefined;
  });

  const headerOrderMap = computed(() => {
    const map = new Map();

    const cols = allLeafColumns.value;

    for (let i = 0; i < cols.length; i += 1) {
      const key = readColumnKey(cols[i], i);

      map.set(key, i);
    }

    return map;
  });

  // 结构/顺序与宽度解耦：列宽微调时复用已排序表头树，只重投影 VISIBLE_WIDTH
  const orderedHeaderRows = computed(() => {
    if (isHeaderVirtualScrollX.value) return null;

    const orderMap = headerOrderMap.value;

    return headerRows.value.map((row) =>
      reorderHeaderRowWithOrder(row, orderMap),
    );
  });

  const headerRenderRows = computed(() => {
    const orderMap = headerOrderMap.value;

    if (!isHeaderVirtualScrollX.value) {
      // 订阅布局宽度：宽度变更时重跑投影，orderedHeaderRows 保持引用
      unref(layoutWidths);

      const structure = orderedHeaderRows.value;

      return structure.map((row) =>
        row.map((cell) => {
          if (!cell.col.children?.length) return cell;

          const leaves = cell[LEAF_COLUMNS];

          let width = 0;

          for (let i = 0; i < leaves.length; i += 1) {
            const col = leaves[i];

            width += getColumnRenderWidth(
              col,
              readColumnKey(col),
              getLayoutWidth,
            );
          }

          return {
            ...cell,
            col: {
              ...cell.col,
              [LEAF_COLUMNS]: leaves,
              [VISIBLE_WIDTH]: width,
            },
          };
        }),
      );
    }

    const realRenderCols = headerRenderColumns.value.filter(
      (c) => !c[VIRTUAL_SPACER],
    );

    const resultRows = getVisibleHeaderRows(
      headerRows.value,
      realRenderCols,
      getLayoutWidth,
    );

    return resultRows.map((row) => reorderHeaderRowWithOrder(row, orderMap));
  });

  return {
    allLeafColumns,
    renderColumns,
    headerRenderColumns,
    spacerCol,
    headerSpacerCol,
    leftFixedCount,
    visibleTableWidth,
    headerRenderRows,
  };
}
