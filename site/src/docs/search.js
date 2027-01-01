import MarkdownIt from 'markdown-it';
import { assignDocIds } from './anchors';

const parser = new MarkdownIt({ html: false, linkify: true });

let cachePages;

let cacheIndex;

/**
 * 计算关键词与候选文本的匹配分
 * @param {string} query 已规范化关键词
 * @param {string} text 候选文本
 * @returns {number} 匹配分，未命中为 0
 */
function matchScore(query, text) {
  const value = String(text || '').toLocaleLowerCase();

  if (!value) return 0;

  if (value === query) return 100;

  if (value.startsWith(query)) return 90;

  if (value.includes(query)) return 70;

  return 0;
}

/**
 * 把 Markdown 收成可检索的纯文本，去掉标签和标记符号
 * @param {string} content 文档原文
 * @returns {string} 纯文本
 */
function plainDocText(content) {
  return String(content || '')
    .replace(/```[\s\S]*?```/g, (block) =>
      block.replace(/```[^\n]*\n?/g, ' ').replace(/```/g, ' '),
    )
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/[>*_|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * 截取命中附近的原文摘要
 * @param {string} content 文档原文
 * @param {string} query 原始关键词
 * @returns {string} 摘要
 */
function contentExcerpt(content, query) {
  const source = String(content || '');

  const index = source.toLocaleLowerCase().indexOf(query.toLocaleLowerCase());

  if (index < 0) return '';

  const windowStart = Math.max(0, index - 24);

  const start =
    windowStart === 0 ? 0 : Math.max(source.lastIndexOf(' ', windowStart), 0);

  const windowEnd = Math.min(source.length, index + query.length + 56);

  const spaceAfter = source.indexOf(' ', windowEnd);

  const end = spaceAfter < 0 ? source.length : spaceAfter;

  const excerpt = source.slice(start, end).replace(/\s+/g, ' ').trim();

  return `${start > 0 ? '…' : ''}${excerpt}${end < source.length ? '…' : ''}`;
}

/**
 * 为单篇文档建立标题、章节、API 与正文索引
 * @param {{ id: string, title: string, group: string, content: string }} page 文档页
 * @returns {object} 单页索引
 */
function indexPage(page) {
  const tokens = parser.parse(page.content, {});

  const { headings, apis } = assignDocIds(tokens);

  return { page, headings, apis, plain: plainDocText(page.content) };
}

/**
 * 缓存文档搜索索引
 * @param {object[]} pages 文档页列表
 * @returns {object[]} 索引
 */
function getSearchIndex(pages) {
  if (cachePages === pages && cacheIndex) return cacheIndex;

  cachePages = pages;
  cacheIndex = pages.map(indexPage);

  return cacheIndex;
}

/**
 * 组装一条可跳转的搜索结果
 * @param {object} page 文档页
 * @param {object} fields 结果字段
 * @returns {object} 搜索结果
 */
function createResult(page, fields) {
  const hash = fields.hash || '';

  return {
    id: `${page.id}:${hash || fields.title}`,
    title: fields.title,
    group: page.group,
    href: hash ? `/docs/${page.id}#${hash}` : `/docs/${page.id}`,
    chapter: fields.chapter || page.title,
    excerpt: String(fields.excerpt || '')
      .replace(/`/g, '')
      .replace(/\s+/g, ' ')
      .trim(),
    kind: fields.kind || 'page',
    score: fields.score,
  };
}

/**
 * 按页标题、章节、API 名和正文检索文档
 * @param {string} query 搜索词
 * @param {object[]} pages 文档页列表
 * @param {number} [limit] 最多返回条数
 * @returns {object[]} 按相关度排序的结果
 */
export function searchDocPages(query, pages, limit = 20) {
  const needle = query.trim();

  if (!needle) return [];

  const normalized = needle.toLocaleLowerCase();

  const results = [];

  getSearchIndex(pages).forEach(({ page, headings, apis, plain }) => {
    const titleScore = matchScore(normalized, page.title);

    if (titleScore)
      results.push(
        createResult(page, {
          title: page.title,
          excerpt: contentExcerpt(plain, needle),
          kind: 'page',
          score: titleScore + 5,
        }),
      );

    headings.forEach((heading) => {
      const label = heading.text.replace(/`/g, '');

      const score = matchScore(normalized, label);

      if (!score) return;

      results.push(
        createResult(page, {
          title: label,
          hash: heading.id,
          chapter: page.title,
          excerpt: label,
          kind: page.section === 'api' ? 'api' : 'heading',
          score: page.section === 'api' ? score + 8 : score,
        }),
      );
    });

    apis.forEach((api) => {
      const score = Math.max(
        ...api.names.map((name) => matchScore(normalized, name)),
      );

      if (!score) return;

      results.push(
        createResult(page, {
          title: api.names.join(' / '),
          hash: api.id,
          chapter: page.title,
          excerpt: api.excerpt,
          kind: 'api',
          score: score + 2,
        }),
      );
    });

    if (!titleScore && plain.toLocaleLowerCase().includes(normalized))
      results.push(
        createResult(page, {
          title: page.title,
          excerpt: contentExcerpt(plain, needle),
          kind: 'content',
          score: 40,
        }),
      );
  });

  const seen = new Set();

  return results
    .sort(
      (left, right) =>
        right.score - left.score ||
        left.title.localeCompare(right.title, 'zh-cn'),
    )
    .filter((item) => {
      const key = `${item.href}|${item.title}`;

      if (seen.has(key)) return false;

      seen.add(key);

      return true;
    })
    .slice(0, limit);
}

/**
 * 把站内地址拆成路径和锚点，供回车跳转
 * @param {string} href 站内地址
 * @returns {{ path: string, hash: string }} 路径与锚点
 */
export function splitDocHref(href) {
  const [path, hash = ''] = String(href || '').split('#');

  return { path: path || '/', hash };
}
