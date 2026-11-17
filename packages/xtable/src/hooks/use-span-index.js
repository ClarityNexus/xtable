import { computed } from 'vue';
import { createSpanIndex, warnSpanIndexCost } from '../utils/span';

export {
  SPAN_INDEX_WARN_CELLS,
  warnSpanIndexCost,
  resetSpanIndexCostWarn,
} from '../utils/span';

/**
 * 缓存主表体与冻结副本共享的当前页合并索引
 *
 * 代价（刻意保留，勿在无夹具时改成「视窗增量」并宣称加速）：
 * - 任一带 `spanMethod` / 列级 rowSpan|colSpan 时，每次 `rowEpoch` 或页行/列引用变化都会
 * 对**整页** `createSpanIndex`（约 O(pageRows × leafCols)），不只当前虚滚视窗。
 * - 就地编辑只 bump `rowEpoch` 时同样整页重建，因 `spanMethod` 可读单元格值。
 * - 无合并规则时返回 null，零开销。
 * - 开发环境在超过 `utils/span` 的 `SPAN_INDEX_WARN_CELLS` 阈值时 `console.warn` 一次（见 {@link warnSpanIndexCost}）。
 * @param {object} options - 行列、规则和修订依赖
 * @param {{ spanMethod?: Function }} options.props - 表格属性（含 spanMethod）
 * @param {import('vue').Ref<Array<object>>} options.rows - 当前页展示行
 * @param {import('vue').Ref<Array<object>>} options.columns - 完整叶子列
 * @param {import('vue').Ref<number>} options.rowEpoch - 行字段修订代数
 * @param {(row: object) => boolean} [options.isExpanded] - 是否存在独立展开内容行
 * @returns {import('vue').ComputedRef<{
 *   hidden: Set<number>,
 *   query: (start: number, end: number) => Array<object>,
 *   epoch: number
 * }|null>} 稀疏合并索引；`epoch` 绑定行修订以触发重建
 */
export function useSpanIndex({ props, rows, columns, rowEpoch, isExpanded }) {
  // --- 派生 ---
  return computed(() => {
    const cols = columns.value;

    // 先判定合并规则，避免无合并时订阅 rowEpoch 导致就地编辑白跑
    if (
      !props.spanMethod &&
      !cols.some((col) => col.rowSpan != null || col.colSpan != null)
    )
      return null;

    const epoch = rowEpoch.value;

    const pageRows = rows.value;

    warnSpanIndexCost(pageRows.length, cols.length);

    // 挂上 epoch，使就地字段修订（仅 bump rowEpoch）也会重建索引
    return {
      ...createSpanIndex(pageRows, cols, props.spanMethod, isExpanded),
      epoch,
    };
  });
}
