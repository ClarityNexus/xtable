import { computed } from 'vue';
import { COLUMN_INDEX, resolveLabelText } from '@claritynexus/shared';
import { VIRTUAL_SPACER } from '../constants/column';
import { resolveEllipsisProps } from '../utils/cell';
import { readColumnKey } from '../utils/column-tree';
import { getCellWidthStyle } from '../utils/column-width';

/**
 * 读取对象形式标题的提示开关，未覆盖时使用表格默认值
 * @param {object} col - 列配置
 * @param {boolean} tableShowOverflowTooltip - 表格提示开关
 * @returns {boolean} 标题实际使用的溢出提示开关
 */
function resolveLabelShowOverflowTooltip(col, tableShowOverflowTooltip) {
  const { label } = col;

  if (label == null || typeof label !== 'object' || typeof label === 'function')
    return tableShowOverflowTooltip;

  if ('showOverflowTooltip' in label) return !!label.showOverflowTooltip;

  return tableShowOverflowTooltip;
}

/**
 * 缓存列标题、省略配置和汇总宽度样式，供表头、表体与汇总共享
 * @param {object} options - 表格属性、叶子列、表头结构与列宽读取能力
 * @param {object} options.props - 表格属性
 * @param {import('vue').Ref<Array<object>>} options.allLeafColumns - 全部叶子列
 * @param {import('vue').Ref<Array<Array<{
 *   col: object,
 *   rowspan: number,
 *   colspan: number,
 *   level: number
 * }>>>} options.headerRows - 多级表头结构，列配置保留扩展字段
 * @param {(key: string) => (number|undefined)} options.getLayoutWidth - 布局宽度读取函数
 * @returns {{
 *   firstDataColumnIndex: import('vue').ComputedRef<number>,
 *   labelTextCache: import('vue').ComputedRef<Map<string, string>>,
 *   headerEllipsisPropsCache: import('vue').ComputedRef<Map<string, {
 *     ellipsis: false|{
 *       rows: number,
 *       suffixCount: number,
 *       placement?: import('@popperjs/core').Placement,
 *       popperClass?: string,
 *       effect?: string,
 *       popperOptions?: Partial<import('@popperjs/core').Options>
 *     },
 *     stopPropagation: false,
 *     disabled?: boolean,
 *     tooltipFormatter?: Function
 *   }>>,
 *   bodyEllipsisPropsCache: import('vue').ComputedRef<Map<string, {
 *     ellipsis: false|{
 *       rows: number,
 *       suffixCount: number,
 *       placement?: import('@popperjs/core').Placement,
 *       popperClass?: string,
 *       effect?: string,
 *       popperOptions?: Partial<import('@popperjs/core').Options>
 *     },
 *     stopPropagation: false,
 *     disabled?: boolean,
 *     tooltipFormatter?: Function
 *   }|null>>,
 *   summaryWidthStyleCache: import('vue').ComputedRef<Map<string, {
 *     width?: string,
 *     minWidth?: string
 *   }>>
 * }} 首个数据列索引与各类响应式列缓存，省略对象保留列级扩展选项
 */
export function useColumnCache({
  props,
  allLeafColumns,
  headerRows,
  getLayoutWidth,
}) {
  // --- 方法 ---
  /**
   * 单遍遍历全部叶子列，生成不依赖布局宽度的省略配置缓存
   * @returns {{
   *   headerEllipsis: Map<string, object>,
   *   bodyEllipsis: Map<string, (object|null)>
   * }} 两份按列键索引的缓存
   */
  function buildLeafColumnCaches() {
    const headerEllipsis = new Map();

    const bodyEllipsis = new Map();

    const cols = allLeafColumns.value;

    for (let i = 0; i < cols.length; i += 1) {
      const col = cols[i];

      const columnKey = readColumnKey(col, i);

      const labelShowOverflowTooltip = resolveLabelShowOverflowTooltip(
        col,
        props.showOverflowTooltip,
      );

      headerEllipsis.set(
        columnKey,
        resolveEllipsisProps(
          {
            ellipsis: col.ellipsis,
            rows: col.rows,
            tooltipFormatter: col.tooltipFormatter,
            showOverflowTooltip: labelShowOverflowTooltip,
          },
          props,
        ),
      );

      const { ellipsis } = col;

      const showOverflowTooltip =
        col.showOverflowTooltip ?? props.showOverflowTooltip;

      const isEllipsis =
        ellipsis === true ||
        (ellipsis && typeof ellipsis === 'object') ||
        showOverflowTooltip;

      bodyEllipsis.set(
        columnKey,
        isEllipsis ? resolveEllipsisProps(col, props) : null,
      );
    }

    return { headerEllipsis, bodyEllipsis };
  }

  // --- 派生 ---
  const firstDataColumnIndex = computed(() => {
    const col = allLeafColumns.value.find((c) => !c.type && !c[VIRTUAL_SPACER]);

    return col ? col[COLUMN_INDEX] : -1;
  });

  const labelTextCache = computed(() => {
    const map = new Map();

    const rows = headerRows?.value;

    if (rows) {
      for (let r = 0; r < rows.length; r += 1) {
        const row = rows[r];

        for (let c = 0; c < row.length; c += 1) {
          const cell = row[c];

          const key = readColumnKey(cell.col);

          if (!map.has(key)) {
            map.set(key, resolveLabelText(cell.col.label));
          }
        }
      }
    }

    return map;
  });

  const leafColumnCaches = computed(buildLeafColumnCaches);

  const headerEllipsisPropsCache = computed(
    () => leafColumnCaches.value.headerEllipsis,
  );

  const bodyEllipsisPropsCache = computed(
    () => leafColumnCaches.value.bodyEllipsis,
  );

  const summaryWidthStyleCache = computed(() => {
    const map = new Map();

    allLeafColumns.value.forEach((col, index) => {
      const columnKey = readColumnKey(col, index);

      map.set(columnKey, getCellWidthStyle({ col, columnKey, getLayoutWidth }));
    });

    return map;
  });

  return {
    firstDataColumnIndex,
    labelTextCache,
    headerEllipsisPropsCache,
    bodyEllipsisPropsCache,
    summaryWidthStyleCache,
  };
}
