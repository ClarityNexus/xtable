# XTable 文档

面向 Vue 3 业务应用的表格组件。先接入社区核心，再按业务需求装配透视、导出、框选等独立插件。

选型与包装分档见[专业插件](/plugins)；具体安装与 API 见侧栏「专业插件」各篇。插件许可见[许可与商业授权](/docs/licensing)。

## 接入路线

1. 按[核心快速开始](../../../packages/xtable/README.md#快速开始)配置应用入口并渲染第一张表格。
2. 按下方能力表打开对应示例，确认是否满足业务需求。
3. 按需安装并[注册插件](../../../packages/xtable/README.md#插件)。

## UI 组件库

本站示例默认使用 Antdv Next 适配包，可切换到 Element Plus 或 Naive UI 适配包。四个官方适配包（含 Mdesign3）的安装与注册见[接入说明](../../../packages/shared/README.md#组件库接入)。

## 选择能力

| 需求 | 阅读入口 | 示例 |
| --- | --- | --- |
| 数据、列、编辑、选择、树形、虚拟滚动 | [核心表格](../../../packages/xtable/README.md) | [基础示例](/demos/data) |
| UI 控件协议、共享主题、国际化 | [共享能力](../../../packages/shared/README.md) | [样式示例](/demos/style) |
| 聚合、图表、下钻、远程分析 | [透视插件](../../../packages/plugin-pivot/README.md) | [透视示例](/demos/pivot) |
| CSV、XLSX、打印 | [导出插件](../../../packages/plugin-export/README.md) | [导出示例](/demos/export) |
| 多单元格复制、粘贴、填充 | [区域插件](../../../packages/plugin-range/README.md) | [框选示例](/demos/range) |
| 单据、BOM、受控配置 | [制造场景](../../../packages/manufacturing-scenes/README.md) | [单据示例](/demos/doc-line) |

## 性能与测量

开启双向虚拟滚动后，表格只挂载视窗内的行与列，滚动时按缓冲回收与补齐 DOM；数据规模不应再线性放大整表节点数。行高测量、列宽解析、合并单元格与插件会叠加额外成本，这些路径由对应示例与单元 / 浏览器测试覆盖。

[虚拟滚动示例](/demos/virtual)按可调行列规模展示上述行为，用来核对目标数量级下的滚动与交互。仓库用 Playwright 生产夹具对 tall / wide 等固定场景做挂载、滚动、卸载的版本回归；需要与其他虚拟化实现对照时，同一文档给出夹具边界与复现命令。方法、场景与样本见 [Virtual Scroll Baseline](../../../packages/xtable/__tests__/playwright/PERFORMANCE.md)。

## 常见接入问题

- `useUI` 报错或组件库样式缺失：[组件库接入](../../../packages/shared/README.md#组件库接入)；入口整体写法见[应用入口配置](../../../packages/xtable/README.md#快速开始)
- 语言文案缺失：[国际化](../../../packages/shared/README.md#国际化)
- 虚拟滚动未生效或需要接入远程分页：[分页、排序与虚拟滚动](../../../packages/xtable/README.md#分页排序与虚拟滚动)
- 修改列后未更新：[列配置](../../../packages/xtable/README.md#列配置)
- 性能数字或对比方法：[性能与测量](#性能与测量)

远程分页时，不要把当前页数据当作完整业务数据提交。

## 发行与许可

试发布不代表正式发行，也不授予商业插件许可。MIT 核心与 CXCPL 插件分轨说明见站内[许可与商业授权](/docs/licensing)；仓库原文以[快速开始 · 发行说明](https://github.com/ClarityNexus/xtable/blob/main/README.md#-快速开始)与[许可与商业插件](https://github.com/ClarityNexus/xtable/blob/main/README.md#-许可与商业插件)为准。
