/**
 * 将标题或 API 名称转成文档锚点
 * @param {string} text 原始文本
 * @returns {string} 小写连字符锚点
 */
export function slugDocText(text) {
  return String(text || '')
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .trim()
    .replace(/\s+/g, '-');
}

/**
 * 在同一文档内生成不重复的锚点
 * @param {Map<string, number>} counts 已占用计数
 * @param {string} slug 基础锚点
 * @returns {string} 去重后的锚点
 */
export function uniqueDocId(counts, slug) {
  const key = slug || 'section';

  const count = counts.get(key) || 0;

  counts.set(key, count + 1);

  return count ? `${key}-${count}` : key;
}

/**
 * 从表格单元格提取 API / 配置名
 * @param {string} text 单元格原文
 * @returns {string[]} 名称列表
 */
export function extractApiNames(text) {
  const names = [];

  for (const match of String(text || '').matchAll(/`([^`]+)`/g)) {
    const ident = match[1].match(/^([A-Za-z][\w:.-]*)/);

    if (ident) names.push(ident[1]);
  }

  return names;
}

/**
 * 读取 token 同行后续单元格文本
 * @param {object[]} tokens Markdown 标记
 * @param {number} start 当前单元格起点
 * @returns {string[]} 本行其余单元格
 */
function rowCells(tokens, start) {
  const cells = [];

  for (let index = start; index < tokens.length; index += 1) {
    const token = tokens[index];

    if (token.type === 'tr_close') break;

    if (token.type === 'inline') cells.push(token.content);
  }

  return cells;
}

/**
 * 给标题 token 写入锚点
 * @param {object[]} tokens Markdown 标记
 * @param {number} index 当前标题位置
 * @param {Map<string, number>} counts 锚点计数
 * @param {{ id: string, text: string, level: string }[]} headings 章节列表
 */
function assignHeadingId(tokens, index, counts, headings) {
  const token = tokens[index];

  const text = tokens[index + 1]?.content || '';

  const id = uniqueDocId(counts, slugDocText(text));

  token.attrSet('id', id);

  if (['h2', 'h3'].includes(token.tag))
    headings.push({ id, text, level: token.tag });
}

/**
 * 给 API 表格首列写入锚点
 * @param {object[]} tokens Markdown 标记
 * @param {number} index 当前单元格位置
 * @param {Map<string, number>} counts 锚点计数
 * @param {{ id: string, names: string[], excerpt: string }[]} apis API 列表
 */
function assignApiId(tokens, index, counts, apis) {
  const cells = rowCells(tokens, index);

  const names = extractApiNames(cells[0] || '');

  if (!names.length) return;

  const id = uniqueDocId(counts, `api-${slugDocText(names[0])}`);

  tokens[index].attrSet('id', id);
  apis.push({
    id,
    names,
    excerpt: cells.join(' ').replace(/\s+/g, ' ').trim(),
  });
}

/**
 * 为标题和 API 表格首列写入锚点，供搜索跳转
 * @param {object[]} tokens Markdown 标记
 * @returns {{
 *   headings: { id: string, text: string, level: string }[],
 *   apis: { id: string, names: string[], excerpt: string }[]
 * }} 章节与 API 索引
 */
export function assignDocIds(tokens) {
  const headings = [];

  const apis = [];

  const counts = new Map();

  let inThead = false;

  let cellIndex = 0;

  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];

    if (token.type === 'thead_open') inThead = true;

    if (token.type === 'thead_close') inThead = false;

    if (token.type === 'tr_open') cellIndex = 0;

    if (token.type === 'heading_open')
      assignHeadingId(tokens, index, counts, headings);

    if (token.type === 'td_open' || token.type === 'th_open') {
      if (!inThead && cellIndex === 0 && token.type === 'td_open')
        assignApiId(tokens, index, counts, apis);

      cellIndex += 1;
    }
  }

  return { headings, apis };
}
