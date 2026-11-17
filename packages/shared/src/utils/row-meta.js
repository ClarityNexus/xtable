import { toRaw } from 'vue';
import { uniqueId } from 'lodash-es';

/** 行对象旁路元数据（编辑态 / 内部 id / 树层级序号 / 分组），不写入业务行字段 */
const ROW_META = new WeakMap();

/**
 * 旁路表一律挂在原始行上，响应式代理与 raw 共享身份
 * @param {object} row - 行对象或代理
 * @returns {object|null} 原始行；非法输入为 null
 */
function rawRow(row) {
  if (row == null || typeof row !== 'object') return null;

  return toRaw(row);
}

/**
 * 读取旁路表；若曾写在代理上则迁到原始行
 * @param {object} row - 行对象或代理
 * @returns {Record<string, *>|undefined} 旁路表
 */
function readMeta(row) {
  const raw = rawRow(row);

  if (!raw) return undefined;

  let meta = ROW_META.get(raw);

  if (!meta && raw !== row) {
    meta = ROW_META.get(row);

    if (meta) {
      ROW_META.set(raw, meta);
      ROW_META.delete(row);
    }
  }

  return meta;
}

/**
 * 是否为不应进入业务导出 / 行 diff 的内部键
 *（历史 `$v_*`、透视 `__cm_*` / `__vl`）
 * @param {string} key - 属性名
 * @returns {boolean} 是否内部键
 */
export function isInternalRowProp(key) {
  return (
    typeof key === 'string' &&
    (key.startsWith('$v_') || key.startsWith('__cm_') || key === '__vl')
  );
}

/**
 * 读取或创建行旁路元数据
 * @param {object} row - 行对象
 * @returns {Record<string, *>|null} 旁路表；非法行返回 null
 */
function getRowMeta(row) {
  const raw = rawRow(row);

  if (!raw) return null;

  let meta = readMeta(raw);

  if (!meta) {
    meta = Object.create(null);
    ROW_META.set(raw, meta);
  }

  return meta;
}

/**
 * 行替换时迁移旁路表（immutable patch 后身份变更）
 * @param {object} prev - 旧行
 * @param {object} next - 新行
 */
export function transferRowMeta(prev, next) {
  if (!prev || !next || prev === next) return;

  const meta = readMeta(prev);

  const nextRaw = rawRow(next);

  if (!meta || !nextRaw) return;

  ROW_META.set(nextRaw, meta);
}

/** @deprecated 使用 transferRowMeta；保留别名兼容已有调用 */
export const transferRowEditMeta = transferRowMeta;

/**
 * 行是否标记为编辑中
 * @param {object} row - 行对象
 * @returns {boolean} 是否编辑态
 */
export function isRowMarkedEditable(row) {
  if (!row) return false;

  return !!readMeta(row)?.editable;
}

/**
 * 写入行编辑标记到旁路表
 * @param {object} row - 行对象
 * @param {boolean} editable - 是否编辑中
 * @returns {object} 原行
 */
export function setRowMarkedEditable(row, editable) {
  const meta = getRowMeta(row);

  if (!meta) return row;

  meta.editable = !!editable;

  return row;
}

/**
 * 行是否要求保持编辑态
 * @param {object} row - 行对象
 * @returns {boolean} 是否 keep editable
 */
export function isRowKeepEditable(row) {
  if (!row) return false;

  return !!readMeta(row)?.keepEditable;
}

/**
 * 写入 keep-editable 旁路标记
 * @param {object} row - 行对象
 * @param {boolean} keep - 是否保持
 * @returns {object} 原行
 */
export function setRowKeepEditable(row, keep) {
  const meta = getRowMeta(row);

  if (!meta) return row;

  meta.keepEditable = !!keep;

  return row;
}

/**
 * 读取内部行标识
 * @param {object} row - 行对象
 * @returns {string|undefined} 内部 id
 */
export function getRowInternalId(row) {
  if (!row) return undefined;

  const id = readMeta(row)?.id;

  return id != null && id !== '' ? String(id) : undefined;
}

/**
 * 确保行有稳定内部 id
 * @param {object} row - 行对象
 * @returns {string} 内部 id
 */
export function ensureRowInternalId(row) {
  const meta = getRowMeta(row);

  if (!meta) return '';

  const existing = getRowInternalId(row);

  if (existing != null) {
    meta.id = existing;

    return existing;
  }

  // 带前缀，避免与业务 rowKey（常见数字 id: 1/2/3）撞车导致 byKey / Vue key 错乱
  const id = uniqueId('$v_');

  meta.id = id;

  return id;
}

/**
 * 读取树层级
 * @param {object} row - 行对象
 * @returns {number} 层级，默认 0
 */
export function getRowLevel(row) {
  if (!row) return 0;

  const meta = readMeta(row);

  return meta && 'level' in meta ? (meta.level ?? 0) : 0;
}

/**
 * 写入树层级到旁路表
 * @param {object} row - 行对象
 * @param {number} level - 层级
 * @returns {object} 原行
 */
export function setRowLevel(row, level) {
  if (level === 0 && !readMeta(row)) return row;

  const meta = getRowMeta(row);

  if (!meta) return row;

  meta.level = level;

  return row;
}

/**
 * 读取树序号
 * @param {object} row - 行对象
 * @returns {string|number|undefined} 树序号
 */
export function getRowTreeIndex(row) {
  if (!row) return undefined;

  return readMeta(row)?.treeIndex;
}

/**
 * 写入树序号到旁路表
 * @param {object} row - 行对象
 * @param {string|number|undefined} treeIndex - 树序号
 * @returns {object} 原行
 */
export function setRowTreeIndex(row, treeIndex) {
  const meta = getRowMeta(row);

  if (!meta) return row;

  meta.treeIndex = treeIndex;

  return row;
}

/**
 * 是否为分组标题行
 * @param {object} row - 行对象
 * @returns {boolean} 是否分组标题
 */
export function isGroupRow(row) {
  return readMeta(row)?.group === true;
}

/**
 * 是否为分组尾行
 * @param {object} row - 行对象
 * @returns {boolean} 是否分组尾
 */
export function isGroupFooter(row) {
  return !!readMeta(row)?.groupFooter;
}

/**
 * 读取分组键
 * @param {object} row - 行对象
 * @returns {string|undefined} 分组键
 */
export function getGroupKey(row) {
  return readMeta(row)?.groupKey;
}

/**
 * 读取分组字段名
 * @param {object} row - 行对象
 * @returns {string|undefined} 字段名
 */
export function getGroupField(row) {
  return readMeta(row)?.groupField;
}

/**
 * 读取分组值
 * @param {object} row - 行对象
 * @returns {*} 分组值
 */
export function getGroupValue(row) {
  return readMeta(row)?.groupValue;
}

/**
 * 读取分组叶子计数
 * @param {object} row - 行对象
 * @returns {number} 计数，默认 0
 */
export function getGroupCount(row) {
  return readMeta(row)?.groupCount ?? 0;
}

/**
 * 读取分组子节点列表
 * @param {object} row - 行对象
 * @returns {Array<object>|undefined} 子节点
 */
export function getGroupChildren(row) {
  return readMeta(row)?.groupChildren;
}

/**
 * 写入分组子节点列表
 * @param {object} row - 行对象
 * @param {Array<object>} children - 子节点
 * @returns {object} 原行
 */
export function setGroupChildren(row, children) {
  const meta = getRowMeta(row);

  if (!meta) return row;

  meta.groupChildren = children;

  return row;
}

/**
 * 读取分组聚合结果
 * @param {object} row - 行对象
 * @returns {Record<string, *>|undefined} 聚合映射
 */
export function getGroupAggregates(row) {
  return readMeta(row)?.aggregates;
}

/**
 * 写入分组聚合结果
 * @param {object} row - 行对象
 * @param {Record<string, *>|undefined} aggregates - 聚合映射
 * @returns {object} 原行
 */
export function setGroupAggregates(row, aggregates) {
  const meta = getRowMeta(row);

  if (!meta) return row;

  meta.aggregates = aggregates;

  return row;
}

/**
 * 创建旁路化的分组标题行
 * @param {{
 *   key: string,
 *   field: string,
 *   value: *,
 *   count: number,
 *   level: number,
 *   children: Array<object>
 * }} options - 分组描述
 * @returns {object} 空壳行对象（元数据在旁路表）
 */
export function createGroupRow({ key, field, value, count, level, children }) {
  const row = {};

  const meta = getRowMeta(row);

  meta.group = true;
  meta.groupKey = key;
  meta.groupField = field;
  meta.groupValue = value;
  meta.groupCount = count;
  meta.groupChildren = children;
  meta.level = level;
  meta.id = key;

  return row;
}

/**
 * 从分组节点创建旁路化的分组尾行
 * @param {object} node - 分组标题行
 * @returns {object} 分组尾行
 */
export function createGroupFooterRow(node) {
  const key = `${getGroupKey(node)}__footer`;

  const row = {};

  const meta = getRowMeta(row);

  meta.groupFooter = true;
  meta.groupKey = key;
  meta.groupField = getGroupField(node);
  meta.groupValue = getGroupValue(node);
  meta.groupCount = getGroupCount(node);
  meta.aggregates = getGroupAggregates(node);
  meta.level = getRowLevel(node);
  meta.id = key;

  return row;
}
