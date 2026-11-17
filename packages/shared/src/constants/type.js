/**
 * 行拖动功能列的类型标识
 * @type {string}
 */
export const DRAG_KEY = 'drag';

/**
 * 行序号功能列的类型标识
 * @type {string}
 */
export const INDEX_KEY = 'index';

/**
 * 行单选功能列的类型标识
 * @type {string}
 */
export const RADIO_KEY = 'radio';

/**
 * 行多选功能列的类型标识
 * @type {string}
 */
export const CHECKBOX_KEY = 'selection';

/**
 * 行展开功能列的类型标识
 * @type {string}
 */
export const EXPAND_KEY = 'expand';

/**
 * 表格内置特殊功能列的类型集合
 * @type {Set<string>}
 */
export const SPECIAL_TYPE_KEYS = new Set([
  DRAG_KEY,
  INDEX_KEY,
  RADIO_KEY,
  CHECKBOX_KEY,
  EXPAND_KEY,
]);
