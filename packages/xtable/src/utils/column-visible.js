import { getPropValue } from '@claritynexus/shared';
import { getColumnLocator } from './column-tree';

/**
 * 读取并求值列的 v-if 或 vIf 配置，仅显式 false 隐藏列
 * @param {object} column - 列配置
 * @returns {boolean} 是否显示该列
 */
export function isColumnVisible(column) {
  const { vIf: alias = true, 'v-if': flag = alias } = column ?? {};

  return getPropValue(flag) !== false;
}

/**
 * 按列定位字段递归应用可见性覆盖，不修改原始列配置
 * @param {Array<object>} columns - 原始列树
 * @param {Record<string, boolean|Function>} overrides - 列定位字段到可见性配置的映射
 * @returns {Array<object>} 应用覆盖后的列树，无覆盖时复用原始数组
 */
export function withVisibility(columns, overrides) {
  if (!columns?.length || !overrides) return columns || [];

  const fields = Object.keys(overrides);

  if (!fields.length) return columns;

  return columns.map((column) => {
    const field = getColumnLocator(column);

    const covered =
      field != null && Object.prototype.hasOwnProperty.call(overrides, field);

    const next = covered ? { ...column, 'v-if': overrides[field] } : column;

    if (!column?.children?.length) return next;

    return { ...next, children: withVisibility(column.children, overrides) };
  });
}

/**
 * 递归过滤隐藏列及没有可见子列的分组列
 * @param {Array<object>} columns - 待过滤的列树
 * @returns {Array<object>} 可见列树
 */
export function filterVisibleColumns(columns) {
  /**
   * 保留可见叶子列，或复制仍有可见子列的分组节点
   * @param {object} column - 待检查的列节点
   * @returns {object|null} 可见节点，保留原列字段，隐藏或空分组时返回 null
   */
  function take(column) {
    if (!isColumnVisible(column)) return null;

    if (!column?.children?.length) return column;

    const children = filterVisibleColumns(column.children);

    if (!children.length) return null;

    return { ...column, children };
  }

  if (!columns?.length) return [];

  const visible = [];

  for (let index = 0; index < columns.length; index += 1) {
    const node = take(columns[index]);

    if (node) visible.push(node);
  }

  return visible;
}
