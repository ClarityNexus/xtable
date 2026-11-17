/**
 * 读取壳层领域（须为结构化领域袋）
 * @param {{ shell: object }} ctx - 结构化领域袋
 * @returns {object} 壳层
 */
export function pickShell(ctx) {
  return ctx.shell;
}

/**
 * 读取布局领域（须为结构化领域袋）
 * @param {{ layout: object }} ctx - 结构化领域袋
 * @returns {object} 布局领域
 */
export function pickLayout(ctx) {
  return ctx.layout;
}

/**
 * 读取选择领域（须为结构化领域袋）
 * @param {{ selection: object }} ctx - 结构化领域袋
 * @returns {object} 选择领域
 */
export function pickSelection(ctx) {
  return ctx.selection;
}

/**
 * 读取编辑领域（须为结构化领域袋）
 * @param {{ edit: object }} ctx - 结构化领域袋
 * @returns {object} 编辑领域
 */
export function pickEdit(ctx) {
  return ctx.edit;
}

/**
 * 读取导航领域（须为结构化领域袋）
 * @param {{ nav: object }} ctx - 结构化领域袋
 * @returns {object} 导航领域
 */
export function pickNav(ctx) {
  return ctx.nav;
}

/**
 * 读取展开领域（须为结构化领域袋）
 * @param {{ expand: object }} ctx - 结构化领域袋
 * @returns {object} 展开领域
 */
export function pickExpand(ctx) {
  return ctx.expand;
}

/**
 * 覆盖布局的 spanWindow（冻结行使用 frozenSpanWindow）
 * @param {object} ctx - 结构化领域袋
 * @param {import('vue').ComputedRef|*} spanWindow - 行级合并窗
 * @returns {object} 新的领域袋（layout 浅拷贝）
 */
export function withSpanWindow(ctx, spanWindow) {
  return {
    ...ctx,
    layout: { ...ctx.layout, spanWindow },
  };
}
