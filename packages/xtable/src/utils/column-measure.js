import {
  INDEX_KEY,
  SPECIAL_TYPE_KEYS,
  getColumnKey,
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
 * 默认序号可用总行数位数探针（非自定义函数、非树形文案序号）
 * @param {object} col - 列配置
 * @param {boolean} [treeIndex] - 是否树形序号
 * @returns {boolean} 是否可用位数探针同步估算
 */
export function canProbeIndexDigits(col, treeIndex) {
  return (
    col?.type === INDEX_KEY &&
    typeof col.index !== 'function' &&
    (!treeIndex || typeof col.index === 'number')
  );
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
 * @param {object} [options] - 尺寸
 * @param {string} [options.size] - 表格尺寸
 * @param {string} [options.theme] - 主题
 * @returns {number} 估算的序号列像素宽度
 */
export function estimateIndexColumnWidth(col, rowCount, { size, theme } = {}) {
  const text = buildIndexDigitProbeText(col, rowCount);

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
 * @param {boolean} treeIndex - 是否使用树形序号
 * @returns {Record<string, number>} 列标识到边界约束后内容宽度的映射
 */
export function measureColumnWidths(root, columns, rowCount, treeIndex) {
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
    queryAllCached(root, 'th[data-v-col-key],td[data-v-col-key]').forEach(
      (cell) => {
        const key = resolveColumnKey(cell);

        const col = eligible.get(key);

        const parentTable = cell
          .closest('table')
          ?.parentElement?.closest('table');

        if (
          !col ||
          cell.closest('.clarity-xtable') !== root ||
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
          canProbeIndexDigits(col, treeIndex)
        ) {
          pending.push({
            key,
            col,
            cell,
            cellStyle,
            text: buildIndexDigitProbeText(col, rowCount),
          });
        }
      },
    );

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
