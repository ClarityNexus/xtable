/**
 * 文档内嵌示例块：解析 Markdown 中的 :::demo 代码块，
 * 将代码同时提供给「可运行表格」与「Source code」折叠面板。
 */
/** 约定：以 :::demo 开头的围栏块为可运行示例 */
export const DEMO_FENCE_PREFIX = ':::demo';

/**
 * 判断代码块是否为可运行示例
 * @param {string} info 围栏语言行
 * @returns {boolean} 是否为示例块
 */
export function isDemoFence(info) {
  return String(info || '')
    .trim()
    .startsWith(DEMO_FENCE_PREFIX);
}

/**
 * 去除围栏语言行中的示例前缀，得到代码语言
 * @param {string} info 围栏语言行
 * @returns {string} 语言名
 */
export function demoLanguage(info) {
  return (
    String(info || '')
      .trim()
      .slice(DEMO_FENCE_PREFIX.length)
      .trim() || 'vue'
  );
}

/**
 * 从已解析的 Markdown token 中收集可运行示例块，键为 token 序号
 * @param {object[]} tokens Markdown 标记
 * @returns {Record<number, { id: string, language: string, code: string }>} 示例块映射
 */
export function collectDemoBlocks(tokens) {
  const demos = {};

  tokens.forEach((token, index) => {
    if (token.type !== 'fence' || !isDemoFence(token.info)) return;

    demos[index] = {
      id: `docs-demo-${index}`,
      language: demoLanguage(token.info),
      code: token.content,
    };
  });

  return demos;
}

/**
 * 将 fence 渲染规则包装为支持示例块的规则
 * @param {Function} baseFence 原始 fence 渲染函数
 * @returns {Function} 支持 :::demo 的 fence 渲染函数
 */
export function createDemoFenceRule(baseFence) {
  return (...args) => {
    const [tokens, index] = args;

    const token = tokens[index];

    if (!isDemoFence(token.info)) return baseFence(...args);

    return `<div class="docs-demo-slot" data-demo-slot="${index}" aria-label="可运行示例"></div>`;
  };
}
