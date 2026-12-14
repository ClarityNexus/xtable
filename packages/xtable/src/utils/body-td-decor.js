import { COLUMN_INDEX, DRAG_KEY } from '@claritynexus/shared';
import { fixedStickyVar } from './column-fixed';
import { composeBodyCellClass } from './cell-attrs';
import { resolveCellStyleAndClass } from './cell';
import { isValueEqual } from './is';
import { getRowId } from './row';

/** 按表体 ctx 隔离的装饰缓存，避免跨实例串扰 */
const CELL_DECOR_CACHE_BY_CTX = new WeakMap();

const CELL_DECOR_CACHE_MAX = 2048;

// --- 装饰缓存 ---

/**
 * 按行/列/修订代数缓存装饰样式，超限时淘汰最旧条目
 * @param {object} ctx - 表体上下文（WeakMap 键）
 * @param {string} cacheKey - 缓存键
 * @param {() => { style: * , className: string }} factory - 未命中时的计算函数
 * @returns {{ style: * , className: string }} 装饰样式与类名
 */
function getCachedCellDecor(ctx, cacheKey, factory) {
  let cache = CELL_DECOR_CACHE_BY_CTX.get(ctx);

  if (!cache) {
    cache = new Map();
    CELL_DECOR_CACHE_BY_CTX.set(ctx, cache);
  }

  const hit = cache.get(cacheKey);

  if (hit) return hit;

  const value = factory();

  if (cache.size >= CELL_DECOR_CACHE_MAX) {
    const oldest = cache.keys().next().value;

    cache.delete(oldest);
  }

  cache.set(cacheKey, value);

  return value;
}

/**
 * 将当前字段与比较快照中的同一行字段进行宽松内容比较
 * @param {{
 *   comparisonRowMap?: import('vue').ComputedRef<Map<string|number, object>>,
 *   props: {rowKey: string|Function}
 * }} ctx - 比较源行索引与行键配置，索引值保留业务行字段
 * @param {object} row - 当前行
 * @param {{
 *   prop?: string,
 *   [key: string]: unknown
 * }} column - 当前字段列与透传配置
 * @returns {boolean} 是否存在可比较的字段变化
 */
function isCellChanged(ctx, row, column) {
  if (!column.prop) return false;

  const snapshotRow = ctx.edit.comparisonRowMap?.value.get(
    getRowId(row, ctx.shell.props.rowKey),
  );

  if (!snapshotRow) return false;

  return !isValueEqual(row[column.prop], snapshotRow[column.prop]);
}

// --- 类名与样式 ---

/**
 * 生成固定列 CSS 变量定位样式，并合入对齐与固定边界阴影类名
 * @param {{
 *   ctx: {cellShadowMap: import('vue').Ref<Map<string, string|false>>},
 *   column: {
 *     align?: string,
 *     [key: string]: unknown
 *   },
 *   columnKey: *,
 *   isFixed: boolean,
 *   fixedDir: string|null,
 *   zIndex: number,
 *   baseClass: string
 * }} options - 列固定状态、上下文与基础类名
 * @returns {{
 *   cls: string,
 *   style: import('vue').CSSProperties
 * }} 基础类名与固定定位样式
 */
export function resolveFixedCellBaseClassAndStyle({
  ctx,
  column,
  columnKey,
  isFixed,
  fixedDir,
  zIndex,
  baseClass,
}) {
  const baseStyle = {};

  if (isFixed && fixedDir) {
    baseStyle.position = 'sticky';
    baseStyle[fixedDir] = `var(${fixedStickyVar(fixedDir, columnKey)}, 0px)`;
    baseStyle.zIndex = zIndex;
  }

  const shadowClass = ctx.layout.cellShadowMap.value.get(columnKey) || false;

  return {
    cls: composeBodyCellClass(baseClass, {
      align: column.align,
      isFixed,
      fixedDir,
      shadowClass,
    }),
    style: baseStyle,
  };
}

/**
 * 合并基础定位、用户与插件装饰，以及拖拽、树形和字段变更类名
 * @param {{
 *   ctx: object,
 *   column: object,
 *   columnKey: *,
 *   isFixed: boolean,
 *   fixedDir: string|null,
 *   row: object,
 *   rowIndex: number,
 *   columnIndex: number,
 *   stickyTop?: number|null
 * }} options - 表体上下文、当前行列与固定状态；stickyTop 为粘性表头偏移
 * @returns {{
 *   cls: string,
 *   style: import('vue').CSSProperties
 * }} 单元格最终类名与基础样式
 */
export function resolveTdClassAndStyle({
  ctx,
  column,
  columnKey,
  isFixed,
  fixedDir,
  row,
  rowIndex,
  columnIndex,
  stickyTop = null,
}) {
  const { cls: baseClass, style: baseStyle } =
    resolveFixedCellBaseClassAndStyle({
      ctx,
      column,
      columnKey,
      isFixed,
      fixedDir,
      zIndex: stickyTop != null && isFixed ? 4 : 2,
      baseClass: 'clarity-xtable--body-cell',
    });

  if (stickyTop != null) {
    baseStyle.position = 'sticky';
    baseStyle.top = `${stickyTop}px`;
    if (!isFixed) baseStyle.zIndex = 3;
  }

  const effectiveColumnIndex = column[COLUMN_INDEX] ?? columnIndex;

  const rowId = getRowId(row, ctx.shell.props.rowKey);

  const epoch = ctx.layout.rowEpoch?.value ?? 0;

  const valuePart = column.prop != null ? String(row[column.prop]) : '';

  /**
   * 计算单元格自定义样式与类名（含插件 decoration）
   * @returns {{ style: * , className: string }} 装饰结果
   */
  function resolveDecor() {
    return resolveCellStyleAndClass({
      row,
      col: column,
      rowIndex,
      columnIndex: effectiveColumnIndex,
      cellStyle: ctx.shell.props.cellStyle,
      cellClassName: ctx.shell.props.cellClassName,
      decoration: ctx.shell.host?.run?.('cell.decoration', null, {
        row,
        column,
        rowIndex,
        columnIndex: effectiveColumnIndex,
        columnKey,
      }),
    });
  }

  // 有插件宿主时跳过缓存：cellRules 等可在同 epoch/同值下清空或切换
  const { style: customCellStyle, className: customCellClass } = ctx.shell.host
    ? resolveDecor()
    : getCachedCellDecor(
        ctx,
        `${rowId}\0${columnKey}\0${epoch}\0${valuePart}`,
        resolveDecor,
      );

  const style = customCellStyle
    ? { ...baseStyle, ...customCellStyle }
    : baseStyle;

  const isTreeCell =
    effectiveColumnIndex === ctx.layout.firstDataColumnIndex.value &&
    Array.isArray(row[ctx.expand.childrenKey.value]) &&
    row[ctx.expand.childrenKey.value].length > 0;

  let cls = baseClass;

  if (column.type === DRAG_KEY) cls += ' clarity-xtable--body-cell-drag';

  if (isTreeCell) cls += ' clarity-xtable--body-cell-tree';

  if (ctx.edit.isTrackingChanges.value && isCellChanged(ctx, row, column))
    cls += ' clarity-xtable--body-cell-changed';

  if (customCellClass) cls += ` ${customCellClass}`;

  return { cls, style };
}
