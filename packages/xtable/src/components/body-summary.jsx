import { isVNode, computed } from 'vue';
import { Typography } from '@claritynexus/shared';
import { FIXED_DIR, IS_FIXED } from '../constants/column';
import { reduceAggregate } from '../utils/aggregate';
import {
  composeBodyCellClass,
  resolveCellBaseStyle,
} from '../utils/cell-attrs';
import { gridRowAttrs, gridCellAttrs, ariaColIndex } from '../utils/grid-aria';
import { pickLayout } from '../utils/body-ctx';
import { useInjectedBodyCtx } from '../hooks/use-injected-body-ctx';

// --- 方法 ---
/**
 * 归一自定义汇总为多行结果，未提供时按各列聚合规则生成一行汇总
 * @param {{
 *   viewportLeafColumns: import('vue').ComputedRef<Array<{
 *     prop?: string,
 *     aggregate?: string|Function,
 *     [key: string]: unknown
 *   }>>,
 *   props: {
 *     summaryMethod?: Function,
 *     sumText?: string
 *   }
 * }} ctx - 汇总列、汇总方法与默认标题配置
 * @param {Array<object>} data - 参与汇总的数据行
 * @returns {Array<Array<unknown>>|null} 汇总行列表，无数据或无有效自定义结果时为 null，自定义汇总保留回调值
 */
function computeSummaryRows(ctx, data) {
  if (data.length === 0) return null;

  const fullCols = ctx.layout.viewportLeafColumns.value;

  if (ctx.shell.props.summaryMethod) {
    // 列配置用 prop；这里补齐 property 别名
    const columns = fullCols.map((col) =>
      col.property != null || col.prop == null
        ? col
        : { ...col, property: col.prop },
    );

    const result = ctx.shell.props.summaryMethod({ columns, data });

    if (!result || !Array.isArray(result)) return null;

    return Array.isArray(result[0]) ? result : [result];
  }

  const sumText = ctx.shell.props.sumText ?? 'Sum';

  return [
    fullCols.map((col, index) => {
      if (!col.aggregate || !col.prop) return index === 0 ? sumText : '';

      const value = reduceAggregate(col.aggregate, data, col.prop);

      if (value == null) return '';

      return String(value);
    }),
  ];
}

/**
 * 合并汇总单元格的宽度、固定定位、阴影与对齐类名
 * @param {{
 *   getLayoutWidth: Function,
 *   fixedOffsets: import('vue').ComputedRef<{
 *     leftMap: Record<string, number>,
 *     rightMap: Record<string, number>,
 *     rightmostLeftFixedKey: string|null,
 *     leftmostRightFixedKey: string|null
 *   }>,
 *   cellShadowMap: import('vue').Ref<Map<string, string|false>>
 * }} ctx - 列宽、固定偏移与阴影缓存上下文
 * @param {{
 *   col: object,
 *   columnKey: *,
 *   isFixed: boolean,
 *   fixedDir: string|null,
 *   zIndex: number,
 *   baseClass: string
 * }} options - 列信息、固定定位与基础类名
 * @param {object} options.col - 汇总列配置
 * @param {*} options.columnKey - 列标识
 * @param {boolean} options.isFixed - 是否固定列
 * @param {string|null} options.fixedDir - 固定方向
 * @param {number} options.zIndex - 单元格堆叠层级
 * @param {string} options.baseClass - 基础单元格类名
 * @returns {{
 *   cls: string,
 *   style: import('vue').CSSProperties
 * }} 汇总单元格的类名与样式
 */
function resolveFixedCellBaseClassAndStyle(
  ctx,
  { col, columnKey, isFixed, fixedDir, zIndex, baseClass },
) {
  const baseStyle = resolveCellBaseStyle({
    col,
    columnKey,
    getLayoutWidth: ctx.layout.getLayoutWidth,
    isFixed,
    fixedDir,
    zIndex,
    fixedOffsets: ctx.layout.fixedOffsets,
  });

  const shadowClass = ctx.layout.cellShadowMap.value.get(columnKey) || false;

  return {
    cls: composeBodyCellClass(baseClass, {
      align: col.align,
      isFixed,
      fixedDir,
      shadowClass,
    }),
    style: baseStyle,
  };
}

/**
 * 保留汇总 VNode，普通值按省略配置渲染文本或测量组件
 * @param {*} value - 汇总值
 * @param {{
 *   ellipsis: false|object,
 *   stopPropagation: false,
 *   disabled?: boolean,
 *   tooltipFormatter?: Function
 * }|null|undefined} ellipsisPropsObj - 省略与提示配置，未命中缓存时为 undefined
 * @returns {import('vue').VNode} 汇总内容节点
 */
function renderSummaryContent(value, ellipsisPropsObj) {
  if (isVNode(value)) return value;

  if (!ellipsisPropsObj) return <span>{value}</span>;

  const { tooltipFormatter: _, ...ellipsisTextProps } = ellipsisPropsObj;

  return (
    <Typography
      {...ellipsisTextProps}
      content={String(value)}
    />
  );
}

/**
 * 渲染汇总单元格，并合入宽度缓存、固定列样式与列位置属性
 * @param {{
 *   columnKeys: import('vue').ComputedRef<Array<string>>,
 *   getLayoutWidth: Function,
 *   fixedOffsets: import('vue').Ref<{
 *     leftMap: Record<string, number>,
 *     rightMap: Record<string, number>,
 *     rightmostLeftFixedKey: string|null,
 *     leftmostRightFixedKey: string|null
 *   }>,
 *   cellShadowMap: import('vue').Ref<Map<string, string|false>>
 * }} ctx - 列标识、宽度与固定定位上下文
 * @param {{
 *   align?: string,
 *   width?: number|string,
 *   minWidth?: number|string,
 *   [key: string]: unknown
 * }} col - 汇总列配置，Symbol 元数据保存有效索引与固定状态
 * @param {number} columnIndex - 列索引
 * @param {{
 *   sums: Array<unknown>,
 *   widthCache: Map<string, {
 *     width?: string,
 *     minWidth?: string
 *   }>,
 *   ellipsisCache: Map<string, {
 *     ellipsis: false|object,
 *     stopPropagation: false,
 *     disabled?: boolean,
 *     tooltipFormatter?: Function
 *   }|null>
 * }} options - 汇总值、宽度与省略缓存
 * @param {Array<unknown>} options.sums - 当前汇总行的各列值
 * @param {Map<string, {
 *   width?: string,
 *   minWidth?: string
 * }>} options.widthCache - 列宽样式缓存
 * @param {Map<string, {
 *   ellipsis: false|object,
 *   stopPropagation: false,
 *   disabled?: boolean,
 *   tooltipFormatter?: Function
 * }|null>} options.ellipsisCache - 列省略与提示属性缓存
 * @returns {import('vue').VNode} 汇总单元格节点
 */
function renderSummaryCell(
  ctx,
  col,
  columnIndex,
  { sums, widthCache, ellipsisCache },
) {
  const columnKey = ctx.layout.columnKeys.value[columnIndex];

  const { cls, style: baseStyle } = resolveFixedCellBaseClassAndStyle(ctx, {
    col,
    columnKey,
    isFixed: col[IS_FIXED] ?? false,
    fixedDir: col[FIXED_DIR],
    zIndex: 3,
    baseClass: 'clarity-xtable--body-cell clarity-xtable--body-cell-summary',
  });

  const style = { ...widthCache.get(columnKey), ...baseStyle };

  return (
    <td
      key={columnKey}
      class={cls}
      style={style}
      {...gridCellAttrs({ columnIndex: ariaColIndex(col) })}
    >
      <div class="clarity-xtable--cell-content">
        {renderSummaryContent(sums[columnIndex], ellipsisCache.get(columnKey))}
      </div>
    </td>
  );
}

export default {
  name: 'BodySummary',
  inheritAttrs: false,
  props: {
    /**
     * 参与汇总的业务行，字段由调用方数据模型及聚合列决定
     * @type {Array<object>}
     */
    data: { type: Array, required: true },
    /** 汇总行的顶部或底部位置，用于状态类名 */
    placement: { type: String, required: true },
  },
  setup(props) {
    const ctx = useInjectedBodyCtx();

    const layout = pickLayout(ctx);

    // --- 派生 ---
    // 缓存聚合结果：父级重渲染（滚动/hover）时不重复 O(n×cols) 扫表
    const summaryRows = computed(() => computeSummaryRows(ctx, props.data));

    return () => {
      const rows = summaryRows.value;

      if (!rows) return null;

      const widthCache = layout.summaryWidthStyleCache.value;

      const ellipsisCache = layout.bodyEllipsisPropsCache.value;

      const fullCols = layout.viewportLeafColumns.value;

      return rows.map((sums, rowIdx) => (
        <tr
          key={`summary:${props.placement}:${rowIdx}`}
          class={[
            'clarity-xtable--row',
            'clarity-xtable--row-summary',
            `clarity-xtable--row-summary-${props.placement}`,
          ]}
          {...gridRowAttrs({
            rowIndex:
              (ctx.shell.props.showHeader === false
                ? 0
                : layout.headerRenderRows.value.length) +
              ctx.shell.pagedData.value.length +
              rowIdx +
              1,
          })}
        >
          {fullCols.map((col, columnIndex) =>
            renderSummaryCell(ctx, col, columnIndex, {
              sums,
              widthCache,
              ellipsisCache,
            }),
          )}
        </tr>
      ));
    };
  },
};
