# Clarity XTable

[在线演示](https://claritynexus.github.io/xtable/) · [StackBlitz](https://claritynexus.github.io/xtable/stackblitz/) · [English](README.en.md)

<p align="center">
  <a href="https://www.npmjs.com/package/@claritynexus/xtable"><img alt="npm" src="https://img.shields.io/npm/v/@claritynexus/xtable/trial?label=npm%40trial" /></a>
  <a href="packages/xtable/LICENSE"><img alt="license" src="https://img.shields.io/badge/license-MIT%20core-green" /></a>
  <a href="https://claritynexus.github.io/xtable/"><img alt="demo" src="https://img.shields.io/badge/demo-live-blue" /></a>
  <a href="https://github.com/ClarityNexus/xtable/stargazers"><img alt="stars" src="https://img.shields.io/github/stars/ClarityNexus/xtable?style=social" /></a>
</p>

专为**单据、主数据与复杂列表**打造的 Vue 3 表格。

后台里最难的往往不是「再做一个 Table」，而是：行多了、列宽了、还要能编辑，界面却仍要像你们正在用的 Element / Ant。XTable 把双向虚拟滚动、树形、分组、编辑与列管理放进 **MIT 核心**；透视、导出、框选等进阶能力按需装插件——**引擎负责性能与编辑，皮还是你的 UI 库**。

## 适合谁

- 业务已经长在 Element Plus / Ant Design Vue 上，不想为表格整页换皮  
- 列表从「能展示」变成「要编辑、要树、要宽表长列表」  
- 希望先用开源核心上线，分析 / 导出 / 协作能力再按模块加购  

若只是分页列表和简单排序，继续用组件库自带 Table 即可。若要 Excel 式全家桶并接受独立皮肤，可看 vxe-table。XTable 站在中间这条路上：**可编辑高性能网格，外观跟现有后台一致**。

## 先看一眼

[虚拟滚动](https://claritynexus.github.io/xtable/demos/virtual/) · [树形](https://claritynexus.github.io/xtable/demos/tree/) · [编辑与拖拽](https://claritynexus.github.io/xtable/demos/edit/) · [基础表](https://claritynexus.github.io/xtable/demos/data/) · [StackBlitz 试玩](https://claritynexus.github.io/xtable/stackblitz/)

## 三分钟接入

```bash
pnpm add @claritynexus/xtable@trial @claritynexus/shared@trial vue@^3.5.42 vue-i18n@^11.4.22 element-plus@2.14.7
```

在 `app.mount` 前挂上 UI 适配器与样式（即使关闭分页也需要适配器）：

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

```vue
<script setup>
import { XTable } from '@claritynexus/xtable';

const rows = [
  { id: 1, name: '设备 A', amount: 120 },
  { id: 2, name: '设备 B', amount: 240 },
];
const columns = [
  { prop: 'name', label: '名称', width: 180 },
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

用稳定的 `row-key`，并给表格明确高度，纵向虚拟滚动才会生效。更完整的适配器映射见 [核心快速开始](packages/xtable/README.md#快速开始)。

## 核心里有什么（MIT）

面向真实业务表，而不是演示级清单：

| 你要做的事 | 核心怎么支撑 |
| --- | --- |
| 行多、列宽仍顺滑 | 双向虚拟滚动；可视区外不进 DOM |
| 单据 / BOM / 组织树 | 树形、懒加载、行分组、展开行 |
| 现场改数 | 单元格编辑、校验、撤销重做、键盘与右键 |
| 列随业务变 | 显隐、顺序、宽度、冻结、行列拖拽 |
| 接远程接口 | 本地或远程分页、排序筛选；大数据可走 Worker |
| 多语言产品 | `zh-cn` / `en-us` / `it-it` |

## 再往上：按插件装配

需要透视分析、导入导出、区域框选、查找替换、条件格式、迷你图或主从表时，装对应 **CXCPL** 插件即可，不必把能力全塞进核心包。插件不在公共 npm，授权与价目见 [商业授权](docs/plugin-commercial-licensing.md)。

| 场景 | 插件 |
| --- | --- |
| 多维汇总 / 下钻 | `@claritynexus/plugin-pivot` |
| CSV / XLSX / 打印 | `@claritynexus/plugin-export` |
| 复制粘贴、填充、选区统计 | `@claritynexus/plugin-range` |
| 表内查找替换 | `@claritynexus/plugin-find` |
| 色阶、数据条、图标集 | `@claritynexus/plugin-format` |
| 单元格迷你图 | `@claritynexus/plugin-sparkline` |
| 主表展开子表 | `@claritynexus/plugin-master-detail` |

## 许可

- `@claritynexus/shared`、`@claritynexus/xtable` — **MIT**，公共 npm `trial` 可装  
- 七个插件与制造场景 — **CXCPL v1**（[全文](docs/licenses/COMMERCIAL-PLUGIN-LICENSE.md) · [价目](docs/plugin-commercial-licensing.md)）

正式发行审批仍为 `pending`；试发布不授予插件商业许可。贡献、工作区与发行细节见下方。

<details>
<summary>开发者：仓库结构、本地开发与发行</summary>

| 包 | 说明 | 许可 |
| --- | --- | --- |
| `@claritynexus/shared` | 虚拟滚动、DOM 工具、国际化、类型协议 | MIT |
| `@claritynexus/xtable` | 社区核心表格 | MIT |
| `@claritynexus/plugin-*` | 可选能力包 | CXCPL |

另有 [`devkit/`](devkit/README.md)、[`site/`](site/README.md)，不发布到 npm。

主仓跟踪 shared 与 xtable；插件与制造场景按需 clone 到 `packages/` 后：

```bash
pnpm install && pnpm build && pnpm test && pnpm verify:delivery
```

性能场景见 [PERFORMANCE.md](packages/xtable/__tests__/browser/PERFORMANCE.md)；`pnpm benchmark:xtable` 需完整工作区。基准不构成容量承诺。

当前发布包尚未提供 TypeScript 类型入口。API 以各包 README 为准。

发行：核心可走 `release:npm` / `release:midea`（trial）；插件仅约定私有渠道，禁止公共 npm。不要绕过 [`devkit/verify/release-approval.mjs`](devkit/verify/release-approval.mjs)。

</details>

---

若 XTable 对你有用，欢迎 Star，并在 Issue 里留下你的场景。
