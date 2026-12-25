<div align="center">

<a href="https://claritynexus.github.io/xtable/">
  <img src=".github/assets/hero.svg" alt="Clarity XTable — Vue 3 企业级高性能数据表格" width="100%" />
</a>

<p>
  <a href="README.en.md"><img src="https://img.shields.io/badge/English-1A4BE0?style=flat-square" alt="English" /></a>
  <a href="README.md"><img src="https://img.shields.io/badge/%E7%AE%80%E4%BD%93%E4%B8%AD%E6%96%87-0E2A7A?style=flat-square" alt="简体中文" /></a>
</p>

<p>
  <a href="https://claritynexus.github.io/xtable/"><img src="https://img.shields.io/badge/%F0%9F%8C%90_%E5%AE%98%E7%BD%91_%26_%E5%9C%A8%E7%BA%BF%E7%A4%BA%E4%BE%8B-1A4BE0?style=for-the-badge" alt="官网与在线示例" /></a>
  <a href="https://claritynexus.github.io/xtable/stackblitz/"><img src="https://img.shields.io/badge/%E2%9A%A1_StackBlitz_%E5%9C%A8%E7%BA%BF%E8%AF%95%E7%8E%A9-1389FD?style=for-the-badge" alt="StackBlitz 在线试玩" /></a>
  <a href="#-快速开始"><img src="https://img.shields.io/badge/%F0%9F%9A%80_%E5%BF%AB%E9%80%9F%E5%BC%80%E5%A7%8B-0A0A0A?style=for-the-badge" alt="快速开始" /></a>
</p>

<p>
  <a href="https://github.com/ClarityNexus/xtable/stargazers"><img src="https://img.shields.io/github/stars/ClarityNexus/xtable?style=flat&color=1A4BE0" alt="GitHub stars" /></a>
  <img src="https://img.shields.io/npm/v/@claritynexus/xtable/trial?label=npm%20trial&color=1A4BE0" alt="npm trial" />
  <img src="https://img.shields.io/badge/%E6%A0%B8%E5%BF%83%E8%AE%B8%E5%8F%AF-MIT-1239B8" alt="核心许可 MIT" />
  <img src="https://img.shields.io/badge/Vue-3.5%2B-42b883?logo=vuedotjs&logoColor=white" alt="Vue 3.5+" />
  <img src="https://img.shields.io/badge/i18n-%E4%B8%AD%20%2F%20EN%20%2F%20IT-2F5FF0" alt="国际化" />
</p>

<strong>Vue 3 企业级高性能数据表格</strong> —— 双向虚拟滚动 · 可编辑 · 树形与分组<br /> MIT 核心可商用进产品；透视、导出等七个能力包另行授权。编辑控件通过适配器复用现有 UI 库。

</div>

> [!TIP] > **先看效果再决定**：[官网演示](https://claritynexus.github.io/xtable/) 可交互体验；[StackBlitz 最小示例](https://claritynexus.github.io/xtable/stackblitz/) 基于公共 npm，无需 clone。

## ✨ 功能特性

|  |  |
| --- | --- |
| ⚡ **双向虚拟滚动** — 行、列同时虚拟化，十万行量级只渲染可视区域；固定列、多级表头、单元格合并仍然可用 | ✎ **编辑与校验** — 单元格编辑、校验、撤销重做、右键菜单、键盘导航 |
| 🌲 **树形与分组** — 树形数据、懒加载、行分组、展开行与汇总行 | 🔍 **排序筛选** — 本地或远程分页、排序筛选；大数据量走 Worker，不阻塞 UI |
| 🧊 **列管理** — 列显隐、顺序、宽度、冻结，以及行列拖拽 | 🎛 **UI 适配器** — 官方适配 Element Plus、Antdv Next、Naive UI 与 Mdesign3，编辑控件沿用现有组件 |
| 🌍 **国际化** — `zh-cn` / `en-us` / `it-it`，应用级或实例级 | 🧩 **插件化** — 透视、导出、框选、查找、条件格式、迷你图、主从表按需接入 |

## 📸 在线示例

<div align="center">
  <a href="https://claritynexus.github.io/xtable/">
    <img src=".github/assets/home.png" alt="Clarity XTable 官网首页" width="100%" />
  </a>
  <br />
  <sub><a href="https://claritynexus.github.io/xtable/">claritynexus.github.io/xtable</a></sub>
</div>

| [⚡ 虚拟滚动](https://claritynexus.github.io/xtable/demos/virtual/) | [🌲 树形数据](https://claritynexus.github.io/xtable/demos/tree/) |
| :-: | :-: |
| [![虚拟滚动示例](.github/assets/demo-virtual.png)](https://claritynexus.github.io/xtable/demos/virtual/) | [![树形数据示例](.github/assets/demo-tree.png)](https://claritynexus.github.io/xtable/demos/tree/) |
| [✎ 编辑与拖拽](https://claritynexus.github.io/xtable/demos/edit/) | [📊 透视分析](https://claritynexus.github.io/xtable/demos/pivot/) |
| [![编辑与拖拽示例](.github/assets/demo-edit.png)](https://claritynexus.github.io/xtable/demos/edit/) | [![透视分析示例](.github/assets/demo-pivot.png)](https://claritynexus.github.io/xtable/demos/pivot/) |

更多：[区域框选](https://claritynexus.github.io/xtable/demos/range/) · [基础表格](https://claritynexus.github.io/xtable/demos/data/)

## 📦 包结构

| 包 | 说明 | 许可 |
| --- | --- | --- |
| [`@claritynexus/xtable`](packages/xtable/README.md) | 核心表格：双向虚拟滚动、树形、分组、编辑、排序筛选、列管理、键盘导航 | MIT |
| [`@claritynexus/shared`](packages/shared/README.md) | 共享工具与类型：虚拟滚动、DOM 工具、国际化 | MIT |
| [`@claritynexus/ui-element-plus`](packages/ui/element-plus/README.md) / [`ui-antdv-next`](packages/ui/antdv-next/README.md) / [`ui-naive-ui`](packages/ui/naive-ui/README.md) / `ui-mdesign3` | 组件库适配包，安装后即可注入表格控件 | MIT |
| `@claritynexus/plugin-*`（7） | 透视 / 导出 / 框选 / 查找 / 条件格式 / 迷你图 / 主从表 | CXCPL |

插件包名与能力见[价目与授权说明](docs/plugin-commercial-licensing.md)。

## 🚀 快速开始

### 1. 安装

```bash
pnpm add @claritynexus/xtable@trial @claritynexus/shared@trial @claritynexus/ui-element-plus@trial vue@^3.5.42 vue-i18n@^11.4.22 element-plus@^2.14.7
```

> [!NOTE] 公共 npm 仅有 MIT 包（核心、共享包，以及 Element Plus / Antdv Next / Naive UI 适配包，`trial` 标签，无 sourcemap）。`@claritynexus/ui-mdesign3` 与七个插件都不能从公共 npm 安装；Mdesign3 适配包走 midea 源，插件为 CXCPL，授权后经私有渠道获取。正式版尚未发布；**trial 仅供试用，不授予商业许可**。

### 2. 注册 UI 适配包

在 `app.mount` 之前注册适配包、i18n 与样式。**关闭分页也需要适配器**。也可改用 `@claritynexus/ui-antdv-next`、`@claritynexus/ui-naive-ui` 或 `@claritynexus/ui-mdesign3`（后者不从公共 npm 安装）。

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

### 3. 渲染表格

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

使用稳定的 `row-key` 并约束高度以启用纵向虚拟化。树形数据放 `children`；可编辑列用 `component` 编辑器并开启表格 `editable`。trial 包暂无 TypeScript 类型入口。语言资源按包合并（见上方入口代码）；`zh-cn` / `en-us` / `it-it` 细节见各包 README。

## 📄 许可与商业插件

| 范围 | 许可 |
| --- | --- |
| [`xtable`](packages/xtable/LICENSE) · [`shared`](packages/shared/LICENSE) · UI 适配包（[Element Plus](packages/ui/element-plus/LICENSE) / [Antdv Next](packages/ui/antdv-next/LICENSE) / [Naive UI](packages/ui/naive-ui/LICENSE) / Mdesign3） | **MIT** |
| 七个插件与制造场景包 | **CXCPL v1** |

- [CXCPL v1 全文](docs/licenses/COMMERCIAL-PLUGIN-LICENSE.md) · [价目与授权](docs/plugin-commercial-licensing.md) · [订单 / 部署加购](docs/sales/README.md)

## 🤝 贡献

欢迎提交 issue 与 pull request。环境准备、检查命令和 PR 约定见 [CONTRIBUTING.md](CONTRIBUTING.md)。

## 🛠 开发

本仓是 pnpm monorepo，跟踪 `@claritynexus/shared`、`@claritynexus/xtable` 与 Element Plus / Antdv Next / Naive UI 适配包。`@claritynexus/ui-mdesign3`、插件与制造场景在独立私有仓；Mdesign3 适配包 clone 到 `packages/ui/mdesign3`，其余 clone 到 `packages/`（目录名与仓库名一致）。

<details>
<summary><strong>常用命令与工程校验</strong></summary>

```bash
pnpm install
pnpm dev               # 本地站点（文档 + 示例）→ https://localhost:3100/docs/overview
pnpm build
pnpm test
pnpm verify:delivery   # 完整集成验证（≠ 发布审批）
```

- 文档复用各包 README，维护见[站点文档](site/README.md#文档站)。
- 工具集中在 [`devkit/`](devkit/README.md) 与 [`site/`](site/README.md)；核心、共享包与 Element Plus / Antdv Next / Naive UI 适配包可发公共 npm（`trial`），Mdesign3 适配包与插件仅私有源。勿绕过 [`devkit/verify/release-approval.mjs`](devkit/verify/release-approval.mjs)。
- 基准：`pnpm benchmark:xtable`；浏览器场景见 [Playwright](packages/xtable/__tests__/playwright/performance-virtual-scroll.spec.mjs)。

</details>

---

<div align="center">
<sub>Clarity XTable · 面向宽表与长列表的可编辑表格</sub>
</div>
