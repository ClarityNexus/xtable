import { FIXED_DIR, IS_FIXED } from '../constants/column';
import { getFixedShadowClass } from './column-fixed';
import { readColumnKey } from './column-tree';

/**
 * 判断列键/固定方向与边界键是否与上一轮兼容，兼容时可跳过全量阴影重建
 * @param {Array<object>|null} previousCols - 上一轮叶子列
 * @param {Array<object>} nextCols - 当前叶子列
 * @param {object|null} previousOffsets - 上一轮固定偏移
 * @param {object} nextOffsets - 当前固定偏移
 * @returns {boolean} 是否可走滚动边界快路径
 */
export function isCompatibleShadowStructure(
  previousCols,
  nextCols,
  previousOffsets,
  nextOffsets,
) {
  if (!previousCols || !previousOffsets || !nextCols || !nextOffsets) {
    return false;
  }

  if (
    previousOffsets.rightmostLeftFixedKey !==
      nextOffsets.rightmostLeftFixedKey ||
    previousOffsets.leftmostRightFixedKey !== nextOffsets.leftmostRightFixedKey
  ) {
    return false;
  }

  if (previousCols.length !== nextCols.length) return false;

  for (let i = 0; i < nextCols.length; i += 1) {
    const previous = previousCols[i];

    const next = nextCols[i];

    if (readColumnKey(previous, i) !== readColumnKey(next, i)) return false;

    if (!!previous[IS_FIXED] !== !!next[IS_FIXED]) return false;

    if (previous[FIXED_DIR] !== next[FIXED_DIR]) return false;
  }

  return true;
}

/**
 * 仅在阴影类名发生变化时更新列阴影映射
 * @param {Map<string, string|false>} map - 列阴影映射
 * @param {*} cKey - 列标识
 * @param {string|boolean} newClass - 新阴影类名或 false
 * @returns {boolean} 是否更新了映射
 */
export function updateShadowEntry(map, cKey, newClass) {
  const previous = map.get(cKey);

  if (previous !== newClass) {
    map.set(cKey, newClass);

    // 未记录与 false 都表示无阴影，不必因此通知单元格重新渲染。
    return !!previous || !!newClass;
  }

  return false;
}

/**
 * 仅重算左右固定边界列的阴影类名（滚动方向激活变化时的快路径）
 * @param {object} options - 边界键、滚动状态与阴影映射
 * @param {Map<string, string|false>} options.map - 列阴影映射
 * @param {Array<object>} options.cols - 完整叶子列
 * @param {object} options.offsets - 固定偏移与边界键
 * @param {number} options.scrollLeft - 左侧滚动距离
 * @param {number} options.scrollRight - 右侧剩余滚动距离
 * @returns {boolean} 是否有可见阴影类变化
 */
export function updateBoundaryShadows({
  map,
  cols,
  offsets,
  scrollLeft,
  scrollRight,
}) {
  const targets = [
    offsets.rightmostLeftFixedKey,
    offsets.leftmostRightFixedKey,
  ].filter((key) => key != null);

  if (!targets.length) return false;

  const targetSet = new Set(targets);

  let remaining = targetSet.size;

  let changed = false;

  for (let i = 0; i < cols.length && remaining > 0; i += 1) {
    const col = cols[i];

    const cKey = readColumnKey(col, i);

    if (targetSet.has(cKey) && col[IS_FIXED]) {
      remaining -= 1;

      const newClass = getFixedShadowClass({
        col,
        columnKey: cKey,
        isFixed: true,
        fixedDir: col[FIXED_DIR],
        scrollLeft,
        scrollRight,
        rightmostLeftFixedKey: offsets.rightmostLeftFixedKey,
        leftmostRightFixedKey: offsets.leftmostRightFixedKey,
      });

      changed = updateShadowEntry(map, cKey, newClass) || changed;
    }
  }

  return changed;
}

/**
 * 全量扫描叶子列，同步阴影映射并清理失效键
 * @param {object} options - 列列表、偏移、滚动与映射
 * @param {Map<string, string|false>} options.map - 列阴影映射
 * @param {Array<object>} options.cols - 完整叶子列
 * @param {object} options.offsets - 固定偏移与边界键
 * @param {number} options.scrollLeft - 左侧滚动距离
 * @param {number} options.scrollRight - 右侧剩余滚动距离
 * @returns {boolean} 是否有可见阴影类变化
 */
export function rebuildShadowMap({
  map,
  cols,
  offsets,
  scrollLeft,
  scrollRight,
}) {
  let changed = false;

  const keys = new Set();

  for (let i = 0; i < cols.length; i += 1) {
    const col = cols[i];

    const cKey = readColumnKey(col, i);

    keys.add(cKey);

    if (!col[IS_FIXED]) {
      changed = updateShadowEntry(map, cKey, false) || changed;
    } else {
      const newClass = getFixedShadowClass({
        col,
        columnKey: cKey,
        isFixed: true,
        fixedDir: col[FIXED_DIR],
        scrollLeft,
        scrollRight,
        rightmostLeftFixedKey: offsets.rightmostLeftFixedKey,
        leftmostRightFixedKey: offsets.leftmostRightFixedKey,
      });

      changed = updateShadowEntry(map, cKey, newClass) || changed;
    }
  }

  for (const key of map.keys()) {
    if (!keys.has(key)) {
      changed = !!map.get(key) || changed;
      map.delete(key);
    }
  }

  return changed;
}
