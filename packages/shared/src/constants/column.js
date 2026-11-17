/**
 * 列与表格相关的 Symbol 键约定：
 * - `Symbol.for('…')`：跨 bundle / 跨包仍须相等的契约键（挂在列对象上供多包读取）
 * - `Symbol('…')`：仅当确定不会跨重复加载的包边界时使用；跨包 provide/inject 优先 `Symbol.for`
 */

/**
 * 向后代组件提供宿主表格组件的依赖注入键（跨包，须 Symbol.for）
 * @type {symbol}
 */
export const TABLE_COMPONENT_KEY = Symbol.for('clarity.table');

/**
 * 列配置中保存叶子列索引的共享符号键
 * @type {symbol}
 */
export const COLUMN_INDEX = Symbol.for('clarity.column.index');

/**
 * 列配置中保存解析后标识的共享符号键
 * @type {symbol}
 */
export const COLUMN_KEY = Symbol.for('clarity.column.key');
