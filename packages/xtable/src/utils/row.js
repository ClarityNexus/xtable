import {
  ensureRowInternalId,
  isGroupRow,
  isGroupFooter,
  getGroupKey,
} from '@claritynexus/shared';
import { isValueEqual } from './is';

/**
 * 将有效像素行高合入对象形式的自定义样式，无行高时保持原样式
 * @param {number} height - 可选的调整行高
 * @param {*} customRowStyle - 用户行样式
 * @returns {*} 合并后的样式对象或原样式
 */
export function rowStyleWithHeight(height, customRowStyle) {
  if (!height) return customRowStyle;

  const base =
    customRowStyle && typeof customRowStyle === 'object' ? customRowStyle : {};

  return { ...base, height: `${height}px` };
}

/**
 * 按点分路径读取嵌套对象字段，中间节点不可访问时返回 undefined
 * @param {object} obj - 待读取对象
 * @param {string} path - 点分字段路径
 * @returns {*} 路径对应的值
 */
export function getNestedValue(obj, path) {
  if (!path.includes('.')) {
    return obj != null && typeof obj === 'object' ? obj[path] : undefined;
  }

  let current = obj;

  const keys = path.split('.');

  for (let i = 0; i < keys.length; i += 1) {
    if (current == null || typeof current !== 'object') return undefined;

    current = current[keys[i]];
  }

  return current;
}

/**
 * 读取分组键或配置行键，缺失时生成旁路内部标识
 *（表级 `editable: 'ALL'` 由 props 判定，不再污染行字段）
 * @param {object} row - 当前行，缺失时返回空字符串
 * @param {string|((row: object) => string|number)} rowKey - 行键路径或读取函数
 * @returns {string} 规范化的行标识
 */
export function getRowId(row, rowKey) {
  if (!row) return '';

  if (isGroupRow(row) || isGroupFooter(row)) {
    const groupKey = getGroupKey(row);

    if (groupKey != null && groupKey !== '') return String(groupKey);
  }

  // 未配置或历史占位 `$v_id` 时使用旁路内部 id（不写回行字段）
  if (rowKey == null || rowKey === '' || rowKey === '$v_id') {
    return ensureRowInternalId(row);
  }

  let rid;

  if (typeof rowKey === 'function') {
    rid = rowKey(row);
  } else if (typeof rowKey === 'string' && !rowKey.includes('.')) {
    rid = row[rowKey];
  } else {
    rid = getNestedValue(row, `${rowKey}`);
  }

  if (rid !== undefined && rid !== null && rid !== '') return String(rid);

  return ensureRowInternalId(row);
}

/**
 * 将行键读取统一委托给行标识生成逻辑
 * @param {object} row - 当前行
 * @param {string|((row: object) => string|number)} rowKey - 行键路径或读取函数
 * @returns {string} 规范化行标识
 */
export function toRowKeyString(row, rowKey) {
  return getRowId(row, rowKey);
}

/**
 * 比较目标行的所有非编辑状态字段，使用单元格内容等价规则
 * @param {object} target - 目标行
 * @param {object} source - 对照行
 * @returns {boolean} 目标行的业务字段是否均与对照行等价
 */
export function isSameRowContent(target, source) {
  return Object.keys(target).every((key) =>
    isValueEqual(target[key], source[key]),
  );
}

/**
 * 按规范化行标识判断两行是否表示同一条记录
 * @param {object} target - 目标行
 * @param {object} source - 对照行
 * @param {string|((row: object) => string|number)} rowKey - 行键路径或读取函数
 * @returns {boolean} 两行标识是否相同
 */
export function isSameRowByKey(target, source, rowKey) {
  return getRowId(target, rowKey) === getRowId(source, rowKey);
}

/** 校验错误键分隔符（避免 prop / rowId 中的 `-` 造成误切） */
export const ERROR_KEY_SEP = '\u001f';

/**
 * 组合行标识与列字段，生成单元格校验错误的索引键
 * @param {object} row - 当前行
 * @param {string|((row: object) => string|number)} rowKey - 行键路径或读取函数
 * @param {string} prop - 列字段名
 * @returns {string} 校验错误索引键
 */
export function resolveErrorKey(row, rowKey, prop) {
  return `${getRowId(row, rowKey)}${ERROR_KEY_SEP}${prop}`;
}

/**
 * 从校验错误键解析行标识前缀
 * @param {string} key - `${rowId}${ERROR_KEY_SEP}${prop}`
 * @returns {string|null} 行标识，无法解析时为 null
 */
export function readErrorKeyRowId(key) {
  if (key == null || key === '') return null;

  const sep = key.indexOf(ERROR_KEY_SEP);

  if (sep > 0) return key.slice(0, sep);

  // 兼容历史 `-` 分隔键：仅当 prop 不含 `-` 时可靠
  const legacy = key.lastIndexOf('-');

  if (legacy <= 0) return null;

  return key.slice(0, legacy);
}

/**
 * 解析对外回调使用的数据视图零基索引（虚滚下优先 dataIndex）
 * @param {number} rowIndex - 窗口内渲染行索引
 * @param {number|null|undefined} dataIndex - 完整数据视图索引
 * @returns {number} 对外暴露的行索引
 */
export function effectiveDataIndex(rowIndex, dataIndex) {
  return dataIndex != null ? dataIndex : rowIndex;
}
