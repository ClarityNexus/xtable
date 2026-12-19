import {
  INDEX_KEY,
  SPECIAL_TYPE_KEYS,
  getColumnKey,
  getRowTreeIndex,
  VIRTUAL_COL_KEY_ATTR,
} from '@claritynexus/shared';
import {
  AUTO_WIDTH_FALLBACK_MAX,
  AUTO_WIDTH_SAMPLE_LIMIT,
} from '../constants/column';
import { resolveColumnWidthBounds } from './column-width';
import { resolveColumnKey } from './cell';
import { readColumnKey } from './column-tree';
import { queryAllCached } from './dom-query-cache';

/** 与 createTextMeasurer 无画布回退一致：每数字按 8px 估算 */
const INDEX_DIGIT_ESTIMATE_PX = 8;

/**
 * 默认序号与树形序号可按当前页数据同步估算（自定义 index 函数除外）
 * @param {object} col - 列配置
 * @returns {boolean} 是否可同步估算
 */
export function canProbeIndexDigits(col) {
  return col?.type === INDEX_KEY && typeof col.index !== 'function';
}

/**
 * 把序号文案中的数字换成最宽字形 8，保留点号与负号
 * @param {string|number} text - 原始序号文案
 * @returns {string} 测宽探针文本
 */
function toIndexGlyphProbe(text) {
  return String(text).replace(/\d/g, '8');
}

/**
 * 按行数与 index 偏移生成位数探针文本（用 8 近似最宽数字字形）
 * @param {object} col - 序号列
 * @param {number} rowCount - 行数
 * @returns {string} 用于测宽的位数探针文本
 */
export function buildIndexDigitProbeText(col, rowCount) {
  const offset = typeof col.index === 'number' ? col.index : 1;

  const last = Math.max(0, rowCount - 1) + offset;

  const digits = Math.max(
    String(Math.abs(offset)).length,
    String(Math.abs(last)).length,
  );

  return `${Math.min(offset, last) < 0 ? '-' : ''}${'8'.repeat(digits)}`;
}

/**
 * 生成序号列测宽探针：普通序号按行数位数，树形序号取当前页最长层级文案
 * @param {object} col - 序号列
 * @param {number} rowCount - 行数
 * @param {object} [options] - 树形序号与当前页行
 * @param {boolean} [options.treeIndex] - 是否树形序号
 * @param {Array<object>} [options.rows] - 当前页平铺行
 * @returns {string} 用于测宽的探针文本
 */
export function buildIndexProbeText(col, rowCount, { treeIndex, rows } = {}) {
  if (typeof col.index === 'number' || !treeIndex)
    return buildIndexDigitProbeText(col, rowCount);

  const list = Array.isArray(rows) ? rows : [];

  let widest = '';

  for (let i = 0; i < list.length; i += 1) {
    const raw = getRowTreeIndex(list[i]);

    const label = raw == null || raw === '' ? String(i + 1) : String(raw);

    const probe = toIndexGlyphProbe(label);

    if (probe.length > widest.length) widest = probe;
  }

  return widest || buildIndexDigitProbeText(col, rowCount);
}

/**
 * 与主题水平内边距总和对齐（var.scss / spreadsheet）
 * @param {string} [size] - 表格尺寸
 * @param {string} [theme] - 主题
 * @returns {number} 左右 padding 合计像素
 */
export function resolveIndexEstimatePad(size, theme) {
  if (theme === 'spreadsheet') return 12;

  if (size === 'small') return 16;

  if (size === 'large') return 32;

  return 24;
}

/**
 * 默认同步估算序号列宽（不读 DOM / 不依赖 canvas，避免首屏去抖跳动）
 * @param {object} col - 序号列
 * @param {number} rowCount - 行数
 * @param {object} [options] - 尺寸、树形序号与当前页行
 * @param {string} [options.size] - 表格尺寸
 * @param {string} [options.theme] - 主题
 * @param {boolean} [options.treeIndex] - 是否树形序号
 * @param {Array<object>} [options.rows] - 当前页平铺行
 * @returns {number} 估算的序号列像素宽度
 */
export function estimateIndexColumnWidth(
  col,
  rowCount,
  { size, theme, treeIndex, rows } = {},
) {
  const text = buildIndexProbeText(col, rowCount, { treeIndex, rows });

  return (
    text.length * INDEX_DIGIT_ESTIMATE_PX + resolveIndexEstimatePad(size, theme)
  );
}

/**
 * 克隆单元格并清除重复 ID，以不受固定布局约束的样式加入测量容器
 * @param {HTMLElement} cell - 原始单元格
 * @param {HTMLElement} host - 隐藏测量容器
 * @returns {HTMLElement} 可测量的单元格副本
 */
function cloneCell(cell, host) {
  const clone = cell.cloneNode(true);

  clone.removeAttribute('id');
  clone.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));

  Object.assign(clone.style, {
    display: 'inline-block',
    position: 'static',
    width: 'max-content',
    minWidth: '0',
    maxWidth: 'none',
  });

  host.appendChild(clone);

  return clone;
}

/**
 * 批量测量内容列宽，跳过嵌套表格与跨列单元格，并预留默认序号位数
 * @param {HTMLElement} root - 当前表格根元素
 * @param {Array<object>} columns - 叶子列配置
 * @param {number} rowCount - 当前分页数据范围的行数
 * @param {boolean|{treeIndex?: boolean, rows?: Array<object>}} [treeIndex] - 是否树形序号，或包含树形标记与当前页行的选项
 * @returns {Record<string, number>} 列标识到边界约束后内容宽度的映射
 */
export function measureColumnWidths(root, columns, rowCount, treeIndex) {
  const treeIndexEnabled =
    treeIndex != null && typeof treeIndex === 'object'
      ? !!treeIndex.treeIndex
      : !!treeIndex;

  const rows =
    treeIndex != null && typeof treeIndex === 'object'
      ? treeIndex.rows
      : undefined;

  const widths = {};

  const samples = new Map();

  const pending = [];

  const eligible = new Map(
    columns.map((col, index) => [getColumnKey(col, index), col]),
  );

  const host = document.createElement('div');

  host.setAttribute('aria-hidden', 'true');
  host.style.cssText =
    'position:absolute;visibility:hidden;pointer-events:none;left:0;top:0;width:0;height:0;overflow:hidden;';

  root.appendChild(host);

  try {
    queryAllCached(
      root,
      `th[${VIRTUAL_COL_KEY_ATTR}],td[${VIRTUAL_COL_KEY_ATTR}]`,
    ).forEach((cell) => {
      const key = resolveColumnKey(cell);

      const col = eligible.get(key);

      const parentTable = cell
        .closest('table')
        ?.parentElement?.closest('table');

      if (
        !col ||
        cell.closest('.clarity-xtable--grid') !== root ||
        root.contains(parentTable) ||
        cell.colSpan > 1 ||
        cell.rowSpan === 0
      )
        return;

      const count = samples.get(key) || 0;

      if (cell.tagName === 'TD' && count >= AUTO_WIDTH_SAMPLE_LIMIT) return;

      if (cell.tagName === 'TD') samples.set(key, count + 1);

      const style = getComputedStyle(cell);

      // 保存样式快照，所有样本收集结束后再集中写入测量 DOM。
      const cellStyle = {
        font: style.font,
        padding: style.padding,
        borderTop: style.borderTop,
        borderRight: style.borderRight,
        borderBottom: style.borderBottom,
        borderLeft: style.borderLeft,
      };

      pending.push({ key, col, cell, cellStyle });

      if (
        cell.tagName === 'TD' &&
        count === 0 &&
        canProbeIndexDigits(col, treeIndexEnabled)
      ) {
        pending.push({
          key,
          col,
          cell,
          cellStyle,
          text: buildIndexProbeText(col, rowCount, {
            treeIndex: treeIndexEnabled,
            rows,
          }),
        });
      }
    });

    pending.forEach((sample) => {
      const clone = cloneCell(sample.cell, host);

      Object.assign(clone.style, {
        ...sample.cellStyle,
        boxSizing: 'border-box',
        whiteSpace: 'nowrap',
      });

      if (sample.text != null) clone.textContent = sample.text;

      sample.clone = clone;
    });

    // 先集中写入 DOM，再集中读取尺寸，避免每个单元格都触发布局
    pending.forEach(({ key, col, clone }) => {
      const width = Math.ceil(clone.getBoundingClientRect().width);

      if (!width) return;

      const bounds = resolveColumnWidthBounds(col, {
        fallbackMax: AUTO_WIDTH_FALLBACK_MAX,
      });

      const { min } = bounds;

      const max = SPECIAL_TYPE_KEYS.has(col.type) ? Infinity : bounds.max;

      widths[key] = Math.min(max, Math.max(min, widths[key] || 0, width));
    });
  } finally {
    host.remove();
  }

  return widths;
}

/**
 * 字符串整数指纹（无临时对象）
 * @param {unknown} value - 任意可转字符串的值
 * @returns {number} 指纹片段
 */
function hashString(value) {
  const str = value == null ? '' : String(value);

  let hash = str.length | 0;

  for (let i = 0; i < str.length; i += 1) {
    hash = (Math.imul(hash, 31) + str.charCodeAt(i)) | 0;
  }

  return hash;
}

/**
 * 测宽相关列身份/几何指纹；不含 formatter/render/renderHeader 等函数引用
 * （函数闭包变更请 bump layoutRevision 或调用 doLayout）
 * @param {Array<object>} cols - 叶子列
 * @returns {number} 整数指纹
 */
export function leafColumnMeasureFingerprint(cols) {
  let hash = cols.length | 0;

  for (let i = 0; i < cols.length; i += 1) {
    const col = cols[i];

    hash = (Math.imul(hash, 31) + hashString(readColumnKey(col, i))) | 0;
    hash = (Math.imul(hash, 31) + hashString(col.type)) | 0;
    hash = (Math.imul(hash, 31) + hashString(col.width)) | 0;
    hash = (Math.imul(hash, 31) + hashString(col.minWidth)) | 0;
    hash = (Math.imul(hash, 31) + hashString(col.maxWidth)) | 0;
    hash = (Math.imul(hash, 31) + hashString(col.flex)) | 0;
    hash = (Math.imul(hash, 31) + hashString(col.label)) | 0;
    hash = (Math.imul(hash, 31) + hashString(col.index)) | 0;
  }

  return hash;
}
