# XTable 文档

面向 Vue 3 业务应用的表格组件。先接入社区核心，再按业务需求装配透视、导出、框选等独立插件。

## 接入路线

1. 按[核心快速开始](../../../packages/xtable/README.md#快速开始)配置应用入口并渲染第一张表格。
2. 按下方能力表打开对应示例，确认是否满足业务需求。
3. 按需安装并[注册插件](../../../packages/xtable/README.md#插件)。

## UI 组件库

本站示例默认使用 Antdv Next，可切换到 Element Plus；Mdesign3 仅提供[接入说明](../../../packages/shared/README.md#组件库接入)。

## 选择能力

| 需求 | 阅读入口 | 示例 |
| --- | --- | --- |
| 数据、列、编辑、选择、树形、虚拟滚动 | [核心表格](../../../packages/xtable/README.md) | [基础示例](#/examples/data) |
| UI 控件协议、共享主题、国际化 | [共享能力](../../../packages/shared/README.md) | [样式示例](#/examples/style) |
| 聚合、图表、下钻、远程分析 | [透视插件](../../../packages/plugin-pivot/README.md) | [透视示例](#/examples/pivot) |
| CSV、XLSX、打印 | [导出插件](../../../packages/plugin-export/README.md) | [导出示例](#/examples/export) |
| 多单元格复制、粘贴、填充 | [区域插件](../../../packages/plugin-range/README.md) | [框选示例](#/examples/range) |
| 单据、BOM、受控配置 | [制造场景](../../../packages/manufacturing-scenes/README.md) | [单据示例](#/examples/doc-line) |

## 常见接入问题

- `useUI` 报错、加载指令警告或样式缺失：[应用入口配置](../../../packages/xtable/README.md#快速开始)
- 语言文案缺失：[国际化](../../../packages/shared/README.md#国际化)
- 虚拟滚动未生效或需要接入远程分页：[分页、排序与虚拟滚动](../../../packages/xtable/README.md#分页排序与虚拟滚动)
- 修改列后未更新：[列配置](../../../packages/xtable/README.md#列配置)

远程分页时，不要把当前页数据当作完整业务数据提交。

## 发行与许可

试发布不代表正式发行，也不授予商业使用许可。请以仓库的[发行状态](../../../README.md#发行状态)和各包的[许可说明](../../../README.md#许可)为准。
