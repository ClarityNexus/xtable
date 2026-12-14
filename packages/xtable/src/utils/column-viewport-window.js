import {
  COLUMN_INDEX,
  COLUMN_KEY,
  flattenLeafColumns,
  getColumnKey,
} from '@claritynexus/shared';
import {
  FIXED_DIR,
  VIRTUAL_SPACER,
  VIRTUAL_SPACER_WIDTH,
  VISIBLE_COLS_WIDTH,
} from '../constants/column';
import { readColumnKey } from './column-tree';
import { getColumnRenderWidth } from './column-width';

/**
 * 在存在前方隐藏列宽且尚未插入时追加虚拟占位列
 * @param {Array<object>} result - 当前视窗列输出列表
 * @param {number} spacerWidth - 待补偿的隐藏列宽度
 * @param {boolean} spacerInserted - 是否已插入占位列
 * @returns {boolean} 更新后的占位列插入状态
 */
function pushSpacerIfNeeded(result, spacerWidth, spacerInserted) {
  if (!spacerInserted && spacerWidth > 0) {
    result.push({
      [VIRTUAL_SPACER]: true,
      [VIRTUAL_SPACER_WIDTH]: spacerWidth,
      [COLUMN_INDEX]: -1,
    });

    return true;
  }

  return spacerInserted;
}

/**
 * 缓存普通列前缀宽度与固定列位置，列配置或响应式宽度变化时重算
 * @param {Array<object>} columns - 完整叶子列列表
 * @param {(key: string) => (number|undefined)} getLayoutWidth - 布局宽度读取函数
 * @returns {object} 普通列、固定列、前缀宽度及索引单调标记
 */
export function indexViewportColumns(columns, getLayoutWidth) {
  const normal = [];

  const fixed = [];

  const prefix = [0];

  let ordered = true;

  columns.forEach((column, position) => {
    const width = getColumnRenderWidth(
      column,
      getColumnKey(column),
      getLayoutWidth,
    );

    const entry = { column, position, width };

    if (column[FIXED_DIR] === 'left' || column[FIXED_DIR] === 'right') {
      fixed.push(entry);
    } else {
      const previous = normal[normal.length - 1];

      if (
        !Number.isFinite(column[COLUMN_INDEX]) ||
        (previous && previous.column[COLUMN_INDEX] > column[COLUMN_INDEX])
      )
        ordered = false;

      normal.push(entry);
      prefix.push(prefix[prefix.length - 1] + width);
    }
  });

  return { normal, fixed, prefix, ordered };
}

/**
 * 二分查找普通列中首个不小于目标逻辑索引的位置
 * @param {Array<object>} entries - 按逻辑索引递增的普通列
 * @param {number} index - 目标逻辑索引
 * @returns {number} 普通列数组中的半开边界
 */
export function lowerColumnBound(entries, index) {
  let left = 0;

  let right = entries.length;

  while (left < right) {
    const middle = Math.floor((left + right) / 2);

    if (entries[middle].column[COLUMN_INDEX] < index) left = middle + 1;
    else right = middle;
  }

  return left;
}

/**
 * 裁剪普通列并按原展示位置合入固定列
 * @param {object} index - 列宽与位置缓存
 * @param {number} startIdx - 视窗起始逻辑索引
 * @param {number} endIdx - 视窗结束逻辑索引
 * @returns {{entries: Array<object>, spacerWidth: number}} 待输出列及前方隐藏宽度
 */
export function sliceViewportColumns(index, startIdx, endIdx) {
  const { normal, fixed, prefix, ordered } = index;

  const from = ordered ? lowerColumnBound(normal, startIdx) : 0;

  const to = ordered ? lowerColumnBound(normal, endIdx) : normal.length;

  const entries = [];

  let cursor = from;

  let fixedCursor = 0;

  while (cursor < to || fixedCursor < fixed.length) {
    if (
      cursor < to &&
      (fixedCursor === fixed.length ||
        normal[cursor].position < fixed[fixedCursor].position)
    ) {
      entries.push(normal[cursor]);
      cursor += 1;
    } else {
      entries.push(fixed[fixedCursor]);
      fixedCursor += 1;
    }
  }

  return { entries, spacerWidth: ordered ? prefix[from] : 0 };
}

/**
 * 从缓存索引裁剪普通列，保留固定列与原展示顺序
 * @param {object} index - 列宽与位置缓存
 * @param {number} startIdx - 视窗起始逻辑索引
 * @param {number} endIdx - 视窗结束逻辑索引，不包含该列
 * @returns {Array<object>} 带可见总宽度标记的视窗列列表
 */
export function bucketColumns(index, startIdx, endIdx) {
  const { entries, spacerWidth: hiddenWidth } = sliceViewportColumns(
    index,
    startIdx,
    endIdx,
  );

  let spacerWidth = hiddenWidth;

  let visibleColsWidth = 0;

  let spacerInserted = false;

  const result = [];

  for (const { column: col, width } of entries) {
    if (col[FIXED_DIR] === 'left') {
      result.push(col);
      visibleColsWidth += width;
    } else if (col[FIXED_DIR] === 'right') {
      spacerInserted = pushSpacerIfNeeded(result, spacerWidth, spacerInserted);
      result.push(col);
      visibleColsWidth += width;
    } else if (col[COLUMN_INDEX] < startIdx) {
      spacerWidth += width;
    } else if (col[COLUMN_INDEX] < endIdx) {
      spacerInserted = pushSpacerIfNeeded(result, spacerWidth, spacerInserted);
      result.push(col);
      visibleColsWidth += width;
    }
  }

  pushSpacerIfNeeded(result, spacerWidth, spacerInserted);

  result[VISIBLE_COLS_WIDTH] = visibleColsWidth + spacerWidth;

  return result;
}

/**
 * 根据列键顺序和占位标记生成视窗结构签名，不包含宽度
 * @param {Array<object>} cols - 视窗列列表
 * @returns {string} 列结构签名
 */
export function columnShapeSig(cols) {
  let sig = '';

  for (let i = 0; i < cols.length; i += 1) {
    const col = cols[i];

    sig += col[VIRTUAL_SPACER] ? '|s' : `|${readColumnKey(col)}`;
  }

  return sig;
}

/**
 * 在结构相同的视窗列表间同步总宽度和占位宽度，保持目标数组引用
 * @param {Array<object>} target - 缓存视窗列表
 * @param {Array<object>} next - 新计算的视窗列表
 */
export function copyBucketWidths(target, next) {
  target[VISIBLE_COLS_WIDTH] = next[VISIBLE_COLS_WIDTH];

  for (let i = 0; i < next.length; i += 1) {
    const col = next[i];

    if (col[VIRTUAL_SPACER]) {
      target[i][VIRTUAL_SPACER_WIDTH] = col[VIRTUAL_SPACER_WIDTH];
    }
  }
}

/**
 * 将右固定列稳定移到末尾，顺序已满足时保持原数组引用
 * @param {Array<object>} cols - 叶子列列表
 * @returns {Array<object>} 非右固定列在前的列表
 */
export function sortLeafColumns(cols) {
  let firstRight = -1;

  for (let i = 0; i < cols.length; i += 1) {
    if (cols[i][FIXED_DIR] === 'right') {
      if (firstRight === -1) firstRight = i;
    } else if (firstRight !== -1) {
      const normal = [];

      const rightFixed = [];

      for (let j = 0; j < cols.length; j += 1) {
        if (cols[j][FIXED_DIR] === 'right') {
          rightFixed.push(cols[j]);
        } else {
          normal.push(cols[j]);
        }
      }

      return normal.concat(rightFixed);
    }
  }

  return cols;
}

/**
 * 按显式列键顺序排列叶子列，未指定的列按原顺序补到末尾
 * @param {Array<object>} leaves - 原始叶子列
 * @param {Array} order - 列键顺序
 * @returns {Array<object>|null} 完整排序列表，数量不匹配时为 null
 */
export function resolveOrderedLeaves(leaves, order) {
  const keyMap = new Map(leaves.map((col) => [readColumnKey(col), col]));

  const ordered = [];

  const used = new Set();

  order.forEach((prop) => {
    const col = keyMap.get(prop);

    if (col && !used.has(prop)) {
      ordered.push(col);
      used.add(prop);
    }
  });

  leaves.forEach((col) => {
    const key = readColumnKey(col);

    if (!used.has(key)) ordered.push(col);
  });

  return ordered.length === leaves.length ? ordered : null;
}

/**
 * 根据新叶子顺序递归排序同级节点，保留原分组归属和层级
 * @param {Array<object>} cols - 原始顶层列列表
 * @param {Array<object>} ordered - 排序后的叶子列
 * @returns {Array<object>} 重建后的顶层列列表
 */
export function rebuildGroupedColumns(cols, ordered) {
  const orderMap = new Map(
    ordered.map((col, index) => [readColumnKey(col), index]),
  );

  /**
   * 按后代叶子的最早位置排序当前层级。
   * @param {Array<object>} nodes - 当前层级列
   * @returns {Array<{column: object, order: number}>} 排序后的节点及其叶子位置
   */
  function walk(nodes) {
    return nodes
      .map((column) => {
        if (!column.children?.length) {
          return { column, order: orderMap.get(readColumnKey(column)) };
        }

        const children = walk(column.children);

        return {
          column: { ...column, children: children.map((item) => item.column) },
          order: children[0].order,
        };
      })
      .sort((a, b) => a.order - b.order);
  }

  return walk(cols).map((item) => item.column);
}

/**
 * 扁平化列树，并为叶子副本补充原始索引与规范化列键
 * @param {import('vue').Ref|undefined} tableColumns - 响应式列树
 * @returns {Array<object>} 带内部索引与键的叶子列副本
 */
export function resolveLeafColumns(tableColumns) {
  return flattenLeafColumns(tableColumns?.value ?? []).map((col, index) => ({
    ...col,
    [COLUMN_INDEX]: index,
    [COLUMN_KEY]: getColumnKey(col, index),
  }));
}
