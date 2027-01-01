# 快速上手

面向 Vue 3 业务应用的表格组件。下面三步即可在公共 npm 的 `trial` 包上跑起第一张表；更完整的复制即用示例见侧栏入门教程。

相关入口：

- [核心快速开始](/docs/table#快速开始)：包内接入步骤
- [StackBlitz 最小示例](/stackblitz/)：在线打开最小工程
- [许可与商业授权](/docs/licensing)：MIT 核心与插件许可边界

## 安装

核心、共享包与 UI 适配包需要一起安装。关闭分页也需要适配器。可改用 Antdv Next 或 Naive UI 适配包；Mdesign3 适配包与七个插件不能从公共 npm 安装。

```bash
pnpm add @claritynexus/xtable@trial @claritynexus/shared@trial @claritynexus/ui-element-plus@trial vue@^3.5.42 vue-i18n@^11.4.22 element-plus@^2.14.7
```

## 注册适配器

在 `app.mount` 之前注册适配包、i18n 与样式。

```js
import { createApp } from 'vue';
import { createI18n } from 'vue-i18n';
import { uiAdapter } from '@claritynexus/ui-element-plus';
import sharedZh from '@claritynexus/shared/locales/zh-cn';
import tableZh from '@claritynexus/xtable/locales/zh-cn';
import 'element-plus/dist/index.css';
import '@claritynexus/shared/theme/index.css';
import '@claritynexus/xtable/theme/index.css';
import '@claritynexus/ui-element-plus/theme/index.css';
import App from './App.vue';

const i18n = createI18n({ legacy: false, locale: 'zh-cn' });

i18n.global.mergeLocaleMessage('zh-cn', sharedZh);
i18n.global.mergeLocaleMessage('zh-cn', tableZh);

const app = createApp(App);

app.use(uiAdapter);
app.use(i18n);
app.mount('#app');
```

## 渲染第一张表

给表格稳定的 `row-key`。数据较少时可用 `max-height`，纵向虚拟滚动需要有效高度约束。

```:::demo vue
<script setup>
import { XTable } from '@claritynexus/xtable';

const rows = [
  {
    id: 1,
    orderNo: 'SO-260114',
    name: '伺服电机 750W',
    sku: 'MTR-750A',
    dept: '装配一线',
    owner: '陈晓雯',
    qty: 12,
    amount: 12800,
    status: '进行中',
  },
  {
    id: 2,
    orderNo: 'SO-260118',
    name: '行星减速机',
    sku: 'GBX-040',
    dept: '检测工位',
    owner: '林海',
    qty: 8,
    amount: 9600,
    status: '已完成',
  },
  {
    id: 3,
    orderNo: 'SO-260121',
    name: '工业触摸屏 10寸',
    sku: 'HMI-10',
    dept: '装配一线',
    owner: '周宁',
    qty: 20,
    amount: 18400,
    status: '进行中',
  },
  {
    id: 4,
    orderNo: 'SO-260125',
    name: '光电传感器',
    sku: 'SEN-P12',
    dept: '包装线',
    owner: '赵倩',
    qty: 60,
    amount: 7200,
    status: '已完成',
  },
  {
    id: 5,
    orderNo: 'SO-260129',
    name: '伺服驱动器',
    sku: 'DRV-750',
    dept: '装配二线',
    owner: '陈晓雯',
    qty: 12,
    amount: 15600,
    status: '待发货',
  },
  {
    id: 6,
    orderNo: 'SO-260133',
    name: '直线导轨 800mm',
    sku: 'RAIL-800',
    dept: '检测工位',
    owner: '林海',
    qty: 16,
    amount: 6400,
    status: '进行中',
  },
  {
    id: 7,
    orderNo: 'SO-260137',
    name: '气动夹爪',
    sku: 'GRP-32',
    dept: '包装线',
    owner: '赵倩',
    qty: 24,
    amount: 8640,
    status: '待发货',
  },
  {
    id: 8,
    orderNo: 'SO-260141',
    name: 'PLC 控制器',
    sku: 'PLC-1214',
    dept: '装配二线',
    owner: '周宁',
    qty: 6,
    amount: 13200,
    status: '已完成',
  },
];

const columns = [
  { prop: 'orderNo', label: '订单号', width: 118 },
  { prop: 'name', label: '物料', minWidth: 150 },
  { prop: 'dept', label: '产线', width: 110 },
  { prop: 'owner', label: '负责人', width: 96 },
  { prop: 'qty', label: '数量', width: 80 },
  { prop: 'amount', label: '金额', width: 110 },
  { prop: 'status', label: '状态', width: 96 },
];
</script>

<template>
  <XTable
    :data="rows"
    :columns="columns"
    :max-height="320"
    :pager="false"
    row-key="id"
  />
</template>
```

## 入门教程

按业务场景复制代码，再回到对应 README 查完整参数。

| 教程 | 你会完成 |
| --- | --- |
| [第一张表](/docs/guide-start) | 安装、注册、渲染，并调用实例方法 |
| [分页、排序与筛选](/docs/guide-pager) | 打开分页，启用列排序和筛选 |
| [行选择](/docs/guide-selection) | 勾选行并读取已选数据 |
| [单元格编辑与校验](/docs/guide-edit) | 进入编辑、提交修改、校验必填 |
| [树形数据](/docs/guide-tree) | 用 `children` 展示层级 |
| [虚拟滚动](/docs/guide-virtual) | 用双向虚拟滚动渲染更多行 |
| [远程分页](/docs/guide-remote) | 由应用请求当前页并回写 `data` / `total` |
| [注册插件](/docs/guide-plugins) | 了解插件授权，并在入口注册插件 |

选型与包装分档见[专业插件](/plugins)；插件许可见[许可与商业授权](/docs/licensing)。

## UI 组件库

本站示例默认使用 Antdv Next 适配包，可切换到 Element Plus 或 Naive UI 适配包。四个官方适配包（含 Mdesign3）的安装与注册见[接入说明](/docs/shared#组件库接入)。

## 选择能力

| 需求 | 阅读入口 | 示例 |
| --- | --- | --- |
| 列标题、列宽、冻结、筛选、虚拟化 | [列标题](/docs/column-headers) | [列配置示例](/demos/columns) |
| 选择、树形、分页、排序、虚拟滚动 | [行选择](/docs/row-selection) | [基础示例](/demos/data) |
| 编辑、校验、渲染、合并 | [单元格编辑](/docs/cell-editor) | [编辑示例](/demos/edit) |
| 完整配置与实例方法 | [API 参考](/docs/api) | [基础示例](/demos/data) |
| UI 控件协议、共享主题、国际化 | [共享能力](/docs/shared) | [样式示例](/demos/style) |
| 聚合、图表、下钻、远程分析 | [透视插件](/docs/pivot) | [透视示例](/demos/pivot) |
| CSV、XLSX、打印 | [导出插件](/docs/export) | [导出示例](/demos/export) |
| 多单元格复制、粘贴、填充 | [区域插件](/docs/range) | [框选示例](/demos/range) |
| 单据、BOM、受控配置 | [制造场景](/docs/manufacturing) | [单据示例](/demos/doc-line) |

## 常见接入问题

- `useUI` 报错或组件库样式缺失：见[组件库接入](/docs/shared#组件库接入)与本页「注册适配器」
- 语言文案缺失：见[国际化](/docs/shared#国际化)
- 虚拟滚动未生效：确认设置了 `height` 或 `maxHeight`，并打开 `virtualized` 或 `virtualScrollY`
- 远程分页：不要把当前页数据当作完整业务数据提交，见[远程分页](/docs/guide-remote)
- 修改列后未更新：替换顶层 `columns` 数组，见[列配置](/docs/api/columns)

## 性能与测量

开启双向虚拟滚动后，表格只挂载视窗内的行与列，滚动时按缓冲回收与补齐 DOM。行高测量、列宽解析、合并单元格与插件会叠加额外成本。

[虚拟滚动示例](/demos/virtual)按可调行列规模展示上述行为。仓库用 Playwright 生产夹具对固定场景做版本回归；方法、场景与样本见 [Virtual Scroll Baseline](../../../packages/xtable/__tests__/playwright/PERFORMANCE.md)。

## 发行与许可

试发布不代表正式发行，也不授予商业插件许可。MIT 核心与 CXCPL 插件分轨说明见站内[许可与商业授权](/docs/licensing)；仓库原文以[快速开始 · 发行说明](https://github.com/ClarityNexus/xtable/blob/main/README.md#-快速开始)与[许可与商业插件](https://github.com/ClarityNexus/xtable/blob/main/README.md#-许可与商业插件)为准。
