import { isGroupRow, isGroupFooter } from '@claritynexus/shared';
import { getRowId } from './row';

/**
 * 读取权威视图行；仅接受带 `.value` 的 ref/computed
 * @param {import('vue').Ref<Array<object>>|import('vue').ComputedRef<Array<object>>|null|undefined} viewRows - 视图行引用
 * @returns {Array<object>|null} 视图行；未注入时为 null
 */
export function readValidateViewRows(viewRows) {
  if (viewRows == null || typeof viewRows !== 'object') return null;

  if (!('value' in viewRows)) return null;

  return viewRows.value || [];
}

/**
 * 无 viewRows 时的树回退：筛选根行下的源序全部后代
 * @param {object} options - 行解析依赖
 * @param {Array<object>} options.filtered - 筛选根行
 * @param {object} options.props - 表格属性（含 rowKey）
 * @param {{
 *   index?: import('vue').Ref<{
 *     flatRows: Array<object>,
 *     rootSpans: Map<string, { start: number, end: number }>
 *   }>
 * }|null|undefined} options.rowIndex - 树平铺索引
 * @returns {Array<object>} 平铺校验行
 */
export function expandFilteredRootsToFlat({ filtered, props, rowIndex }) {
  const bag = rowIndex?.index?.value;

  const flat = bag?.flatRows;

  const spans = bag?.rootSpans;

  if (!flat || !spans) return filtered;

  const out = [];

  for (let i = 0; i < filtered.length; i += 1) {
    const span = spans.get(getRowId(filtered[i], props.rowKey));

    if (!span) {
      out.push(filtered[i]);
    } else {
      for (let j = span.start; j < span.end; j += 1) out.push(flat[j]);
    }
  }

  return out;
}

/**
 * 获取当前校验范围：优先权威视图行；排除分组空壳；指定行不在视图时并入
 * @param {object} options - 行解析依赖
 * @param {Record<string, *>} options.props - 表格属性
 * @param {import('vue').Ref<Array<object>>} options.filteredData - 筛选结果
 * @param {import('vue').Ref<Array<object>>|null|undefined} options.viewRows - 权威视图行
 * @param {object|null|undefined} options.rowIndex - 树索引
 * @param {object} [options.focusRow] - 指定校验行
 * @returns {Array<object>} 待校验的平铺行数据
 */
export function resolveValidatorRows({
  props,
  filteredData,
  viewRows,
  rowIndex,
  focusRow,
}) {
  const viewed = readValidateViewRows(viewRows);

  let rows;

  if (viewed) {
    rows = viewed;
  } else if (props.treeProps) {
    rows = expandFilteredRootsToFlat({
      filtered: filteredData.value || [],
      props,
      rowIndex,
    });
  } else {
    rows = filteredData.value || [];
  }

  rows = rows.filter((entry) => !isGroupRow(entry) && !isGroupFooter(entry));

  if (!focusRow) return rows;

  const { rowKey } = props;

  const id = getRowId(focusRow, rowKey);

  if (rows.some((entry) => getRowId(entry, rowKey) === id)) return rows;

  if (isGroupRow(focusRow) || isGroupFooter(focusRow)) return rows;

  return rows.concat(focusRow);
}
