/**
 * 向浮层后代提供响应式主题作用域的依赖注入键（跨 bundle，须 Symbol.for）
 * @type {symbol}
 */
export const THEME_SCOPE_KEY = Symbol.for('clarity.theme.scope');
