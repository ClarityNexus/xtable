import { getRowLevel } from '@claritynexus/shared';
import { getRowId, effectiveDataIndex } from '../utils/row';
import ExpandIcon from './expand-icon';

// --- 方法 ---
/**
 * 为具有已加载或待懒加载子行的节点渲染树形展开按钮
 * @param {{
 *   childrenKey: import('vue').ComputedRef<string>,
 *   hasChildrenKey: import('vue').ComputedRef<string>,
 *   expandedKeysSet: import('vue').ComputedRef<Set<string|number>>,
 *   loadingRowKeys?: import('vue').ShallowRef<Set<string>>,
 *   props: {
 *     rowKey: string|Function,
 *     renderExpandIcon?: Function
 *   },
 *   onExpandChange: Function
 * }} ctx - 树字段、展开加载状态与操作上下文
 * @param {object} row - 当前树形行
 * @returns {import('vue').VNode|null} 展开按钮，无子行时返回 null
 */
function renderTreeIcon(ctx, row) {
  const hasChildren =
    (Array.isArray(row[ctx.expand.childrenKey.value]) &&
      row[ctx.expand.childrenKey.value].length > 0) ||
    row[ctx.expand.hasChildrenKey.value] === true;

  if (!hasChildren) return null;

  const key = getRowId(row, ctx.shell.props.rowKey);

  const isExpanded = ctx.expand.expandedKeysSet.value.has(key);

  const isLoading = ctx.expand.loadingRowKeys?.value?.has(key) ?? false;

  return (
    <ExpandIcon
      expanded={isExpanded}
      loading={isLoading}
      row={row}
      renderExpandIcon={ctx.shell.props.renderExpandIcon}
      onToggle={ctx.expand.onExpandChange}
    />
  );
}

/**
 * 仅在树形模式的首个数据列渲染层级缩进和展开按钮
 * @param {{
 *   isTreeMode: import('vue').ComputedRef<boolean>,
 *   firstDataColumnIndex: import('vue').ComputedRef<number>,
 *   childrenKey: import('vue').ComputedRef<string>,
 *   hasChildrenKey: import('vue').ComputedRef<string>,
 *   expandedKeysSet: import('vue').ComputedRef<Set<string|number>>,
 *   loadingRowKeys?: import('vue').ShallowRef<Set<string>>,
 *   props: {
 *     indent: number,
 *     rowKey: string|Function,
 *     renderExpandIcon?: Function
 *   },
 *   onExpandChange: Function
 * }} ctx - 树形装饰、字段及展开加载状态上下文
 * @param {object} row - 当前行业务字段，树层级经 row-meta helpers 读取
 * @param {number} effectiveColumnIndex - 当前列的有效索引
 * @returns {{
 *   indentSpan: import('vue').VNode|null,
 *   treeIcon: import('vue').VNode|null
 * }} 缩进节点与树形展开节点
 */
export function renderTreeDecoration(ctx, row, effectiveColumnIndex) {
  if (!ctx.expand.isTreeMode.value) return { indentSpan: null, treeIcon: null };

  const isFirstDataCol =
    effectiveColumnIndex === ctx.layout.firstDataColumnIndex.value;

  if (!isFirstDataCol) return { indentSpan: null, treeIcon: null };

  const rowLevel = getRowLevel(row);

  const indentSpan =
    rowLevel > 0 ? (
      <span
        class="clarity-xtable--indent"
        style={{ width: `${rowLevel * ctx.shell.props.indent}px` }}
      />
    ) : null;

  return { indentSpan, treeIcon: renderTreeIcon(ctx, row) };
}

/**
 * 通过列级或表格级展开许可后，渲染展开列的状态按钮
 * @param {{
 *   ctx: {
 *     props: {
 *       expandable?: Function,
 *       rowKey: string|Function,
 *       renderExpandIcon?: Function
 *     },
 *     expandedKeysSet: import('vue').Ref<Set<string|number>>,
 *     loadingRowKeys?: import('vue').ShallowRef<Set<string>>,
 *     onExpandChange: Function
 *   },
 *   row: object,
 *   column: {
 *     expandable?: Function,
 *     [key: string]: unknown
 *   },
 *   rowIndex: number,
 *   dataIndex: number
 * }} options - 表体上下文、当前行列与数据索引
 * @param {{
 *   props: {
 *     expandable?: Function,
 *     rowKey: string|Function,
 *     renderExpandIcon?: Function
 *   },
 *   expandedKeysSet: import('vue').Ref<Set<string|number>>,
 *   loadingRowKeys?: import('vue').ShallowRef<Set<string>>,
 *   onExpandChange: Function
 * }} options.ctx - 展开状态、加载状态与切换操作上下文
 * @param {{
 *   expandable?: Function,
 *   [key: string]: unknown
 * }} options.column - 展开许可与透传列配置
 * @returns {import('vue').VNode|null} 展开按钮，不允许展开时返回 null
 */
export function renderExpandCell({ ctx, row, column, rowIndex, dataIndex }) {
  // 优先级：列级 expandable → 表级 rowExpandable → 表级 expandable
  const expandableFn =
    column.expandable ??
    ctx.shell.props.rowExpandable ??
    ctx.shell.props.expandable;

  const effectiveRowIndex = effectiveDataIndex(rowIndex, dataIndex);

  if (typeof expandableFn === 'function') {
    if (!expandableFn(row, effectiveRowIndex)) return null;
  }

  const key = getRowId(row, ctx.shell.props.rowKey);

  const isExpanded = ctx.expand.expandedKeysSet.value.has(key);

  const isLoading = ctx.expand.loadingRowKeys?.value?.has(key) ?? false;

  return (
    <ExpandIcon
      expanded={isExpanded}
      loading={isLoading}
      row={row}
      renderExpandIcon={ctx.shell.props.renderExpandIcon}
      onToggle={ctx.expand.onExpandChange}
    />
  );
}
