import { flattenLeafColumns, getColumnKey } from '@clarity/shared';
import { FIXED_DIR, LEAF_COLUMNS } from '../constants/column';
import { readColumnKey } from './column-tree';
import { getColumnRenderWidth } from './column-width';

/**
 * 找出非负固定偏移最大的列标识
 * @param {Record<string, number>} offsetMap - 列标识到固定偏移的映射
 * @returns {string|null} 最大偏移的列标识，无有效项时为 null
 */
export function getMaxOffsetKey(offsetMap) {
  let maxOffset = -1;

  let maxKey = null;

  for (const k in offsetMap) {
    const v = offsetMap[k];

    if (v > maxOffset) {
      maxOffset = v;
      maxKey = k;
    }
  }

  return maxKey;
}

/**
 * 累加左右固定列宽度，生成各列偏移和两侧边界列标识
 * @param {Array<object>} leafCols - 叶子列列表
 * @param {(key: string) => (number|undefined)} getLayoutWidth - 布局宽度读取函数
 * @returns {{
 *   leftMap: Record<string, number>,
 *   rightMap: Record<string, number>,
 *   rightmostLeftFixedKey: string|null,
 *   leftmostRightFixedKey: string|null
 * }} 左右偏移映射与边界列标识
 */
export function calcFixedOffsets(leafCols, getLayoutWidth) {
  const leftMap = {};

  let leftAcc = 0;

  leafCols.forEach((col, i) => {
    const key = readColumnKey(col, i);

    if (col[FIXED_DIR] === 'left') {
      leftMap[key] = leftAcc;
      leftAcc += getColumnRenderWidth(col, key, getLayoutWidth);
    }
  });

  const rightMap = {};

  let rightAcc = 0;

  // 倒序遍历，避免 [...leafCols].reverse() 产生额外数组分配
  for (let i = leafCols.length - 1; i >= 0; i -= 1) {
    const col = leafCols[i];

    const key = readColumnKey(col, i);

    if (col[FIXED_DIR] === 'right') {
      rightMap[key] = rightAcc;
      rightAcc += getColumnRenderWidth(col, key, getLayoutWidth);
    }
  }

  return {
    leftMap,
    rightMap,
    rightmostLeftFixedKey: getMaxOffsetKey(leftMap),
    leftmostRightFixedKey: getMaxOffsetKey(rightMap),
  };
}

/**
 * 根据横向遮挡关系与叶子边界确定阴影类名，分组只在对应区域边界显示阴影
 * - 左固定区域仅在向右滚动、左侧内容被遮挡时显示阴影
 * - 右固定区域遮挡其左侧内容，仅在右侧仍有未展示内容时显示阴影
 * @param {object} options - 列固定信息、滚动状态、边界列与类名前缀
 * @param {object} options.col - 列或分组配置
 * @param {*} options.columnKey - 列标识
 * @param {boolean} options.isFixed - 是否固定列
 * @param {string|null} options.fixedDir - 固定方向
 * @param {number} options.scrollLeft - 左侧已滚动距离
 * @param {number} options.scrollRight - 右侧剩余滚动距离
 * @param {*} options.rightmostLeftFixedKey - 左固定区域最右列标识
 * @param {*} options.leftmostRightFixedKey - 右固定区域最左列标识
 * @param {string} [options.classPrefix] - 阴影类名前缀，默认使用表体单元格前缀
 * @returns {string|boolean} 阴影类名，不需要阴影时为 false
 */
export function getFixedShadowClass({
  col,
  columnKey,
  isFixed,
  fixedDir,
  scrollLeft,
  scrollRight,
  rightmostLeftFixedKey,
  leftmostRightFixedKey,
  classPrefix = 'clarity-xtable--body-cell',
}) {
  if (!isFixed) return false;

  const isGroup = !!col?.children?.length;

  const leaves = isGroup
    ? (col[LEAF_COLUMNS] ?? flattenLeafColumns([col]))
    : null;

  const boundaryKey = isGroup
    ? getColumnKey(fixedDir === 'left' ? leaves[leaves.length - 1] : leaves[0])
    : columnKey;

  // 左侧内容被固定区域遮挡时，才在左固定区域的右边缘显示阴影
  if (fixedDir === 'left' && scrollLeft > 0) {
    if (boundaryKey === rightmostLeftFixedKey) {
      return `${classPrefix}-fixed-shadow-right`;
    }
  }

  // 右固定列遮挡左侧内容：右侧仍有未展示内容时，左边缘显示阴影
  if (fixedDir === 'right' && scrollRight > 0) {
    if (boundaryKey === leftmostRightFixedKey) {
      return `${classPrefix}-fixed-shadow-left`;
    }
  }

  return false;
}

/**
 * 判断列是否配置为左固定，兼容 true 简写
 * @param {object} col - 列配置
 * @returns {boolean} 是否左固定
 */
export function isLeftFixed(col) {
  return col.fixed === true || col.fixed === 'left';
}

/**
 * 判断列是否配置为右固定
 * @param {object} col - 列配置
 * @returns {boolean} 是否右固定
 */
export function isRightFixed(col) {
  return col.fixed === 'right';
}

/**
 * 将列固定配置归一为固定开关与方向
 * @param {object} col - 列配置
 * @returns {{
 *   isFixed: true,
 *   fixedDir: 'left'|'right'
 * }|{
 *   isFixed: false,
 *   fixedDir: null
 * }} 固定开关及 left、right 或 null 方向
 */
export function resolveColumnFixed(col) {
  if (isLeftFixed(col)) return { isFixed: true, fixedDir: 'left' };

  if (isRightFixed(col)) return { isFixed: true, fixedDir: 'right' };

  return { isFixed: false, fixedDir: null };
}

/**
 * 根据列方向和响应式偏移映射生成 sticky 定位样式
 * @param {object} options - 列标识、固定状态、层级与偏移引用
 * @param {*} options.columnKey - 固定偏移对应列标识
 * @param {boolean} options.isFixed - 是否固定列
 * @param {string|null} options.fixedDir - 固定方向
 * @param {number} options.zIndex - 单元格堆叠层级
 * @param {import('vue').Ref<{
 *   leftMap: Record<string, number>,
 *   rightMap: Record<string, number>,
 *   rightmostLeftFixedKey: string|null,
 *   leftmostRightFixedKey: string|null
 * }>} options.fixedOffsets - 左右固定偏移映射引用
 * @returns {{
 *   position?: 'sticky',
 *   left?: string,
 *   right?: string,
 *   zIndex?: number
 * }} 固定定位样式，非固定列返回空对象
 */
export function getFixedStickyStyle({
  columnKey,
  isFixed,
  fixedDir,
  zIndex,
  fixedOffsets,
}) {
  if (!isFixed) return {};

  const offsets = fixedOffsets.value;

  const offsetMap = fixedDir === 'left' ? offsets.leftMap : offsets.rightMap;

  return {
    position: 'sticky',
    [fixedDir]: `${offsetMap[columnKey] ?? 0}px`,
    zIndex,
  };
}

/**
 * 将列标识转为安全片段，生成固定偏移使用的 CSS 变量名
 * @param {string} fixedDir - 固定方向
 * @param {*} columnKey - 列标识
 * @returns {string} 固定偏移变量名
 */
export function fixedStickyVar(fixedDir, columnKey) {
  const safe = Array.from(String(columnKey), (character) =>
    character.codePointAt(0).toString(16),
  ).join('-');

  return `--clarity-fix-${fixedDir}-${safe}`;
}

/**
 * 将左右固定列偏移映射转换为可继承的像素 CSS 变量样式
 * @param {{
 *   leftMap?: Record<string, number>,
 *   rightMap?: Record<string, number>,
 *   rightmostLeftFixedKey?: string|null,
 *   leftmostRightFixedKey?: string|null
 * }|undefined} offsets - 左右偏移映射
 * @returns {Record<string, string>|undefined} 变量样式，键为固定偏移 CSS 变量名，未提供偏移时为 undefined
 */
export function fixedOffsetStyle(offsets) {
  if (!offsets) return undefined;

  const style = {};

  const { leftMap, rightMap } = offsets;

  if (leftMap) {
    for (const key in leftMap) {
      style[fixedStickyVar('left', key)] = `${leftMap[key]}px`;
    }
  }

  if (rightMap) {
    for (const key in rightMap) {
      style[fixedStickyVar('right', key)] = `${rightMap[key]}px`;
    }
  }

  return style;
}

/**
 * 组合固定单元格公共类名与方向类名
 * @param {string} prefix - 单元格类名前缀
 * @param {string} fixedDir - 固定方向
 * @returns {string} 固定列类名字符串
 */
export function getFixedColumnClass(prefix, fixedDir) {
  return `${prefix}-fixed ${prefix}-fixed-${fixedDir}`;
}
