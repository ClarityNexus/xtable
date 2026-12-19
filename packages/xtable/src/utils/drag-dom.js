import { escapeCssAttr, VIRTUAL_COL_KEY_ATTR } from '@claritynexus/shared';
import { closestBodyRow, resolveRowKey } from './cell';
import { queryAllCached } from './dom-query-cache';

/**
 * Sortable 构造缓存（可变字段挂在 const 对象上，避免 export let）
 * @type {{ ctor: typeof import('sortablejs').default|null }}
 */
export const sortableModule = { ctor: null };

/**
 * 按需加载并缓存 Sortable 构造能力
 * @returns {Promise<typeof import('sortablejs').default>} Sortable 构造函数
 */
export function loadSortable() {
  if (sortableModule.ctor) return Promise.resolve(sortableModule.ctor);

  return import('sortablejs').then((mod) => {
    sortableModule.ctor = mod.default ?? mod;

    return sortableModule.ctor;
  });
}

/**
 * 从节点或其所属行读取行标识
 * @param {Element} el - 拖拽相关节点
 * @returns {string|null} 行标识，未找到时返回 null
 */
export function getRowKey(el) {
  return resolveRowKey(closestBodyRow(el) ?? el);
}

/**
 * 查找表格包装节点中的主表体
 * @param {import('vue').Ref<HTMLElement>} wrapperRef - 表格包装节点引用
 * @returns {HTMLElement|null} 主表体节点
 */
export function getTbody(wrapperRef) {
  const el = wrapperRef?.value;

  if (!el) return null;

  return el.querySelector('.clarity-xtable--body-inner tbody');
}

/**
 * 读取拖拽列覆盖的后代标识，索引缺失时使用自身标识
 * @param {Map<string, {
 *   node: object,
 *   parentKey: string|null,
 *   index: number,
 *   keyPath: Array<string>,
 *   descendantKeys: Array<string>,
 *   descendantSet: Set<string>
 * }>} index - 列树索引，节点保留业务与插件列配置字段
 * @param {string} columnKey - 列标识
 * @returns {Array<string>} 列树覆盖标识
 */
export function columnTreeKeys(index, columnKey) {
  if (!columnKey) return [];

  return index?.get(columnKey)?.descendantKeys ?? [columnKey];
}

/**
 * 生成限定在当前拖拽作用域中的列背景提示规则
 * @param {string} scope - 拖拽作用域标识
 * @param {Array<string>} keys - 待强调列标识
 * @param {string} background - 背景色 CSS 表达式
 * @returns {string} 列背景 CSS 规则，无目标时为空字符串
 */
export function columnRule(scope, keys, background) {
  if (!keys.length) return '';

  let selectors = '';

  for (let i = 0; i < keys.length; i += 1) {
    if (selectors) selectors += ',';

    selectors += `[data-clarity-col-drag="${scope}"] [${VIRTUAL_COL_KEY_ATTR}="${escapeCssAttr(keys[i])}"]`;
  }

  return `${selectors}{background-color:${background}}`;
}

/**
 * 收集包装节点中的所有表头行以支持多级列拖拽
 * @param {import('vue').Ref<HTMLElement>} wrapperRef - 包装节点引用
 * @returns {Array<HTMLElement>} 表头行节点
 */
export function getHeaderRows(wrapperRef) {
  const el = wrapperRef?.value;

  if (!el) return [];

  return queryAllCached(el, '.clarity-xtable--header-wrapper thead tr');
}
