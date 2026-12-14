import { getPropValue } from '@claritynexus/shared';
import { VISIBLE_WIDTH, LEAF_COLUMNS } from '../constants/column';
import { getFixedColumnClass } from './column-fixed';
import { resolveCommonCellAttrs } from './cell-attrs';
import { toHeaderCellScope } from './header';

/**
 * 查找固定定位边缘的叶子列，左固定取首列，右固定取末列
 * @param {{
 *   children?: Array<object>,
 *   [key: string]: *
 * }} col - 列节点，保留业务及插件扩展字段
 * @param {string|null} fixedDir - 固定方向
 * @returns {{
 *   children?: Array<object>,
 *   [key: string]: *
 * }|undefined} 固定定位边缘的叶子列，普通列返回自身并保留业务及插件扩展字段
 */
export function resolveColumnEdgeLeaf(col, fixedDir) {
  const leaves = col[LEAF_COLUMNS];

  if (leaves?.length) {
    return fixedDir === 'right' ? leaves[leaves.length - 1] : leaves[0];
  }

  if (!col.children?.length) return col;

  const firstChild =
    fixedDir === 'right'
      ? col.children[col.children.length - 1]
      : col.children[0];

  let node = firstChild;

  while (node?.children?.length) {
    node =
      fixedDir === 'right'
        ? node.children[node.children.length - 1]
        : node.children[0];
  }

  return node;
}

/**
 * 合并表头对齐、固定定位、阴影及用户提供的类名和样式
 * @param {{
 *   ctx: object,
 *   row: Array<{
 *     col: object,
 *     rowspan: number,
 *     colspan: number,
 *     level: number
 *   }>,
 *   col: {
 *     titleAlign?: 'left'|'center'|'right',
 *     headerAlign?: 'left'|'center'|'right',
 *     align?: 'left'|'center'|'right',
 *     className?: string,
 *     width?: number|string,
 *     minWidth?: number|string,
 *     [key: string]: unknown
 *   },
 *   rowIndex: number,
 *   columnIndex: number,
 *   columnKey: *,
 *   fixedOffsetKey: *,
 *   isFixed: boolean,
 *   fixedDir: string|null
 * }} options - 表头上下文、行列作用域与固定列定位信息
 * @returns {{
 *   cls: string,
 *   style: import('vue').CSSProperties
 * }} 表头单元格类名与样式
 */
export function resolveThClassAndStyle({
  ctx,
  row,
  col,
  rowIndex,
  columnIndex,
  columnKey,
  fixedOffsetKey,
  isFixed,
  fixedDir,
}) {
  const thAlignDir = col.titleAlign ?? col.headerAlign ?? col.align;

  const { layout, shell } = ctx;

  const { style, shadowClass } = resolveCommonCellAttrs({
    col,
    columnKey,
    fixedOffsetKey,
    getLayoutWidth: layout.getLayoutWidth,
    visibleWidth: col[VISIBLE_WIDTH],
    isFixed,
    fixedDir,
    zIndex: 3,
    classPrefix: 'clarity-xtable--header-cell',
    fixedOffsets: layout.fixedOffsets,
    scrollLeft: layout.scrollLeft,
    scrollRight: layout.scrollRight,
  });

  let cls = 'clarity-xtable--header-cell';

  if (!col.children?.length) cls += ' clarity-xtable--header-cell-leaf';

  if (thAlignDir) cls += ` clarity-xtable--header-cell-align-${thAlignDir}`;

  if (isFixed)
    cls += ` ${getFixedColumnClass('clarity-xtable--header-cell', fixedDir)}`;

  if (shadowClass) cls += ` ${shadowClass}`;

  if (col.className) cls += ` ${col.className}`;

  const headerCellScope = toHeaderCellScope({
    cells: row,
    column: col,
    rowIndex,
    columnIndex,
  });

  const customHeaderClass = getPropValue(
    shell.props.headerCellClassName,
    headerCellScope,
  );

  if (customHeaderClass) cls += ` ${customHeaderClass}`;

  const customStyle = getPropValue(
    shell.props.headerCellStyle,
    headerCellScope,
  );

  if (customStyle) Object.assign(style, customStyle);

  return { cls, style };
}
