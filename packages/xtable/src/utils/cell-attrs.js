import {
  getFixedStickyStyle,
  getFixedShadowClass,
  getFixedColumnClass,
} from './column-fixed';
import { getCellWidthStyle } from './column-width';

/**
 * 拼装表体单元格对齐、固定与边界阴影类名
 * @param {string} baseClass - 基础类名
 * @param {{
 *   align?: string,
 *   isFixed?: boolean,
 *   fixedDir?: string|null,
 *   shadowClass?: string|false
 * }} options - 对齐、固定方向与阴影类
 * @returns {string} 合入装饰后的类名
 */
export function composeBodyCellClass(
  baseClass,
  { align, isFixed, fixedDir, shadowClass },
) {
  let cls = baseClass;

  if (align) cls += ` clarity-xtable--body-cell-align-${align}`;

  if (isFixed)
    cls += ` ${getFixedColumnClass('clarity-xtable--body-cell', fixedDir)}`;

  if (shadowClass) cls += ` ${shadowClass}`;

  return cls;
}

/**
 * 合并单元格宽度与固定列定位样式
 * @param {object} options - 列配置、宽度读取与固定定位信息
 * @param {object} options.col - 列配置
 * @param {*} options.columnKey - 列标识
 * @param {(key: string) => number|undefined} options.getLayoutWidth - 布局宽度读取函数
 * @param {number|string} options.visibleWidth - 可见部分宽度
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
 *   width?: string,
 *   minWidth?: string,
 *   position?: 'sticky',
 *   left?: string,
 *   right?: string,
 *   zIndex?: number
 * }} 单元格基础样式
 */
export function resolveCellBaseStyle({
  col,
  columnKey,
  getLayoutWidth,
  visibleWidth,
  isFixed,
  fixedDir,
  zIndex,
  fixedOffsets,
}) {
  const style = getCellWidthStyle({
    col,
    columnKey,
    getLayoutWidth,
    visibleWidth,
  });

  Object.assign(
    style,
    getFixedStickyStyle({
      columnKey,
      isFixed,
      fixedDir,
      zIndex,
      fixedOffsets,
    }),
  );

  return style;
}

/**
 * 解析表头与表体共用的宽度、固定偏移和边界阴影属性
 * @param {object} options - 列作用域、偏移引用、滚动状态与类名前缀
 * @param {object} options.col - 列或分组配置
 * @param {*} options.columnKey - 阴影判断使用的列标识
 * @param {*} options.fixedOffsetKey - 固定定位使用的列标识，未提供时使用 columnKey
 * @param {(key: string) => number|undefined} options.getLayoutWidth - 布局宽度读取函数
 * @param {number|string} options.visibleWidth - 可见部分宽度
 * @param {boolean} options.isFixed - 是否固定列
 * @param {string|null} options.fixedDir - 固定方向
 * @param {number} options.zIndex - 单元格堆叠层级
 * @param {string} options.classPrefix - 阴影类名前缀
 * @param {import('vue').Ref<object>} options.fixedOffsets - 左右固定偏移映射引用
 * @param {import('vue').Ref<number>} options.scrollLeft - 左侧已滚动距离引用
 * @param {import('vue').Ref<number>} options.scrollRight - 右侧剩余滚动距离引用
 * @returns {{
 *   style: *,
 *   shadowClass: string|false
 * }} 基础样式与阴影类名
 */
export function resolveCommonCellAttrs({
  col,
  columnKey,
  fixedOffsetKey,
  getLayoutWidth,
  visibleWidth,
  isFixed,
  fixedDir,
  zIndex,
  classPrefix,
  fixedOffsets,
  scrollLeft,
  scrollRight,
}) {
  const offsetKey = fixedOffsetKey ?? columnKey;

  const style = resolveCellBaseStyle({
    col,
    columnKey: offsetKey,
    getLayoutWidth: col.children?.length ? undefined : getLayoutWidth,
    visibleWidth,
    isFixed,
    fixedDir,
    zIndex,
    fixedOffsets,
  });

  const offsets = fixedOffsets.value;

  const shadowClass = getFixedShadowClass({
    col,
    columnKey,
    isFixed,
    fixedDir,
    scrollLeft: scrollLeft?.value,
    scrollRight: scrollRight?.value,
    rightmostLeftFixedKey: offsets.rightmostLeftFixedKey,
    leftmostRightFixedKey: offsets.leftmostRightFixedKey,
    classPrefix,
  });

  return { style, shadowClass };
}
