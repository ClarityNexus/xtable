/** 行节点保存数据视图下标的属性 */
export const VIRTUAL_INDEX_ATTR = 'data-v-index';

/** 单元格与表头保存列标识的属性 */
export const VIRTUAL_COL_KEY_ATTR = 'data-v-col-key';

/** 合并主格保存起始行下标的属性 */
export const VIRTUAL_SPAN_ROW_ATTR = 'data-v-span-row';

/** 展开详情行标记；虚滚测量与表格查询共用这一属性约定 */
export const VIRTUAL_EXPAND_ATTR = 'data-v-expand';

/** 行节点保存业务行键的属性 */
export const VIRTUAL_ROW_KEY_ATTR = 'data-v-row-key';

/**
 * 转义属性选择器双引号内的值；优先 CSS.escape，否则转义反斜杠与引号
 * @param {*} value - 属性值
 * @returns {string} 可安全写入 `[attr="..."]` 的字符串
 */
export function escapeCssAttr(value) {
  const text = String(value ?? '');

  if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') {
    return CSS.escape(text);
  }

  return text.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

/**
 * 读取单元格列标识（data-v-col-key）
 * @param {Element|null|undefined} cell - 单元格节点
 * @returns {string|null} 列键
 */
export function resolveColumnKey(cell) {
  const key = cell?.getAttribute?.(VIRTUAL_COL_KEY_ATTR);

  return key == null || key === '' ? null : key;
}

/**
 * 读取行节点的数据视图下标（data-v-index）
 * @param {Element|null|undefined} rowEl - 行节点
 * @returns {number} 零基下标；缺失或非数字时为 NaN
 */
export function resolveRowDataIndex(rowEl) {
  const raw = rowEl?.getAttribute?.(VIRTUAL_INDEX_ATTR);

  if (raw == null || raw === '') return NaN;

  return Number(raw);
}

/**
 * 读取行节点业务行键（data-v-row-key）
 * @param {Element|null|undefined} rowEl - 行节点
 * @returns {string|null} 行键
 */
export function resolveRowKey(rowEl) {
  const key = rowEl?.getAttribute?.(VIRTUAL_ROW_KEY_ATTR);

  return key == null || key === '' ? null : key;
}

/**
 * 判断节点是否为展开详情行
 * @param {Element|null|undefined} el - 候选节点
 * @returns {boolean} 带展开行标记时为 true
 */
export function isVirtualExpandRow(el) {
  return el?.getAttribute?.(VIRTUAL_EXPAND_ATTR) != null;
}

/**
 * 解析单元格对应的数据视图行下标：合并主格用 span-row，否则用 tr 的 data-v-index
 * @param {Element|null|undefined} cell - 单元格节点
 * @param {Element|null|undefined} [rowEl] - 行节点；缺省时从 cell 向上查找
 * @returns {number} 零基行下标；缺失或非数字时为 NaN
 */
export function resolveSpanDataIndex(cell, rowEl) {
  const row = rowEl ?? cell?.closest?.(`tr[${VIRTUAL_INDEX_ATTR}]`);

  const raw =
    cell?.getAttribute?.(VIRTUAL_SPAN_ROW_ATTR) ??
    row?.getAttribute?.(VIRTUAL_INDEX_ATTR);

  if (raw == null || raw === '') return NaN;

  return Number(raw);
}
