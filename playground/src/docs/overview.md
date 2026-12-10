# XTable 文档

面向 Vue 3 业务应用的表格组件。先接入社区核心，再按业务需求装配透视、导出、框选等独立插件。

## 接入路线

1. 在「核心表格与 API」中完成安装、UI 适配器、loading 指令和样式导入。
2. 定义 data、columns 和稳定唯一的 row-key，并设置有效高度。
3. 打开功能示例验证分页、排序、编辑和虚拟滚动。
4. 按需安装插件，在同一 Vue 应用挂载前注册，并导入插件要求的样式和语言资源。

[打开核心快速开始](../../../packages/xtable/README.md#快速开始)

## 最小表格

以下片段接续核心指南中的应用入口配置，不是独立入口。即使关闭分页也必须提供 UI 适配器。

```vue
<script setup>
import { XTable } from '@clarity/xtable';

const rows = [{ id: 1, name: '设备 A', amount: 120 }];
const columns = [
  { prop: 'name', label: '名称', flex: 1, minWidth: 160 },
  { prop: 'amount', label: '金额', width: 120, sortable: true },
];
</script>

<template>
  <XTable
    :data="rows"
    :columns="columns"
    row-key="id"
    :height="360"
    :pager="false"
    virtualized
  />
</template>
```

## 选择能力

| 需求 | 阅读入口 | 示例 |
| --- | --- | --- |
| 数据、列、编辑、选择、树形、虚拟滚动 | [核心表格](../../../packages/xtable/README.md) | [基础示例](#/examples/data) |
| UI 控件协议、共享主题、国际化 | [共享能力](../../../packages/shared/README.md) | [样式示例](#/examples/style) |
| 聚合、图表、下钻、远程分析 | [透视插件](../../../packages/plugin-pivot/README.md) | [透视示例](#/examples/pivot) |
| CSV、XLSX、打印 | [导出插件](../../../packages/plugin-export/README.md) | [导出示例](#/examples/export) |
| 多单元格复制、粘贴、填充 | [区域插件](../../../packages/plugin-range/README.md) | [框选示例](#/examples/range) |
| 单据、BOM、受控配置 | [制造场景](../../../packages/manufacturing-scenes/README.md) | [单据示例](#/examples/doc-line) |

## 大数据与受控状态

使用 shallowRef 持有大数据行数组，避免为万行数据创建深层响应式代理。虚拟滚动需要有效高度约束，大表优先使用固定布局和明确列宽。

远程模式下由业务侧处理排序、筛选和分页请求，更新 data 与 total。不要将当前页视图当作完整业务源数据提交。

外部列配置的更新入口是替换顶层 columns 数组。插件列表在 setup 时确定，变更插件需要通过组件 key 重建实例。

## 常见接入问题

| 问题               | 排查方向                                            |
| ------------------ | --------------------------------------------------- |
| useUI 抛错         | 是否通过包导出的 UI_ADAPTER_KEY 注入适配器          |
| loading 指令警告   | 是否在 app.mount 前单独注册 loading 指令            |
| 样式缺失           | 是否同时导入 shared 和 xtable 的 theme/index.css    |
| 语言文案缺失       | 是否按包深合并语言资源，而不是顶层对象展开          |
| 虚拟滚动没有效果   | 是否设置有效高度，是否启用 virtualized 或对应轴开关 |
| 修改列配置没有更新 | 是否替换 columns 顶层数组                           |

## 发行与许可

安装是否成功取决于包源权限与实际发行状态。仓库中的发布脚本不代表包已经公开发行，工程验证通过也不代表正式发布审批完成。

shared、xtable 和 master-detail 使用 MIT；其余六个插件为 UNLICENSED，公开访问配置或试发布不授予商业使用许可。制造业场景为未发布私有包。

当前核心及插件发布构建未提供 TypeScript 类型入口，源码类型契约不等于消费端类型支持。制造场景包的公开声明支持单独说明于其文档。

[查看仓库发行状态与许可](../../../README.md#发行状态)

## 文档来源

核心与插件页面直接读取对应包 README，避免维护第二套 API。可选插件属于独立仓库，其 README 中的发行描述可能与主仓同步状态不同；实际发行与许可应同时核对包清单、LICENSE、NOTICE 和主仓发行说明。
