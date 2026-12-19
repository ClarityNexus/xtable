import {
  SPECIAL_TYPE_KEYS,
  getColumnKey,
  getStyle,
  isGroupRow,
  isGroupFooter,
} from '@claritynexus/shared';
import { contentWidth, fitWidths } from '../utils/column-autosize';
import {
  getColumnRenderWidth,
  resolveColumnWidthBounds,
} from '../utils/column-width';
import {
  AUTO_WIDTH_FALLBACK_MAX,
  DEFAULT_MEASURE_FONT,
  TEXT_SAMPLE_ROW_LIMIT,
} from '../constants/column';
import { measureColumnWidths } from '../utils/column-measure';

/**
 * 读取表格的计算字体，DOM 不可用时使用默认测量字体
 * @param {import('vue').Ref} tableElRef - 表格根元素引用
 * @returns {string} 用于文本测量的 CSS 字体描述
 */
function tableFont(tableElRef) {
  const el = tableElRef.value;

  if (!el || typeof getComputedStyle !== 'function') {
    return DEFAULT_MEASURE_FONT;
  }

  const style = getStyle(el, ['fontWeight', 'fontSize', 'fontFamily']);

  return `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
}

/**
 * 收集列标题和前若干行中的非数组数据文本，跳过分组行
 * @param {object} column - 列配置
 * @param {Array<object>} rows - 当前分页数据
 * @returns {Array<string>} 用于内容宽度测量的文本样本
 */
function columnTexts(column, rows) {
  const texts = [column.label || column.prop || ''];

  const limit = Math.min(rows.length, TEXT_SAMPLE_ROW_LIMIT);

  for (let i = 0; i < limit; i += 1) {
    const row = rows[i];

    const value = row?.[column.prop];

    if (
      column.prop &&
      !isGroupRow(row) &&
      !isGroupFooter(row) &&
      value != null &&
      !Array.isArray(value)
    ) {
      texts.push(String(value));
    }
  }

  return texts;
}

/**
 * 创建按渲染内容自动列宽和按容器分配列宽的操作（非 setup hook，可在 expose/API 层调用）
 * @param {object} options - 表格元素、分页数据、叶子列与列宽更新能力
 * @param {object} options.props - 表格渲染属性
 * @param {import('vue').Ref<HTMLElement|null>} options.tableElRef - 表格根节点引用
 * @param {import('vue').Ref<HTMLElement|null>} options.bodyWrapperRef - 表体容器引用
 * @param {import('vue').Ref<Array<object>>} options.pagedData - 分页数据
 * @param {import('vue').Ref<Array<object>>} options.allLeafColumns - 全部叶子列
 * @param {(key: string) => (number|undefined)} options.getLayoutWidth - 布局宽度查询函数
 * @param {(key: string, width: number) => void} options.commitColumnWidth - 提交列宽的函数
 * @returns {{
 *   autoSizeColumn: (fieldOrColumn: string|object) => void,
 *   autoSizeAllColumns: () => void,
 *   sizeColumnsToFit: () => void
 * }} 单列、全列自动宽度与容器适配接口
 */
export function createColumnFit({
  props,
  tableElRef,
  bodyWrapperRef,
  pagedData,
  allLeafColumns,
  getLayoutWidth,
  commitColumnWidth,
}) {
  // --- 方法 ---
  /**
   * 优先测量渲染单元格，无可测量 DOM 时回退到数据文本
   * @param {string|object} fieldOrColumn - 列标识或列配置对象
   */
  function autoSizeColumn(fieldOrColumn) {
    const cols = allLeafColumns.value || [];

    const index =
      typeof fieldOrColumn === 'object'
        ? cols.findIndex(
            (item) =>
              item === fieldOrColumn ||
              getColumnKey(item) === getColumnKey(fieldOrColumn),
          )
        : cols.findIndex(
            (item, itemIndex) =>
              getColumnKey(item, itemIndex) === fieldOrColumn,
          );

    const column = cols[index];

    if (index < 0 || !column) return;

    const key = getColumnKey(column, index);

    const root = tableElRef.value;

    const measured = root
      ? measureColumnWidths(root, [column], pagedData.value?.length || 0, {
          treeIndex: props?.treeIndex,
          rows: pagedData.value,
        })[key]
      : undefined;

    if (measured != null) {
      commitColumnWidth(key, measured);

      return;
    }

    if (SPECIAL_TYPE_KEYS.has(column.type)) return;

    const { min, max } = resolveColumnWidthBounds(column, {
      fallbackMax: AUTO_WIDTH_FALLBACK_MAX,
    });

    commitColumnWidth(
      key,
      contentWidth(columnTexts(column, pagedData.value || []), {
        min,
        max,
        font: tableFont(tableElRef),
      }),
    );
  }

  /**
   * 为所有非特殊叶子列执行内容宽度测量与更新
   */
  function autoSizeAllColumns() {
    const columns = (allLeafColumns.value || []).filter(
      (column) => !SPECIAL_TYPE_KEYS.has(column.type),
    );

    if (!columns.length) return;

    const root = tableElRef.value;

    const rows = pagedData.value || [];

    const measured = root
      ? measureColumnWidths(root, columns, rows.length, {
          treeIndex: props?.treeIndex,
          rows,
        })
      : {};

    const font = tableFont(tableElRef);

    columns.forEach((column, index) => {
      const key = getColumnKey(column, index);

      const { min, max } = resolveColumnWidthBounds(column, {
        fallbackMax: AUTO_WIDTH_FALLBACK_MAX,
      });

      commitColumnWidth(
        key,
        measured[key] ??
          contentWidth(columnTexts(column, rows), { min, max, font }),
      );
    });
  }

  /**
   * 保留特殊列宽度，将数据列在边界内分配到表体容器宽度
   */
  function sizeColumnsToFit() {
    const target = bodyWrapperRef.value?.clientWidth;

    const cols = allLeafColumns.value || [];

    if (!target || !cols.length) return;

    const widths = cols.map((column, index) =>
      getColumnRenderWidth(column, getColumnKey(column, index), getLayoutWidth),
    );

    const bounds = cols.map((column) =>
      resolveColumnWidthBounds(column, { fallbackMax: target }),
    );

    const min = bounds.map((bound) => bound.min);

    const max = bounds.map((bound) => bound.max);

    const flex = cols.map((column) => !SPECIAL_TYPE_KEYS.has(column.type));

    const fitted = fitWidths(widths, target, { min, max, flex });

    for (let index = 0; index < cols.length; index += 1) {
      if (flex[index]) {
        commitColumnWidth(getColumnKey(cols[index], index), fitted[index]);
      }
    }
  }

  return { autoSizeColumn, autoSizeAllColumns, sizeColumnsToFit };
}
