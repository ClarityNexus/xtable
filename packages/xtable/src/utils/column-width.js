import { INDEX_KEY, SPECIAL_TYPE_KEYS } from '@claritynexus/shared';
import { MIN_WIDTH } from '../constants/column';

// --- 私有辅助 ---
/**
 * 判断宽度是否为数值、纯数字字符串或带 px 单位的数字字符串
 * @param {number|string} width - 待判断的宽度
 * @returns {boolean} 是否可按像素数值处理
 */
export function isPxWidth(width) {
  if (typeof width === 'number') return Number.isFinite(width);

  if (typeof width !== 'string') return false;

  const text = width.trim();

  const body = text.endsWith('px') ? text.slice(0, -2) : text;

  if (body === '' || body === '-' || body === '.') return false;

  return Number.isFinite(Number(body));
}

/**
 * 提取有限非负宽度数值，无法解析时使用零
 * @param {number|string} v - 宽度值
 * @returns {number} 宽度数值
 */
function toWidthNumber(v) {
  const numeric = isPxWidth(v)
    ? Number(typeof v === 'string' ? v.trim().replace(/px$/, '') : v)
    : parseFloat(v);

  return Number.isFinite(numeric) ? Math.max(0, numeric) : 0;
}

// --- 列宽计算 ---
/**
 * 解析像素配置与内容测量形成的列宽边界，非像素配置使用默认值
 * @param {object} col - 列配置
 * @param {object} [options] - 内容下限与默认最大宽度
 * @param {number} [options.measuredWidth] - 特殊列的内容测量宽度
 * @param {number} [options.fallbackMax] - 未配置最大宽度时的默认值
 * @returns {{min: number, max: number}} 最大值不小于最小值的列宽边界
 */
export function resolveColumnWidthBounds(
  col,
  { measuredWidth = 0, fallbackMax = Infinity } = {},
) {
  const special = SPECIAL_TYPE_KEYS.has(col.type);

  const configuredMin = isPxWidth(col.minWidth)
    ? toWidthNumber(col.minWidth)
    : NaN;

  const configuredMax = isPxWidth(col.maxWidth)
    ? toWidthNumber(col.maxWidth)
    : NaN;

  const fallbackMin = special ? 0 : MIN_WIDTH;

  // 序号列显式像素 width 优先，不被内容测宽抬高；其它特殊列仍用测宽保底防裁切
  const ignoreMeasured = col.type === INDEX_KEY && isPxWidth(col.width);

  const measuredFloor =
    special && !ignoreMeasured ? toWidthNumber(measuredWidth) : 0;

  const min = Math.max(
    0,
    Number.isFinite(configuredMin) ? configuredMin : fallbackMin,
    measuredFloor,
  );

  const max = Math.max(
    min,
    Number.isFinite(configuredMax) ? configuredMax : fallbackMax,
  );

  return { min, max };
}

/**
 * 将有限像素宽度转换为非负像素字符串，保留其他 CSS 字符串
 * @param {number|string} v - 宽度值
 * @returns {string|undefined} 像素字符串或原 CSS 值，空值返回 undefined
 */
export function toPxWidth(v) {
  if (v == null) return undefined;

  if (typeof v === 'number')
    return Number.isFinite(v) ? `${toWidthNumber(v)}px` : undefined;

  return isPxWidth(v) ? `${toWidthNumber(v)}px` : v;
}

/**
 * 优先读取显式列宽，否则读取最小列宽
 * @param {object} col - 列配置
 * @returns {number|string|undefined} 配置的宽度
 */
export function getColumnWidth(col) {
  if (col.width != null) return col.width;

  if (col.minWidth != null) return col.minWidth;

  return undefined;
}

/**
 * 读取列配置的最小宽度
 * @param {object} col - 列配置
 * @returns {number|string|undefined} 最小宽度配置
 */
export function getColumnMinWidth(col) {
  return col.minWidth;
}

/**
 * 将数值宽度限制在已提供的上下界内
 * @param {number} v - 待限制的宽度
 * @param {number} min - 可选的下界
 * @param {number} max - 可选的上界
 * @returns {number} 限制后的宽度
 */
export function clampWidth(v, min, max) {
  let clamped = v;

  if (min != null) clamped = Math.max(min, clamped);

  if (max != null) clamped = Math.min(max, clamped);

  return clamped;
}

/**
 * 按布局覆盖、显式宽度与最小宽度确定列宽，特殊列未测量时不设固定宽度
 * @param {object} col - 列配置
 * @param {*} columnKey - 列标识
 * @param {(key: string) => number|undefined} getLayoutWidth - 可选的布局宽度读取函数
 * @returns {number|string} 应用显式像素边界后的列宽，保留相对 CSS 单位
 */
export function resolveColumnWidth(col, columnKey, getLayoutWidth) {
  const layoutWidth =
    columnKey != null ? getLayoutWidth?.(columnKey) : undefined;

  let width = SPECIAL_TYPE_KEYS.has(col.type) ? 0 : MIN_WIDTH;

  if (isPxWidth(layoutWidth)) width = layoutWidth;
  else if (toPxWidth(col.width) != null) width = col.width;
  else if (toPxWidth(col.minWidth) != null) width = col.minWidth;

  if (!isPxWidth(width)) return width;

  const { min, max } = resolveColumnWidthBounds({
    ...col,
    minWidth: isPxWidth(col.minWidth) ? col.minWidth : 0,
  });

  return clampWidth(
    toWidthNumber(width),
    min,
    SPECIAL_TYPE_KEYS.has(col.type) ? undefined : max,
  );
}

/**
 * 将解析后的列宽转换为渲染计算使用的数值
 * @param {object} col - 列配置
 * @param {*} columnKey - 列标识
 * @param {(key: string) => number|undefined} getLayoutWidth - 可选的布局宽度读取函数
 * @returns {number} 渲染宽度数值
 */
export function getColumnRenderWidth(col, columnKey, getLayoutWidth) {
  return toWidthNumber(resolveColumnWidth(col, columnKey, getLayoutWidth));
}

/**
 * 优先使用布局宽度和可见宽度，为单元格生成宽度或最小宽度样式
 * @param {object} options - 列配置、列标识与宽度读取能力
 * @param {object} options.col - 列宽与最小宽度配置
 * @param {*} options.columnKey - 列标识
 * @param {(key: string) => number|undefined} options.getLayoutWidth - 布局宽度读取函数
 * @param {number|string} options.visibleWidth - 当前可见部分宽度
 * @returns {{
 *   width?: string,
 *   minWidth?: string
 * }} 单元格宽度样式
 */
export function getCellWidthStyle({
  col,
  columnKey,
  getLayoutWidth,
  visibleWidth,
}) {
  const layoutWidth = getLayoutWidth?.(columnKey);

  const w = isPxWidth(layoutWidth)
    ? layoutWidth
    : (visibleWidth ?? getColumnWidth(col));

  const mw = getColumnMinWidth(col);

  const style = {};

  if (w != null) {
    style.width = toPxWidth(
      !isPxWidth(layoutWidth) && visibleWidth != null
        ? visibleWidth
        : resolveColumnWidth({ ...col, width: w }, columnKey),
    );
  } else if (mw != null) {
    style.minWidth = toPxWidth(mw);
  }

  return style;
}
