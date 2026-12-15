import core from '@claritynexus/xtable/README.md?raw';
import shared from '@claritynexus/shared/README.md?raw';
import pivot from '@claritynexus/plugin-pivot/README.md?raw';
import exportDocs from '@claritynexus/plugin-export/README.md?raw';
import range from '@claritynexus/plugin-range/README.md?raw';
import find from '@claritynexus/plugin-find/README.md?raw';
import format from '@claritynexus/plugin-format/README.md?raw';
import sparkline from '@claritynexus/plugin-sparkline/README.md?raw';
import masterDetail from '@claritynexus/plugin-master-detail/README.md?raw';
import manufacturing from '@claritynexus/manufacturing-scenes/README.md?raw';
import overview from './overview.md?raw';
import licensing from './licensing.md?raw';
import cxcpl from './cxcpl.md?raw';

const repository = 'https://github.com/ClarityNexus/xtable/blob/main/';

export const docPages = [
  {
    id: 'overview',
    title: '文档概览',
    group: '开始使用',
    content: overview,
    source: 'site/src/docs/overview.md',
  },
  {
    id: 'licensing',
    title: '许可与商业授权',
    group: '许可与商业',
    content: licensing,
    source: 'site/src/docs/licensing.md',
  },
  {
    id: 'cxcpl',
    title: 'CXCPL 全文',
    group: '许可与商业',
    content: cxcpl,
    source: 'docs/licenses/COMMERCIAL-PLUGIN-LICENSE.md',
  },
  {
    id: 'table',
    title: '核心表格与 API',
    group: '核心指南',
    content: core,
    source: 'packages/xtable/README.md',
    demo: 'data',
  },
  {
    id: 'shared',
    title: 'UI 适配与共享能力',
    group: '核心指南',
    content: shared,
    source: 'packages/shared/README.md',
    demo: 'style',
  },
  {
    id: 'pivot',
    title: '透视分析',
    group: '专业插件',
    content: pivot,
    source: 'packages/plugin-pivot/README.md',
    demo: 'pivot',
  },
  {
    id: 'export',
    title: '导入、导出与打印',
    group: '专业插件',
    content: exportDocs,
    source: 'packages/plugin-export/README.md',
    demo: 'export',
  },
  {
    id: 'range',
    title: '区域框选',
    group: '专业插件',
    content: range,
    source: 'packages/plugin-range/README.md',
    demo: 'range',
  },
  {
    id: 'find',
    title: '查找替换',
    group: '专业插件',
    content: find,
    source: 'packages/plugin-find/README.md',
    demo: 'find',
  },
  {
    id: 'format',
    title: '条件格式',
    group: '专业插件',
    content: format,
    source: 'packages/plugin-format/README.md',
    demo: 'format',
  },
  {
    id: 'sparkline',
    title: '迷你图',
    group: '专业插件',
    content: sparkline,
    source: 'packages/plugin-sparkline/README.md',
    demo: 'sparkline',
  },
  {
    id: 'master-detail',
    title: '主从表格',
    group: '专业插件',
    content: masterDetail,
    source: 'packages/plugin-master-detail/README.md',
    demo: 'master-detail',
  },
  {
    id: 'manufacturing',
    title: '制造业场景契约',
    group: '业务场景',
    content: manufacturing,
    source: 'packages/manufacturing-scenes/README.md',
    demo: 'doc-line',
  },
];

/**
 * 将文档相对链接解析到来源文件，已收录的文档使用站内地址
 * @param {string} href 原始文档链接
 * @param {string} source 文档来源路径
 * @returns {string | undefined} 站内路由或安全外部地址
 */
export function resolveDocLink(href, source) {
  const url = new URL(href, `${repository}${source}`);

  if (!['https:', 'http:'].includes(url.protocol)) return undefined;

  const page = docPages.find(
    (item) =>
      url.pathname === new URL(`${repository}${item.source}`).pathname &&
      url.origin === 'https://github.com',
  );

  if (!page) return url.href;

  const hash = url.hash.replace(/^#/, '');

  return hash ? `/docs/${page.id}#${hash}` : `/docs/${page.id}`;
}
