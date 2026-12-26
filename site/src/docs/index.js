import core from '@claritynexus/xtable/README.md?raw';
import shared from '@claritynexus/shared/README.md?raw';
import {
  pivot,
  exportDocs,
  range,
  find,
  format,
  sparkline,
  masterDetail,
  manufacturing,
} from '@clarity-site/optional-docs';
import overview from './overview.md?raw';
import guideStart from './guide-start.md?raw';
import guidePager from './guide-pager.md?raw';
import guideSelection from './guide-selection.md?raw';
import guideEdit from './guide-edit.md?raw';
import guideVirtual from './guide-virtual.md?raw';
import guideTree from './guide-tree.md?raw';
import guideRemote from './guide-remote.md?raw';
import guidePlugins from './guide-plugins.md?raw';
import licensing from './licensing.md?raw';
import cxcpl from './cxcpl.md?raw';

const repository = 'https://github.com/ClarityNexus/xtable/blob/main/';

export const docPages = [
  {
    id: 'overview',
    title: '快速上手',
    group: '开始使用',
    content: overview,
    source: 'site/src/docs/overview.md',
  },
  {
    id: 'guide-start',
    title: '第一张表',
    group: '入门教程',
    content: guideStart,
    source: 'site/src/docs/guide-start.md',
    demo: 'data',
  },
  {
    id: 'guide-pager',
    title: '分页、排序与筛选',
    group: '入门教程',
    content: guidePager,
    source: 'site/src/docs/guide-pager.md',
    demo: 'sort',
  },
  {
    id: 'guide-selection',
    title: '行选择',
    group: '入门教程',
    content: guideSelection,
    source: 'site/src/docs/guide-selection.md',
    demo: 'selection',
  },
  {
    id: 'guide-edit',
    title: '单元格编辑与校验',
    group: '入门教程',
    content: guideEdit,
    source: 'site/src/docs/guide-edit.md',
    demo: 'edit',
  },
  {
    id: 'guide-virtual',
    title: '虚拟滚动',
    group: '入门教程',
    content: guideVirtual,
    source: 'site/src/docs/guide-virtual.md',
    demo: 'virtual',
  },
  {
    id: 'guide-tree',
    title: '树形数据',
    group: '入门教程',
    content: guideTree,
    source: 'site/src/docs/guide-tree.md',
    demo: 'tree',
  },
  {
    id: 'guide-remote',
    title: '远程分页',
    group: '入门教程',
    content: guideRemote,
    source: 'site/src/docs/guide-remote.md',
    demo: 'sort',
  },
  {
    id: 'guide-plugins',
    title: '注册插件',
    group: '入门教程',
    content: guidePlugins,
    source: 'site/src/docs/guide-plugins.md',
    demo: 'export',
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
