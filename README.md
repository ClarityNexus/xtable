<div align="center">

<a href="https://claritynexus.github.io/xtable/">
  <img src=".github/assets/hero.svg" alt="Clarity XTable — Vue 3 企业级数据表格" width="100%" />
</a>

<br />
<br />

<a href="README.en.md"><img src="https://img.shields.io/badge/English-1A4BE0?style=flat-square" alt="English" /></a>
<a href="README.md"><img src="https://img.shields.io/badge/%E7%AE%80%E4%BD%93%E4%B8%AD%E6%96%87-0E2A7A?style=flat-square" alt="简体中文" /></a>

<br />
<br />

<a href="https://claritynexus.github.io/xtable/"><img src="https://img.shields.io/badge/%F0%9F%8C%90_%E5%AE%98%E7%BD%91_%26_%E5%9C%A8%E7%BA%BF%E7%A4%BA%E4%BE%8B-1A4BE0?style=for-the-badge" alt="官网与在线示例" /></a>
<a href="https://claritynexus.github.io/xtable/stackblitz/"><img src="https://img.shields.io/badge/%E2%9A%A1_StackBlitz_%E5%9C%A8%E7%BA%BF%E8%AF%95%E7%8E%A9-1389FD?style=for-the-badge" alt="StackBlitz 在线试玩" /></a>
<a href="#-快速开始"><img src="https://img.shields.io/badge/%F0%9F%9A%80_%E5%BF%AB%E9%80%9F%E5%BC%80%E5%A7%8B-0A0A0A?style=for-the-badge" alt="快速开始" /></a>

<br />
<br />

<img src="https://img.shields.io/npm/v/@claritynexus/xtable/trial?label=npm%20trial&color=1A4BE0" alt="npm trial" />
<img src="https://img.shields.io/badge/%E6%A0%B8%E5%BF%83%E8%AE%B8%E5%8F%AF-MIT-1239B8" alt="核心许可 MIT" />
<img src="https://img.shields.io/badge/Vue-3.5%2B-42b883?logo=vuedotjs&logoColor=white" alt="Vue 3.5+" />
<img src="https://img.shields.io/badge/i18n-%E4%B8%AD%20%2F%20EN%20%2F%20IT-2F5FF0" alt="国际化" />
<img src="https://img.shields.io/badge/pnpm-monorepo-F69220?logo=pnpm&logoColor=white" alt="pnpm monorepo" />

<br />
<br />

<strong>Vue 3 高性能企业级表格</strong> —— 双向虚拟滚动 · 可编辑 · 树形分组 · 透视分析<br />
MIT 社区核心 + 七个可选商业能力包，UI 库无关，随应用一起长大。

<br />
<br />

[✨ 功能特性](#-功能特性) · [📸 在线示例](#-在线示例) · [📦 包结构](#-包结构) · [🚀 快速开始](#-快速开始) · [🔌 商业插件](#-商业插件) · [🛠 开发指南](#-开发指南) · [📋 发行状态](#-发行状态)

</div>

<br />

> [!TIP]
> **先看效果再决定**：打开 **[官网演示](https://claritynexus.github.io/xtable/)** 即可交互体验；想改代码马上跑，用 **[StackBlitz 最小示例](https://claritynexus.github.io/xtable/stackblitz/)**（公共 npm，无需 clone 本仓）。

## ✨ 功能特性

| | |
| --- | --- |
| ⚡ **双向虚拟滚动** — 行、列同时虚拟化，十万级数据流畅滚动，固定列、多级表头、单元格合并照常可用 | ✎ **编辑与校验** — 单元格编辑、编辑校验、撤销重做、右键菜单、完整键盘导航 |
| 🌲 **树形与分组** — 树形数据、懒加载、行分组、展开行与汇总行 | 🔍 **排序筛选** — 本地或远程分页、排序筛选，大数据量走 Worker 不阻塞 UI |
| 🧊 **列管理** — 列显隐、顺序、宽度、冻结，行列拖拽 | 🎛 **UI 库无关** — 通过适配器接入 Element Plus 或任意 UI 库，样式随主题定制 |
| 🌍 **国际化** — `zh-cn` / `en-us` / `it-it`，应用级或实例级配置 | 🧩 **插件化** — 透视、导出、框选、查找、条件格式、迷你图、主从表按需接入 |

## 📸 在线示例

<div align="center">
  <a href="https://claritynexus.github.io/xtable/">
    <img src=".github/assets/home.png" alt="Clarity XTable 官网首页" width="100%" />
  </a>
  <br />
  <sub>官网首页 · 实时渲染的可交互表格 —— <a href="https://claritynexus.github.io/xtable/">claritynexus.github.io/xtable</a></sub>
</div>

<br />

| [⚡ 虚拟滚动](https://claritynexus.github.io/xtable/demos/virtual/) | [🌲 树形数据](https://claritynexus.github.io/xtable/demos/tree/) |
| :---: | :---: |
| [![虚拟滚动示例](.github/assets/demo-virtual.png)](https://claritynexus.github.io/xtable/demos/virtual/) | [![树形数据示例](.github/assets/demo-tree.png)](https://claritynexus.github.io/xtable/demos/tree/) |
| [✎ 编辑与拖拽](https://claritynexus.github.io/xtable/demos/edit/) | [📊 透视分析](https://claritynexus.github.io/xtable/demos/pivot/) |
| [![编辑与拖拽示例](.github/assets/demo-edit.png)](https://claritynexus.github.io/xtable/demos/edit/) | [![透视分析示例](.github/assets/demo-pivot.png)](https://claritynexus.github.io/xtable/demos/pivot/) |

更多：[区域框选](https://claritynexus.github.io/xtable/demos/range/) · [基础表格](https://claritynexus.github.io/xtable/demos/data/) · [全部示例](https://claritynexus.github.io/xtable/demos/data/) · [StackBlitz 试玩](https://claritynexus.github.io/xtable/stackblitz/)

## 📦 包结构

社区核心（MIT，公共 npm `trial` 试发布）：

| 包 | 说明 | 许可 |
| --- | --- | --- |
| [`@claritynexus/xtable`](packages/xtable/README.md) | 社区核心表格：双向虚拟滚动、树形、分组、编辑、排序筛选、列管理、键盘导航 | ![MIT](https://img.shields.io/badge/MIT-1239B8?style=flat-square) |
| [`@claritynexus/shared`](packages/shared/README.md) | 共享基础设施：虚拟滚动、DOM 工具、国际化、类型协议 | ![MIT](https://img.shields.io/badge/MIT-1239B8?style=flat-square) |

可选能力包（CXCPL v1 商业许可，授权后经私有渠道获取）：

| 包 | 说明 |
| --- | --- |
| `@claritynexus/plugin-pivot` | 透视分析：十四聚合、派生分析、图表、下钻、远程协议 |
| `@claritynexus/plugin-export` | CSV 下载、XLSX 导入导出、打印 |
| `@claritynexus/plugin-range` | 区域框选：复制粘贴、填充、统计、图表 |
| `@claritynexus/plugin-find` | 查找替换 |
| `@claritynexus/plugin-format` | 条件格式：规则、数据条、色阶、图标集 |
| `@claritynexus/plugin-sparkline` | 单元格迷你图 |
| `@claritynexus/plugin-master-detail` | 主从表格：懒加载子表、实例内缓存 |

仓库另含私有工作区包（不发布到 npm）：[`devkit/`](devkit/README.md) 构建 / 测试 / 交付校验工具，[`site/`](site/README.md) 产品站点（文档、示例与浏览器验证宿主）。

## 🚀 快速开始

### 1. 安装

在现有 Vue 3 应用中安装 trial 包与 Element Plus：

```bash
pnpm add @claritynexus/xtable@trial @claritynexus/shared@trial vue@^3.5.42 vue-i18n@^11.4.22 element-plus@2.14.7
```

不想本地安装？打开 [StackBlitz 最小示例](https://claritynexus.github.io/xtable/stackblitz/)。

> [!NOTE]
> 公共 npm 试发布范围仅限 MIT 核心包（`trial` 标签，发布压缩包不含 sourcemap）。七个插件适用 CXCPL，**不能**从公共 npm 安装，授权后按约定私有渠道获取，详见[商业插件](#-商业插件)与[发行状态](#-发行状态)。

### 2. 配置 UI 适配器

在 `main.js` 中、`app.mount` 之前注册 UI 适配器、`loading` 指令、国际化与样式。**即使关闭分页也需要 UI 适配器**；启用更多功能时按[核心适配器示例](packages/xtable/README.md#快速开始)继续扩展组件映射。

```js
import { createApp } from 'vue';
import { ElInput, ElLoadingDirective } from 'element-plus';
import { createI18n } from 'vue-i18n';
import { UI_ADAPTER_KEY } from '@claritynexus/shared';
import sharedZh from '@claritynexus/shared/locales/zh-cn';
import tableZh from '@claritynexus/xtable/locales/zh-cn';
import 'element-plus/dist/index.css';
import '@claritynexus/shared/theme/index.css';
import '@claritynexus/xtable/theme/index.css';
import App from './App.vue';

const i18n = createI18n({ legacy: false, locale: 'zh-cn' });
i18n.global.mergeLocaleMessage('zh-cn', sharedZh);
i18n.global.mergeLocaleMessage('zh-cn', tableZh);

const app = createApp(App);
app.provide(UI_ADAPTER_KEY, { Input: ElInput });
app.directive('loading', ElLoadingDirective);
app.use(i18n);
app.mount('#app');
```

### 3. 渲染表格

`App.vue`：

```vue
<script setup>
import { XTable } from '@claritynexus/xtable';

const rows = [
  { id: 'a1', name: '组件一', quantity: 120 },
  { id: 'a2', name: '组件二', quantity: 240 },
];
const columns = [
  { prop: 'name', label: '组件', width: 180 },
  { prop: 'quantity', label: '数量', width: 120 },
];
</script>

<template>
  <XTable
    :data="rows"
    :columns="columns"
    :height="360"
    :pager="false"
    row-key="id"
    virtualized
  />
</template>
```

使用稳定的 `row-key` 并约束表格高度以启用纵向虚拟化。树形数据放入 `children`；可编辑列通过 `component` 提供编辑器并设置表格 `editable` 模式。trial 包尚未提供 TypeScript 类型入口。

### 🌍 国际化

支持 `zh-cn`、`en-us`、`it-it`。各包语言资源按职责独立提供，应用按需深合并（见上方 `main.js`）；接入私有插件时再合并对应语言资源，sparkline、master-detail 无自有语言资源。详见各包 README。

## 🔌 商业插件

七个能力包适用 **CXCPL v1** 商业许可：不在公共 npm 发布，商业授权后按约定私有渠道获取。

- 📄 [CXCPL v1 许可全文](docs/licenses/COMMERCIAL-PLUGIN-LICENSE.md)
- 💰 [价目与授权说明](docs/plugin-commercial-licensing.md)（建议价为上市价，正式以订单或约定为准）
- 🧾 [订单 / 部署加购](docs/sales/README.md)
- 🔑 [密钥操作（仪式 / 签发 / 吊销）](docs/plugin-license-ops.md)

## 🛠 开发指南

主仓只跟踪 `@claritynexus/shared` 与 `@claritynexus/xtable`。可选插件与制造场景为独立私有仓，按需 clone 到 `packages/`（目录名与仓库名一致）。

<details>
<summary><strong>展开：私有仓 clone、常用命令与工程校验</strong></summary>

<br />

| 场景 | 插件 |
| --- | --- |
| 多维汇总 / 下钻 | `@claritynexus/plugin-pivot` |
| CSV / XLSX / 打印 | `@claritynexus/plugin-export` |
| 复制粘贴、填充、选区统计 | `@claritynexus/plugin-range` |
| 表内查找替换 | `@claritynexus/plugin-find` |
| 色阶、数据条、图标集 | `@claritynexus/plugin-format` |
| 单元格迷你图 | `@claritynexus/plugin-sparkline` |
| 主表展开子表 | `@claritynexus/plugin-master-detail` |

```bash
pnpm install           # 安装依赖
pnpm dev               # 本地站点（文档 + 示例）
pnpm build             # 构建所有包的运行时产物
pnpm test              # 聚合单元测试（配置见 devkit）
pnpm verify:delivery   # 完整集成验证（含单元测试）
pnpm benchmark:pivot   # 各包另有 benchmark / benchmark:save / benchmark:check
```

- 本地启动 `pnpm dev` 后，通过顶栏「文档」或 `https://localhost:3100/docs/overview` 浏览接入指南、包 API 与插件文档，支持搜索、代码复制和示例跳转。文档直接复用各包 README，维护方式见[站点文档](site/README.md#文档站)。
- 类型契约维护在各包 `src/types.ts` 与源码 JSDoc，跨包引用走 `@claritynexus/shared/types` 等包路径。当前构建不生成类型声明，发布包尚未提供 TypeScript 类型入口。
- `pnpm verify:consumer` 验证实际打包内容、插件独立安装、ESM/CJS 加载、样式及 Worker 执行，不包含 TypeScript 类型检查。
- 工作区工具集中在私有包 `@claritynexus/devkit`（[`devkit/`](devkit/README.md)）：产品包通过 `@claritynexus/devkit/build`、`@claritynexus/devkit/config`、`@claritynexus/devkit/vitest/config` 等子路径接入；根脚本以 `node devkit/...` 调用校验工具。
- `verify:delivery` 包含包构建、单元测试、打包消费者、示例构建、浏览器测试和交付审计；**工程验证通过不等于发布审批完成**。
- 性能基准：仓库内置[核心 benchmark 脚本](packages/xtable/benchmark.mjs)，在配置好的开发工作区运行 `pnpm benchmark:xtable`，记录结果时附上 commit、Node 版本与硬件；浏览器虚拟滚动测量见 [Playwright 性能场景](packages/xtable/__tests__/playwright/performance-virtual-scroll.spec.mjs)。基准与在线示例相互独立，不构成对应用容量的保证。

</details>

## 📋 发行状态

- 仓库根包为私有 monorepo。`@claritynexus/shared` 与 `@claritynexus/xtable` 可走 `release:midea` / `release:npm`（`trial`），目标分别为 midea 私有源与 `https://registry.npmjs.org/`。
- 七个商业插件仅可 `pnpm release:plugins:midea`（或各包 `release:midea`）发往 midea 私有源的 `trial` 标签，**禁止公共 npm**；`manufacturing-scenes` 不发布。消费方安装命令与 registry URL 见[价目与授权说明](docs/plugin-commercial-licensing.md)。
- 正式审批状态仍为 `pending`：beta、alpha、rc 和 release dry-run 脚本走正式审批校验，当前会被阻止。**试发布不授予商业使用许可**；不要绕过 [`devkit/verify/release-approval.mjs`](devkit/verify/release-approval.mjs)，也不要把裸 `pnpm publish` / `npm publish` 当作已验证的发布流程。
- 发行脚本使用 `pnpm publish` 以改写 `workspace:*`，涉及版本、提交、标签和推送，执行前需另行确认授权。发布压缩包通过 `files` 排除 `**/*.map`。脚本配置不证明已经发布或具备 registry 权限。

## 📄 许可

| 范围 | 许可 |
| --- | --- |
| [`@claritynexus/xtable`](packages/xtable/LICENSE) · [`@claritynexus/shared`](packages/shared/LICENSE) | **MIT** |
| 七个插件与制造场景附加包 | **CXCPL v1** — [全文](docs/licenses/COMMERCIAL-PLUGIN-LICENSE.md) · [价目](docs/plugin-commercial-licensing.md) · [订单 / 部署加购](docs/sales/README.md) · [密钥操作](docs/plugin-license-ops.md) |

<br />

<div align="center">

<a href="https://claritynexus.github.io/xtable/"><img src="https://img.shields.io/badge/%F0%9F%8C%90_claritynexus.github.io%2Fxtable-1A4BE0?style=for-the-badge" alt="官网" /></a>

<br />
<br />

<sub>Clarity XTable · 让每一行数据都清晰可见</sub>

</div>
