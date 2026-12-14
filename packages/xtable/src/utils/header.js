import { COLUMN_INDEX, COLUMN_KEY, getColumnKey } from '@claritynexus/shared';
import {
  FIXED_DIR,
  VISIBLE_WIDTH,
  LEAF_COLUMNS,
  ALL_RIGHT_FIXED,
  NATIVE_COLUMN_INDEX,
} from '../constants/column';
import { readColumnKey } from './column-tree';
import { getColumnRenderWidth } from './column-width';

// --- 表头解析 ---
/**
 * 遍历列树生成多级表头行和叶子列，并写入列索引与稳定标识
 * @param {Array<object>} columns - 列树配置
 * @returns {{
 *   rows: Array<Array<{
 *     col: object,
 *     rowspan: number,
 *     colspan: number,
 *     level: number
 *   }>>,
 *   cols: Array<object>,
 *   hasEllipsis: boolean
 * }} 表头行、叶子列及是否存在溢出提示配置，表头另保留内部 Symbol 元数据
 */
export function getRowsAndCols(columns) {
  const rows = [[]];

  const leafCols = [];

  let groupIndex = 0;

  let maxDepth = 1;

  let hasEllipsis = false;

  const reservedKeys = new Set();

  const usedKeys = new Set();

  /**
   * 预留业务列键，避免重复字段的内部键占用显式标识
   * @param {Array<object>} cols - 当前层列配置
   */
  function reserveKeys(cols) {
    cols.forEach((col, index) => {
      reservedKeys.add(String(getColumnKey(col, index)));

      if (col.children?.length) reserveKeys(col.children);
    });
  }

  /**
   * 为重复字段分配独立内部标识，保留无冲突列的原键
   * @param {object} col - 当前列配置
   * @param {number} index - 当前列索引
   */
  function assignKey(col, index) {
    let key = getColumnKey(col, index);

    if (usedKeys.has(String(key))) {
      const base = `${String(key)}--clarity-column`;

      let suffix = index;

      do {
        key = `${base}-${suffix}`;
        suffix += 1;
      } while (reservedKeys.has(key) || usedKeys.has(key));
    }

    usedKeys.add(String(key));

    col[COLUMN_KEY] = key;
  }

  reserveKeys(columns);

  /**
   * 深度优先收集当前层表头单元格及其覆盖叶子列
   * @param {Array<object>} cols - 当前层列配置
   * @param {number} level - 当前表头层级
   */
  function dfs(cols, level) {
    if (level > maxDepth) maxDepth = level;

    while (rows.length <= level) rows.push([]);

    for (let i = 0; i < cols.length; i += 1) {
      const col = cols[i];

      const { children } = col;

      const isLeaf = !children?.length;

      if (isLeaf) {
        col[COLUMN_INDEX] = leafCols.length;

        assignKey(col, leafCols.length);

        if (
          col.ellipsis === true ||
          (col.ellipsis && typeof col.ellipsis === 'object')
        ) {
          hasEllipsis = true;
        }

        rows[level].push({
          col,
          rowspan: NaN,
          colspan: 1,
          level,
          [LEAF_COLUMNS]: [col],
          [ALL_RIGHT_FIXED]: col[FIXED_DIR] === 'right',
        });

        leafCols.push(col);
      } else {
        assignKey(col, groupIndex);

        groupIndex += 1;

        const beforeCount = leafCols.length;

        dfs(children, level + 1);

        const leaves = leafCols.slice(beforeCount);

        const leafCount = leaves.length;

        rows[level].push({
          col,
          rowspan: 1,
          colspan: leafCount,
          level,
          [LEAF_COLUMNS]: leaves,
          [ALL_RIGHT_FIXED]:
            leaves.length > 0 && leaves.every((c) => c[FIXED_DIR] === 'right'),
        });
      }
    }
  }

  dfs(columns, 0);

  const maxLevel = maxDepth + 1;

  for (let l = 0; l < rows.length; l += 1) {
    const row = rows[l];

    for (let j = 0; j < row.length; j += 1) {
      const cell = row[j];

      if (cell.rowspan !== 1) cell.rowspan = maxLevel - l;
    }
  }

  return { rows, cols: leafCols, hasEllipsis };
}

// --- 可见表头裁剪 ---
/**
 * 按可见叶子列裁剪表头，重算跨度、宽度及原生表格位置
 * @param {Array<Array<{
 *   col: object,
 *   rowspan: number,
 *   colspan: number,
 *   level: number
 * }>>} rows - 完整表头行，列保留业务和插件字段，单元格另含内部 Symbol 元数据
 * @param {Array<object>} visibleLeafCols - 当前可见叶子列
 * @param {(key: string) => (number|undefined)} [getLayoutWidth] - 当前布局宽度覆盖读取函数
 * @returns {Array<Array<{
 *   col: object,
 *   rowspan: number,
 *   colspan: number,
 *   level: number
 * }>>} 可见表头行，列保留业务和插件字段，单元格另含内部 Symbol 元数据，可见列列表为空时返回原表头
 */
export function getVisibleHeaderRows(rows, visibleLeafCols, getLayoutWidth) {
  if (!visibleLeafCols || visibleLeafCols.length === 0) return rows;

  const visibleColumnInfoMap = new Map();

  visibleLeafCols.forEach((c, i) => {
    const p = readColumnKey(c, i);

    visibleColumnInfoMap.set(p, {
      index: c[COLUMN_INDEX] ?? i,
      width: getColumnRenderWidth(c, p, getLayoutWidth),
    });
  });

  const rowCount = rows.length;

  const result = Array.from({ length: rowCount }, () => []);

  const visibleLeavesCache = rows.map((row) =>
    row.map((cell) =>
      cell[LEAF_COLUMNS].filter((c) =>
        visibleColumnInfoMap.has(readColumnKey(c)),
      ),
    ),
  );

  const rowStartColumns = new Array(rowCount).fill(0);

  const columnUsedByRowspan = new Array(rowCount)
    .fill(null)
    .map(() => new Set());

  const cellStartPosCache = rows.map((row) => new Array(row.length).fill(-1));

  for (let level = 0; level < rowCount; level += 1) {
    let columnPos = rowStartColumns[level];

    const usedSet = columnUsedByRowspan[level];

    const startPosRow = cellStartPosCache[level];

    rows[level].forEach((cell, cellIdx) => {
      const visibleLeaves = visibleLeavesCache[level][cellIdx];

      if (visibleLeaves.length === 0) return;

      while (usedSet.has(columnPos)) columnPos += 1;

      startPosRow[cellIdx] = columnPos;

      const cellColumnStart = columnPos;

      const cellColumnEnd = columnPos + visibleLeaves.length;

      if (cell.rowspan > 1) {
        for (
          let r = level + 1;
          r < level + cell.rowspan && r < rowCount;
          r += 1
        ) {
          for (let c = cellColumnStart; c < cellColumnEnd; c += 1) {
            columnUsedByRowspan[r].add(c);
          }
        }
      }

      columnPos = cellColumnEnd;
    });
  }

  for (let level = 0; level < rowCount; level += 1) {
    const startPosRow = cellStartPosCache[level];

    rows[level].forEach((cell, cellIdx) => {
      const columnPos = startPosRow[cellIdx];

      if (columnPos === -1) return;

      const visibleLeaves = visibleLeavesCache[level][cellIdx];

      const firstVisible = visibleColumnInfoMap.get(
        readColumnKey(visibleLeaves[0]),
      );

      let leafWidthSum = 0;

      for (let i = 0; i < visibleLeaves.length; i += 1) {
        leafWidthSum +=
          visibleColumnInfoMap.get(readColumnKey(visibleLeaves[i]))?.width ?? 0;
      }

      result[level].push({
        ...cell,
        [LEAF_COLUMNS]: visibleLeaves,
        colspan: visibleLeaves.length,
        col: {
          ...cell.col,
          [LEAF_COLUMNS]: visibleLeaves,
          [COLUMN_INDEX]: firstVisible?.index ?? 0,
          [VISIBLE_WIDTH]: leafWidthSum,
          [NATIVE_COLUMN_INDEX]: columnPos,
        },
      });
    });
  }

  return result;
}

// --- 表头作用域构造 ---
/**
 * 将表头渲染描述行转为列配置数组作用域
 * @param {Array<{ col: object, rowspan?: number, colspan?: number, level?: number }>} cells - 表头单元格描述列表
 * @returns {Array<object>} 当前表头行对应的列配置列表
 */
export function toHeaderRowColumns(cells) {
  if (!Array.isArray(cells)) return [];

  const columns = [];

  for (let i = 0; i < cells.length; i += 1) {
    const cell = cells[i];

    if (cell?.col) columns.push(cell.col);
  }

  return columns;
}

/**
 * 构造表头行回调作用域（运行时仅保证 rowIndex）
 * @param {number} rowIndex - 表头行零基索引
 * @returns {{ rowIndex: number }} 表头行作用域
 */
export function toHeaderRowScope(rowIndex) {
  return { rowIndex };
}

/**
 * 构造表头单元格回调作用域
 * @param {object} options - 表头单元格上下文
 * @param {Array<{ col: object }>} options.cells - 当前表头行描述列表
 * @param {object} options.column - 当前列配置
 * @param {number} options.rowIndex - 表头行零基索引
 * @param {number} options.columnIndex - 当前表头行内列零基索引
 * @returns {{
 *   row: Array<object>,
 *   column: object,
 *   rowIndex: number,
 *   columnIndex: number
 * }} 表头单元格作用域
 */
export function toHeaderCellScope({ cells, column, rowIndex, columnIndex }) {
  return {
    row: toHeaderRowColumns(cells),
    column,
    rowIndex,
    columnIndex,
  };
}
