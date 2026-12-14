import {
  COLUMN_INDEX,
  getPropValue,
  isGroupRow,
  isGroupFooter,
} from '@claritynexus/shared';
import { IS_SPECIAL_TYPE } from '../constants/column';

/**
 * 分组头/脚行不参与单元格合并
 * @param {object} row - 当前行
 * @returns {boolean} 是否为分组壳行
 */
function isGroupLike(row) {
  return isGroupRow(row) || isGroupFooter(row);
}

/**
 * 自底向上计算每行合并可到达的结束行（遇展开详情/分组边界截断）
 * @param {Array<object>} rows - 当前页展示行
 * @param {(row: object) => boolean} [isExpanded] - 是否存在独立展开内容行
 * @returns {Uint32Array} 各行允许的合并结束下标（不含）
 */
function fillSpanBoundaries(rows, isExpanded) {
  const boundaries = new Uint32Array(rows.length);

  let boundary = rows.length;

  for (let r = rows.length - 1; r >= 0; r -= 1) {
    if (isExpanded?.(rows[r])) boundary = r + 1;

    boundaries[r] = boundary;
    if (isGroupLike(rows[r])) boundary = r;
  }

  return boundaries;
}

/**
 * 解析 spanMethod 或列级 rowSpan/colSpan 的原始跨度
 * @param {object} options - 解析上下文
 * @param {Function|null} options.spanMethod - 表格合并回调
 * @param {object} options.column - 当前列
 * @param {Array<object>} options.rows - 展示行
 * @param {number} options.rowIndex - 行下标
 * @param {number} options.columnIndex - 列下标
 * @returns {*} 原始合并结果
 */
function resolveCellSpanResult({
  spanMethod,
  column,
  rows,
  rowIndex,
  columnIndex,
}) {
  if (spanMethod) {
    return spanMethod({
      row: rows[rowIndex],
      column,
      rowIndex,
      columnIndex: column[COLUMN_INDEX] ?? columnIndex,
    });
  }

  return {
    rowspan: getPropValue(column.rowSpan, rows[rowIndex], rowIndex),
    colspan: getPropValue(column.colSpan, rows[rowIndex], rowIndex),
  };
}

/**
 * 从合并结果中取出行列原始跨度
 * @param {*} result - spanMethod 或列配置结果
 * @returns {{ rawRow: *, rawCol: * }} 原始 rowspan/colspan
 */
function readRawSpanExtents(result) {
  return {
    rawRow: Array.isArray(result) ? result[0] : result?.rowspan,
    rawCol: Array.isArray(result) ? result[1] : result?.colspan,
  };
}

/**
 * 将原始跨度规范为正整数，非法值回落为 1
 * @param {*} raw - 原始跨度
 * @returns {number} 规范化跨度
 */
function normalizeSpanSize(raw) {
  return Number.isFinite(raw) ? Math.max(1, Math.floor(raw)) : 1;
}

/**
 * 将合并结束列截断到功能列或已被覆盖的列之前
 * @param {object} options - 截断上下文
 * @param {Array<object>} options.columns - 叶子列
 * @param {Float64Array} options.coveredUntil - 各列已被覆盖的结束行
 * @param {number} options.startCol - 合并起始列
 * @param {number} options.endColumn - 期望结束列（不含）
 * @param {number} options.rowIndex - 当前行下标
 * @returns {number} 截断后的结束列
 */
function clampSpanEndColumn({
  columns,
  coveredUntil,
  startCol,
  endColumn,
  rowIndex,
}) {
  let next = endColumn;

  for (let i = startCol + 1; i < next; i += 1) {
    if (columns[i][IS_SPECIAL_TYPE] || coveredUntil[i] > rowIndex) {
      next = i;
      break;
    }
  }

  return next;
}

/**
 * 处理单格：隐藏、登记合并或前进到下一列
 * @param {object} ctx - 扫描上下文
 * @param {number} rowIndex - 行下标
 * @param {number} columnIndex - 列下标
 * @returns {number} 下一列下标
 */
function advanceSpanCell(ctx, rowIndex, columnIndex) {
  const { rows, columns, spanMethod, boundaries, spans, hidden, coveredUntil } =
    ctx;

  const column = columns[columnIndex];

  const inactive =
    column[IS_SPECIAL_TYPE] ||
    coveredUntil[columnIndex] > rowIndex ||
    (!spanMethod && column.rowSpan == null && column.colSpan == null);

  if (inactive) return columnIndex + 1;

  const { rawRow, rawCol } = readRawSpanExtents(
    resolveCellSpanResult({
      spanMethod,
      column,
      rows,
      rowIndex,
      columnIndex,
    }),
  );

  if (rawRow === 0 || rawCol === 0) {
    hidden.add(rowIndex * columns.length + columnIndex);

    return columnIndex + 1;
  }

  const endRow = Math.min(
    boundaries[rowIndex],
    rowIndex + normalizeSpanSize(rawRow),
  );

  const endColumn = clampSpanEndColumn({
    columns,
    coveredUntil,
    startCol: columnIndex,
    endColumn: Math.min(
      columns.length,
      columnIndex + normalizeSpanSize(rawCol),
    ),
    rowIndex,
  });

  if (endRow <= rowIndex + 1 && endColumn <= columnIndex + 1)
    return columnIndex + 1;

  spans.push({ row: rowIndex, column: columnIndex, endRow, endColumn });

  for (let i = columnIndex; i < endColumn; i += 1) coveredUntil[i] = endRow;

  return endColumn;
}

/**
 * 扫描行列并收集合并区间与独立隐藏格
 * @param {Array<object>} rows - 展示行
 * @param {Array<object>} columns - 叶子列
 * @param {Function|null} spanMethod - 表格合并回调
 * @param {Uint32Array} boundaries - 各行合并边界
 * @returns {{ spans: Array<object>, hidden: Set<number> }} 合并区间与隐藏位置
 */
function collectSpanIntervals(rows, columns, spanMethod, boundaries) {
  const spans = [];

  const hidden = new Set();

  const coveredUntil = new Float64Array(columns.length);

  const ctx = {
    rows,
    columns,
    spanMethod,
    boundaries,
    spans,
    hidden,
    coveredUntil,
  };

  for (let rowIndex = 0; rowIndex < rows.length; rowIndex += 1) {
    if (!isGroupLike(rows[rowIndex])) {
      let columnIndex = 0;

      while (columnIndex < columns.length)
        columnIndex = advanceSpanCell(ctx, rowIndex, columnIndex);
    }
  }

  return { spans, hidden };
}

/**
 * 构建带最大结束位置的平衡行区间树
 * @param {Array<object>} spans - 按行序排列的合并区间
 * @param {number} start - 区间起点
 * @param {number} end - 区间终点
 * @returns {object|null} 树节点
 */
function buildSpanTree(spans, start, end) {
  if (start >= end) return null;

  const mid = (start + end) >>> 1;

  const left = buildSpanTree(spans, start, mid);

  const right = buildSpanTree(spans, mid + 1, end);

  return {
    span: spans[mid],
    left,
    right,
    maxEnd: Math.max(spans[mid].endRow, left?.maxEnd ?? 0, right?.maxEnd ?? 0),
  };
}

/**
 * 为当前数据视图建立稀疏合并索引，覆盖位置不重复求值或存储
 * @param {Array<object>} rows - 当前页展示行
 * @param {Array<object>} columns - 完整展示叶子列
 * @param {Function|null} spanMethod - 表格合并回调
 * @param {(row: object) => boolean} [isExpanded] - 是否存在独立展开内容行
 * @returns {{ query: (start: number, end: number) => Array<object>, hidden: Set<number> }} 合并行区间查询与独立隐藏位置
 */
export function createSpanIndex(rows, columns, spanMethod, isExpanded) {
  const boundaries = fillSpanBoundaries(rows, isExpanded);

  const { spans, hidden } = collectSpanIntervals(
    rows,
    columns,
    spanMethod,
    boundaries,
  );

  const root = buildSpanTree(spans, 0, spans.length);

  return {
    hidden,
    query(start, end) {
      const result = [];

      /**
       * 收集与视窗相交的合并区间
       * @param {object|null} node - 行区间树节点
       */
      function visit(node) {
        if (!node || node.maxEnd <= start) return;

        visit(node.left);

        if (node.span.row >= end) return;

        if (node.span.row < end && node.span.endRow > start)
          result.push(node.span);

        if (node.span.row < end) visit(node.right);
      }

      visit(root);

      return result;
    },
  };
}

/**
 * 开发环境整页合并索引告警阈值：当前页 `行数 × 叶列数`。
 * 超过后 warn 一次；滚动查索引不再触发，翻页 / `rowEpoch` / 列变更仍会整页重建。
 */
export const SPAN_INDEX_WARN_CELLS = 50_000;

/** 是否已输出过大页合并索引提示（进程内一次） */
let spanIndexCostWarned = false;

/**
 * 开发环境提示大页 `spanMethod` / 列级合并的整页重建成本（只提示一次）
 * @param {number} rowCount - 当前页行数
 * @param {number} colCount - 叶列数
 * @returns {boolean} 本次是否输出了提示
 */
export function warnSpanIndexCost(rowCount, colCount) {
  const cells = rowCount * colCount;

  if (
    spanIndexCostWarned ||
    !import.meta.env?.DEV ||
    cells < SPAN_INDEX_WARN_CELLS
  )
    return false;

  spanIndexCostWarned = true;

  console.warn(
    `[clarity-xtable] 单元格合并索引对当前页整表重建，约 ${rowCount}×${colCount}=${cells} 格（阈值 ${SPAN_INDEX_WARN_CELLS}）。` +
      '滚动只查询已建索引；翻页、就地编辑（rowEpoch）或列变更会再次 O(行×列) 重建。' +
      '请配合分页/减小页宽；视窗增量索引为可选能力，默认未开启。',
  );

  return true;
}

/**
 * 测试用：重置大页合并索引告警闩锁
 */
export function resetSpanIndexCostWarn() {
  spanIndexCostWarned = false;
}
