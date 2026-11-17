import { isString, isObject } from 'lodash-es';
import { COLUMN_KEY, COLUMN_INDEX } from '../constants/column';
import { getPropValue } from './get';

/**
 * 递归展开分组列并按原顺序收集叶子列
 * @param {Array<object>} cols - 开放的业务列配置列表，children 为同结构分组子列列表
 * @returns {Array<object>} 叶子业务列配置列表，保留输入列的所有字段，不创建或限制业务字段
 */
export function flattenLeafColumns(cols) {
  return cols.flatMap((col) =>
    col.children?.length ? flattenLeafColumns(col.children) : [col],
  );
}

/**
 * 按内部键、显式键和字段优先级获取列键，否则根据类型与索引生成
 * @param {object} col - 列配置
 * @param {*} [col.key] - 显式列键
 * @param {*} [col.prop] - 业务字段标识
 * @param {string} [col.type] - 列类型，用于生成缺省列键
 * @param {Array<object>} [col.children] - 同结构分组子列列表
 * 内部 COLUMN_KEY 与 COLUMN_INDEX Symbol 字段分别保存列键与索引，其他业务字段原样保留。
 * @param {number} [index] - 未设置内部索引时使用的列索引
 * @returns {*} 列的现有标识或生成的字符串键
 */
export function getColumnKey(col, index) {
  if (col[COLUMN_KEY] != null) return col[COLUMN_KEY];

  if (col.key != null) return col.key;

  if (col.prop != null) return col.prop;

  const idx = col[COLUMN_INDEX] ?? index;

  if (col.type != null) return `${col.type}-${idx}`;

  if (col.children) return `group-${idx}`;

  return `col-${idx}`;
}

/**
 * 解析字符串、动态标签或标签配置中的标题值
 * @param {*} label - 标签值或标签配置
 * @returns {*} 标签文本，配置对象的动态标题保持其解析结果
 */
export function resolveLabelText(label) {
  if (isString(label)) return label;

  const raw = getPropValue(label);

  if (isString(raw)) return raw;

  if (isObject(raw)) return getPropValue(raw.title) ?? '';

  return String(raw ?? '');
}

/**
 * 优先解析自定义表头，再回退到列标签与字段名
 * @param {object} col - 列配置
 * @param {*} [col.label] - 静态、动态或含 title 的业务标签配置
 * @param {*} [col.prop] - 业务字段标识，其他列字段由调用方定义
 * @param {((col: object) => unknown)|null} [getHeader] - 同步读取自定义表头，空字符串有效，其他空解析结果回退到列标签或字段名
 * @returns {*} 解析出的表头文本或动态标题值
 */
export function getHeaderText(col, getHeader) {
  if (typeof getHeader === 'function') {
    const custom = getHeader(col);

    if (isString(custom)) return custom;

    const text = resolveLabelText(custom);

    if (text) return text;
  }

  return resolveLabelText(col?.label) || String(col?.prop ?? '');
}
