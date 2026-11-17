import { computed } from 'vue';
import { VIRTUAL_SPACER, FIXED_DIR } from '../constants/column';
import { useSpanIndex } from './use-span-index';

/**
 * 标记视窗内被覆盖的隐藏格
 * @param {object} options - 标记上下文
 * @param {Map<number, object|null>} options.cells - 视窗单元格映射
 * @param {{ hidden: Set<number> }} options.index - 稀疏合并索引
 * @param {number} options.allLength - 完整列数
 * @param {Array<object>} options.visible - 视窗列
 * @param {Map<object, number>} options.order - 列到完整下标
 * @param {number} options.start - 视窗起始行
 * @param {number} options.end - 视窗结束行（不含）
 */
function markHiddenWindowCells({
  cells,
  index,
  allLength,
  visible,
  order,
  start,
  end,
}) {
  for (let r = start; r < end; r += 1) {
    for (let c = 0; c < visible.length; c += 1) {
      const column = order.get(visible[c]);

      if (column != null && index.hidden.has(r * allLength + column))
        cells.set(r * visible.length + c, null);
    }
  }
}

/**
 * 沿视窗列扩展同一固定分区内的连续合并片段，返回末列下标
 * @param {Array<object>} visible - 视窗列
 * @param {Map<object, number>} order - 列到完整下标
 * @param {object} span - 合并区间
 * @param {number} startVisibleCol - 片段起始视窗列
 * @returns {number} 片段末列视窗下标
 */
function extendVisibleSpanEnd(visible, order, span, startVisibleCol) {
  let end = startVisibleCol;

  const direction = visible[startVisibleCol][FIXED_DIR];

  while (
    end + 1 < visible.length &&
    !visible[end + 1][VIRTUAL_SPACER] &&
    visible[end + 1][FIXED_DIR] === direction
  ) {
    const next = order.get(visible[end + 1]);

    if (next !== order.get(visible[end]) + 1 || next >= span.endColumn) break;

    end += 1;
  }

  return end;
}

/**
 * 将单个合并区间投影到视窗：覆盖格置空，主格写入片段元数据
 * @param {Map<number, object|null>} cells - 视窗单元格映射
 * @param {object} span - 合并区间
 * @param {object} ctx - 投影上下文
 * @param {Array<object>} ctx.rows - 完整页行
 * @param {Array<object>} ctx.all - 完整叶子列
 * @param {Array<object>} ctx.visible - 视窗列
 * @param {Map<object, number>} ctx.order - 列到完整下标
 * @param {number} ctx.start - 视窗起始行
 * @param {number} ctx.end - 视窗结束行（不含）
 */
function projectSpanOntoWindow(cells, span, ctx) {
  const { rows, all, visible, order, start, end } = ctx;

  const firstRow = Math.max(start, span.row);

  const lastRow = Math.min(end, span.endRow);

  for (let c = 0; c < visible.length; c += 1) {
    const column = order.get(visible[c]);

    if (column != null && column >= span.column && column < span.endColumn) {
      const firstColumn = c;

      const lastColumn = extendVisibleSpanEnd(visible, order, span, c);

      for (let r = firstRow; r < lastRow; r += 1) {
        for (let i = firstColumn; i <= lastColumn; i += 1)
          cells.set(r * visible.length + i, null);
      }

      cells.set(firstRow * visible.length + firstColumn, {
        ...span,
        ownerRow: rows[span.row],
        ownerColumn: all[span.column],
        firstColumn: order.get(visible[firstColumn]),
        lastColumn: order.get(visible[lastColumn]) + 1,
        rowspan: lastRow - firstRow,
        colspan: lastColumn - firstColumn + 1,
      });

      c = lastColumn;
    }
  }
}

/**
 * 缓存当前页合并规则，并将区间投影到行列视窗及固定区域
 * @param {object} options - 数据、完整列、视窗和修订依赖
 * @param {{ spanMethod?: Function }} options.props - 表格属性（含 spanMethod）
 * @param {import('vue').Ref<Array<object>>} options.rows - 当前页展示行
 * @param {import('vue').Ref<Array<object>>} options.columns - 完整叶子列
 * @param {import('vue').Ref<Array<object>>} options.visibleRows - 视窗内行
 * @param {import('vue').Ref<Array<object>>} options.visibleColumns - 视窗内列
 * @param {import('vue').Ref<number>} options.listStartY - 渲染切片起点（含冻结钉住前缀；冻结窗为 0）
 * @param {import('vue').Ref<number>} [options.rowEpoch] - 行字段修订代数（无外部 index 时必填）
 * @param {import('vue').ComputedRef<{
 *   hidden: Set<number>,
 *   query: (start: number, end: number) => Array<object>,
 *   epoch?: number
 * }|null>} [options.index] - 可选外部合并索引
 * @returns {import('vue').ComputedRef<Map<number, object|null>|null>} 按视窗行列位置保存的主片段与覆盖标记
 */
export function useSpanWindow({
  props,
  rows,
  columns,
  visibleRows,
  visibleColumns,
  listStartY,
  rowEpoch,
  index = useSpanIndex({ props, rows, columns, rowEpoch }),
}) {
  // --- 派生 ---
  const positions = computed(
    () => new Map(columns.value.map((col, i) => [col, i])),
  );

  return computed(() => {
    if (!index.value) return null;

    const all = columns.value;

    const visible = visibleColumns.value;

    const order = positions.value;

    const start = listStartY.value;

    const end = start + visibleRows.value.length;

    const cells = new Map();

    markHiddenWindowCells({
      cells,
      index: index.value,
      allLength: all.length,
      visible,
      order,
      start,
      end,
    });

    const projectCtx = { rows: rows.value, all, visible, order, start, end };

    for (const span of index.value.query(start, end))
      projectSpanOntoWindow(cells, span, projectCtx);

    return cells;
  });
}
