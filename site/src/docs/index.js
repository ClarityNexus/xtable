import core from '@claritynexus/xtable/README.md?raw';
import shared from '@claritynexus/shared/README.md?raw';
import sharedTypes from '@claritynexus/shared/types.ts?raw';
import tableTypes from '@claritynexus/xtable/types.ts?raw';
import runtimeProps from '@claritynexus/xtable/interface?raw';
import emitsSource from '@claritynexus/xtable/emits?raw';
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

import columnHeaders from './column-headers.md?raw';
import columnGroups from './column-groups.md?raw';
import columnHiding from './column-hiding.md?raw';
import columnAdding from './column-adding.md?raw';
import columnMoving from './column-moving.md?raw';
import columnFreezing from './column-freezing.md?raw';
import columnWidths from './column-widths.md?raw';
import columnSummary from './column-summary.md?raw';
import columnVirtualization from './column-virtualization.md?raw';
import columnFilter from './column-filter.md?raw';
import rowHeaders from './row-headers.md?raw';
import rowTree from './row-tree.md?raw';
import rowSelection from './row-selection.md?raw';
import rowMoving from './row-moving.md?raw';
import rowFreezing from './row-freezing.md?raw';
import rowHeight from './row-height.md?raw';
import rowVirtualization from './row-virtualization.md?raw';
import rowSorting from './row-sorting.md?raw';
import rowPagination from './row-pagination.md?raw';
import rowIdentity from './row-identity.md?raw';
import rowGrouping from './row-grouping.md?raw';
import rowExpand from './row-expand.md?raw';
import cellMerge from './cell-merge.md?raw';
import cellAlign from './cell-align.md?raw';
import cellReadonly from './cell-readonly.md?raw';
import cellFormat from './cell-format.md?raw';
import cellOverflow from './cell-overflow.md?raw';
import cellRenderer from './cell-renderer.md?raw';
import cellEditor from './cell-editor.md?raw';
import cellValidator from './cell-validator.md?raw';
import serverRemote from './server-remote.md?raw';
import dataBinding from './data-binding.md?raw';
import dataEvents from './data-events.md?raw';
import dataUndo from './data-undo.md?raw';
import menuContext from './menu-context.md?raw';
import menuKeyboard from './menu-keyboard.md?raw';
import install from './install.md?raw';
import instance from './instance.md?raw';
import configOptions from './config-options.md?raw';
import gridSize from './grid-size.md?raw';
import layoutSlots from './layout-slots.md?raw';
import theme from './theme.md?raw';
import language from './language.md?raw';
import rowAdding from './row-adding.md?raw';
import dataSaving from './data-saving.md?raw';
import dataControlled from './data-controlled.md?raw';
import rowInfinite from './row-infinite.md?raw';
import serverFilter from './server-filter.md?raw';
import cellEditors from './cell-editors.md?raw';
import pluginCustom from './plugin-custom.md?raw';
import pluginGuideExport from './plugin-guide-export.md?raw';
import pluginGuideFind from './plugin-guide-find.md?raw';
import pluginGuideFormat from './plugin-guide-format.md?raw';
import pluginGuideRange from './plugin-guide-range.md?raw';
import pluginGuideSparkline from './plugin-guide-sparkline.md?raw';
import pluginGuideMasterDetail from './plugin-guide-master-detail.md?raw';
import pluginGuidePivot from './plugin-guide-pivot.md?raw';
import changelog from './changelog.md?raw';
import { createApiPages } from './api-catalog';

const repository = 'https://github.com/ClarityNexus/xtable/blob/main/';

const apiPages = createApiPages({
  sharedTypes,
  tableTypes,
  runtimeProps,
  emits: emitsSource,
  pluginDocs: {
    pivot,
    exportDocs,
    range,
    find,
    format,
    sparkline,
    masterDetail,
  },
});

export const docPages = [
  {
    id: 'overview',
    title: '快速上手',
    group: '开始使用',
    content: overview,
    source: 'site/src/docs/overview.md',
  },
  {
    id: 'install',
    title: '安装',
    group: '开始使用',
    content: install,
    source: 'site/src/docs/install.md',
    demo: 'data',
  },
  {
    id: 'config-options',
    title: '设置选项',
    group: '开始使用',
    content: configOptions,
    source: 'site/src/docs/config-options.md',
    demo: 'data',
  },
  {
    id: 'instance',
    title: '实例引用',
    group: '开始使用',
    content: instance,
    source: 'site/src/docs/instance.md',
    demo: 'data',
  },
  {
    id: 'grid-size',
    title: '表格尺寸',
    group: '开始使用',
    content: gridSize,
    source: 'site/src/docs/grid-size.md',
    demo: 'virtual',
  },
  {
    id: 'theme',
    title: '主题与外观',
    group: '开始使用',
    content: theme,
    source: 'site/src/docs/theme.md',
    demo: 'style',
  },
  {
    id: 'language',
    title: '国际化',
    group: '开始使用',
    content: language,
    source: 'site/src/docs/language.md',
    demo: 'data',
  },
  {
    id: 'layout-slots',
    title: '插槽与布局',
    group: '开始使用',
    content: layoutSlots,
    source: 'site/src/docs/layout-slots.md',
    demo: 'slots',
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
    id: 'guide-tree',
    title: '树形数据',
    group: '入门教程',
    content: guideTree,
    source: 'site/src/docs/guide-tree.md',
    demo: 'tree',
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
    id: 'data-binding',
    title: '绑定数据',
    group: '数据管理',
    content: dataBinding,
    source: 'site/src/docs/data-binding.md',
    demo: 'data',
  },
  {
    id: 'data-events',
    title: '事件',
    group: '数据管理',
    content: dataEvents,
    source: 'site/src/docs/data-events.md',
    demo: 'selection',
  },
  {
    id: 'data-controlled',
    title: '受控状态',
    group: '数据管理',
    content: dataControlled,
    source: 'site/src/docs/data-controlled.md',
    demo: 'selection',
  },
  {
    id: 'data-saving',
    title: '保存与差异',
    group: '数据管理',
    content: dataSaving,
    source: 'site/src/docs/data-saving.md',
    demo: 'edit',
  },
  {
    id: 'data-undo',
    title: '撤销重做',
    group: '数据管理',
    content: dataUndo,
    source: 'site/src/docs/data-undo.md',
    demo: 'edit',
  },
  {
    id: 'column-headers',
    title: '列标题',
    group: '列',
    content: columnHeaders,
    source: 'site/src/docs/column-headers.md',
    demo: 'columns',
  },
  {
    id: 'column-widths',
    title: '列宽',
    group: '列',
    content: columnWidths,
    source: 'site/src/docs/column-widths.md',
    demo: 'columns',
  },
  {
    id: 'column-groups',
    title: '多级表头',
    group: '列',
    content: columnGroups,
    source: 'site/src/docs/column-groups.md',
    demo: 'columns',
  },
  {
    id: 'column-freezing',
    title: '列冻结',
    group: '列',
    content: columnFreezing,
    source: 'site/src/docs/column-freezing.md',
    demo: 'columns',
  },
  {
    id: 'column-hiding',
    title: '列隐藏',
    group: '列',
    content: columnHiding,
    source: 'site/src/docs/column-hiding.md',
    demo: 'columns',
  },
  {
    id: 'column-filter',
    title: '列筛选',
    group: '列',
    content: columnFilter,
    source: 'site/src/docs/column-filter.md',
    demo: 'sort',
  },
  {
    id: 'column-moving',
    title: '列移动',
    group: '列',
    content: columnMoving,
    source: 'site/src/docs/column-moving.md',
    demo: 'columns',
  },
  {
    id: 'column-adding',
    title: '添加和删除列',
    group: '列',
    content: columnAdding,
    source: 'site/src/docs/column-adding.md',
    demo: 'columns',
  },
  {
    id: 'column-summary',
    title: '列汇总',
    group: '列',
    content: columnSummary,
    source: 'site/src/docs/column-summary.md',
    demo: 'display',
  },
  {
    id: 'column-virtualization',
    title: '列虚拟化',
    group: '列',
    content: columnVirtualization,
    source: 'site/src/docs/column-virtualization.md',
    demo: 'virtual',
  },
  {
    id: 'row-identity',
    title: '行标识',
    group: '行',
    content: rowIdentity,
    source: 'site/src/docs/row-identity.md',
    demo: 'selection',
  },
  {
    id: 'row-headers',
    title: '行序号',
    group: '行',
    content: rowHeaders,
    source: 'site/src/docs/row-headers.md',
    demo: 'data',
  },
  {
    id: 'row-height',
    title: '行高',
    group: '行',
    content: rowHeight,
    source: 'site/src/docs/row-height.md',
    demo: 'style',
  },
  {
    id: 'row-pagination',
    title: '分页',
    group: '行',
    content: rowPagination,
    source: 'site/src/docs/row-pagination.md',
    demo: 'data',
  },
  {
    id: 'row-sorting',
    title: '排序',
    group: '行',
    content: rowSorting,
    source: 'site/src/docs/row-sorting.md',
    demo: 'sort',
  },
  {
    id: 'row-selection',
    title: '行选择',
    group: '行',
    content: rowSelection,
    source: 'site/src/docs/row-selection.md',
    demo: 'selection',
  },
  {
    id: 'row-expand',
    title: '展开行',
    group: '行',
    content: rowExpand,
    source: 'site/src/docs/row-expand.md',
    demo: 'selection',
  },
  {
    id: 'row-tree',
    title: '树形数据',
    group: '行',
    content: rowTree,
    source: 'site/src/docs/row-tree.md',
    demo: 'tree',
  },
  {
    id: 'row-grouping',
    title: '行分组',
    group: '行',
    content: rowGrouping,
    source: 'site/src/docs/row-grouping.md',
    demo: 'group',
  },
  {
    id: 'row-adding',
    title: '添加和删除行',
    group: '行',
    content: rowAdding,
    source: 'site/src/docs/row-adding.md',
    demo: 'data',
  },
  {
    id: 'row-moving',
    title: '行拖拽',
    group: '行',
    content: rowMoving,
    source: 'site/src/docs/row-moving.md',
    demo: 'edit',
  },
  {
    id: 'row-freezing',
    title: '行冻结',
    group: '行',
    content: rowFreezing,
    source: 'site/src/docs/row-freezing.md',
    demo: 'data',
  },
  {
    id: 'row-virtualization',
    title: '行虚拟化',
    group: '行',
    content: rowVirtualization,
    source: 'site/src/docs/row-virtualization.md',
    demo: 'virtual',
  },
  {
    id: 'row-infinite',
    title: '触底加载',
    group: '行',
    content: rowInfinite,
    source: 'site/src/docs/row-infinite.md',
    demo: 'data',
  },
  {
    id: 'cell-align',
    title: '文本对齐',
    group: '单元格',
    content: cellAlign,
    source: 'site/src/docs/cell-align.md',
    demo: 'style',
  },
  {
    id: 'cell-format',
    title: '格式化单元格',
    group: '单元格',
    content: cellFormat,
    source: 'site/src/docs/cell-format.md',
    demo: 'style',
  },
  {
    id: 'cell-overflow',
    title: '溢出提示',
    group: '单元格',
    content: cellOverflow,
    source: 'site/src/docs/cell-overflow.md',
    demo: 'style',
  },
  {
    id: 'cell-merge',
    title: '合并单元格',
    group: '单元格',
    content: cellMerge,
    source: 'site/src/docs/cell-merge.md',
    demo: 'display',
  },
  {
    id: 'cell-readonly',
    title: '只读单元格',
    group: '单元格',
    content: cellReadonly,
    source: 'site/src/docs/cell-readonly.md',
    demo: 'edit',
  },
  {
    id: 'cell-renderer',
    title: '单元格渲染',
    group: '单元格',
    content: cellRenderer,
    source: 'site/src/docs/cell-renderer.md',
    demo: 'columns',
  },
  {
    id: 'cell-editor',
    title: '单元格编辑',
    group: '单元格',
    content: cellEditor,
    source: 'site/src/docs/cell-editor.md',
    demo: 'edit',
  },
  {
    id: 'cell-editors',
    title: '编辑器组件',
    group: '单元格',
    content: cellEditors,
    source: 'site/src/docs/cell-editors.md',
    demo: 'edit',
  },
  {
    id: 'cell-validator',
    title: '单元格校验',
    group: '单元格',
    content: cellValidator,
    source: 'site/src/docs/cell-validator.md',
    demo: 'edit',
  },
  {
    id: 'server-remote',
    title: '远程分页',
    group: '服务端数据',
    content: serverRemote,
    source: 'site/src/docs/server-remote.md',
    demo: 'sort',
  },
  {
    id: 'server-filter',
    title: '服务端排序与筛选',
    group: '服务端数据',
    content: serverFilter,
    source: 'site/src/docs/server-filter.md',
    demo: 'sort',
  },
  {
    id: 'menu-context',
    title: '右键菜单',
    group: '菜单与辅助',
    content: menuContext,
    source: 'site/src/docs/menu-context.md',
    demo: 'data',
  },
  {
    id: 'menu-keyboard',
    title: '键盘导航',
    group: '菜单与辅助',
    content: menuKeyboard,
    source: 'site/src/docs/menu-keyboard.md',
    demo: 'selection',
  },
  {
    id: 'plugin-guide-export',
    title: '导入导出指南',
    group: '专业插件',
    content: pluginGuideExport,
    source: 'site/src/docs/plugin-guide-export.md',
    demo: 'export',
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
    id: 'plugin-guide-find',
    title: '查找替换指南',
    group: '专业插件',
    content: pluginGuideFind,
    source: 'site/src/docs/plugin-guide-find.md',
    demo: 'find',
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
    id: 'plugin-guide-range',
    title: '区域框选指南',
    group: '专业插件',
    content: pluginGuideRange,
    source: 'site/src/docs/plugin-guide-range.md',
    demo: 'range',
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
    id: 'plugin-guide-format',
    title: '条件格式指南',
    group: '专业插件',
    content: pluginGuideFormat,
    source: 'site/src/docs/plugin-guide-format.md',
    demo: 'format',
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
    id: 'plugin-guide-sparkline',
    title: '迷你图指南',
    group: '专业插件',
    content: pluginGuideSparkline,
    source: 'site/src/docs/plugin-guide-sparkline.md',
    demo: 'sparkline',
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
    id: 'plugin-guide-master-detail',
    title: '主从表指南',
    group: '专业插件',
    content: pluginGuideMasterDetail,
    source: 'site/src/docs/plugin-guide-master-detail.md',
    demo: 'master-detail',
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
    id: 'plugin-guide-pivot',
    title: '透视分析指南',
    group: '专业插件',
    content: pluginGuidePivot,
    source: 'site/src/docs/plugin-guide-pivot.md',
    demo: 'pivot',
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
    id: 'plugin-custom',
    title: '自定义插件',
    group: '专业插件',
    content: pluginCustom,
    source: 'site/src/docs/plugin-custom.md',
    demo: 'data',
  },
  {
    id: 'manufacturing',
    title: '制造业场景契约',
    group: '业务场景',
    content: manufacturing,
    source: 'packages/manufacturing-scenes/README.md',
    demo: 'doc-line',
  },
  {
    id: 'table',
    title: '核心表格与 API',
    group: '核心指南',
    content: `程序化配置、方法和事件请先查阅 [API 参考](/docs/api)。\n\n${core}`,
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
    id: 'changelog',
    title: '更新日志',
    group: '更新日志',
    content: changelog,
    source: 'site/src/docs/changelog.md',
  },
  {
    id: 'api',
    title: 'API 总览',
    group: 'API 参考',
    content: apiPages.api,
    source: 'site/src/docs/api-catalog.js',
    section: 'api',
  },
  {
    id: 'api/options',
    title: '配置项',
    group: 'API 参考',
    content: apiPages['api/options'],
    source: 'packages/shared/src/types.ts',
    section: 'api',
  },
  {
    id: 'api/columns',
    title: '列配置',
    group: 'API 参考',
    content: apiPages['api/columns'],
    source: 'packages/shared/src/types.ts',
    section: 'api',
  },
  {
    id: 'api/methods',
    title: '实例方法',
    group: 'API 参考',
    content: apiPages['api/methods'],
    source: 'packages/shared/src/types.ts',
    section: 'api',
  },
  {
    id: 'api/events',
    title: '事件',
    group: 'API 参考',
    content: apiPages['api/events'],
    source: 'packages/xtable/src/emits.js',
    section: 'api',
  },
  {
    id: 'api/slots',
    title: '插槽',
    group: 'API 参考',
    content: apiPages['api/slots'],
    source: 'packages/xtable/src/types.ts',
    section: 'api',
  },
  {
    id: 'api/types',
    title: '类型',
    group: 'API 参考',
    content: apiPages['api/types'],
    source: 'packages/xtable/src/types.ts',
    section: 'api',
  },
  {
    id: 'api/plugins',
    title: '插件 API',
    group: '插件 API',
    content: apiPages['api/plugins'],
    source: 'site/src/docs/api-catalog.js',
    section: 'api',
  },
  {
    id: 'api/export',
    title: '导出',
    group: '插件 API',
    content: apiPages['api/export'],
    source: 'packages/plugin-export/README.md',
    section: 'api',
  },
  {
    id: 'api/find',
    title: '查找',
    group: '插件 API',
    content: apiPages['api/find'],
    source: 'packages/plugin-find/README.md',
    section: 'api',
  },
  {
    id: 'api/range',
    title: '区域框选',
    group: '插件 API',
    content: apiPages['api/range'],
    source: 'packages/plugin-range/README.md',
    section: 'api',
  },
  {
    id: 'api/format',
    title: '条件格式',
    group: '插件 API',
    content: apiPages['api/format'],
    source: 'packages/plugin-format/README.md',
    section: 'api',
  },
  {
    id: 'api/sparkline',
    title: '迷你图',
    group: '插件 API',
    content: apiPages['api/sparkline'],
    source: 'packages/plugin-sparkline/README.md',
    section: 'api',
  },
  {
    id: 'api/master-detail',
    title: '主从表',
    group: '插件 API',
    content: apiPages['api/master-detail'],
    source: 'packages/plugin-master-detail/README.md',
    section: 'api',
  },
  {
    id: 'api/pivot',
    title: '透视',
    group: '插件 API',
    content: apiPages['api/pivot'],
    source: 'packages/plugin-pivot/README.md',
    section: 'api',
  },
].map((page) => ({
  section: page.section || 'guide',
  ...page,
}));

/**
 * 将文档相对链接解析到来源文件，已收录的文档使用站内地址
 * @param {string} href 原始文档链接
 * @param {string} source 文档来源路径
 * @returns {string | undefined} 站内路由或安全外部地址
 */
export function resolveDocLink(href, source) {
  if (href.startsWith('mailto:')) return href;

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
