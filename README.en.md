<div align="center">

<a href="https://claritynexus.github.io/xtable/">
  <img src=".github/assets/hero.svg" alt="Clarity XTable — Vue 3 enterprise-grade high-performance data grid" width="100%" />
</a>

<p>
  <a href="README.en.md"><img src="https://img.shields.io/badge/English-0E2A7A?style=flat-square" alt="English" /></a>
  <a href="README.md"><img src="https://img.shields.io/badge/%E7%AE%80%E4%BD%93%E4%B8%AD%E6%96%87-1A4BE0?style=flat-square" alt="简体中文" /></a>
</p>

<p>
  <a href="https://claritynexus.github.io/xtable/"><img src="https://img.shields.io/badge/%F0%9F%8C%90_Website_%26_Live_Demos-1A4BE0?style=for-the-badge" alt="Website and live demos" /></a>
  <a href="https://claritynexus.github.io/xtable/stackblitz/"><img src="https://img.shields.io/badge/%E2%9A%A1_Try_on_StackBlitz-1389FD?style=for-the-badge" alt="Try on StackBlitz" /></a>
  <a href="#-quick-start"><img src="https://img.shields.io/badge/%F0%9F%9A%80_Quick_Start-0A0A0A?style=for-the-badge" alt="Quick start" /></a>
</p>

<p>
  <a href="https://github.com/ClarityNexus/xtable/stargazers"><img src="https://img.shields.io/github/stars/ClarityNexus/xtable?style=flat&color=1A4BE0" alt="GitHub stars" /></a>
  <img src="https://img.shields.io/npm/v/@claritynexus/xtable/trial?label=npm%20trial&color=1A4BE0" alt="npm trial" />
  <img src="https://img.shields.io/badge/core%20license-MIT-1239B8" alt="Core license MIT" />
  <img src="https://img.shields.io/badge/Vue-3.5%2B-42b883?logo=vuedotjs&logoColor=white" alt="Vue 3.5+" />
  <img src="https://img.shields.io/badge/i18n-ZH%20%2F%20EN%20%2F%20IT-2F5FF0" alt="i18n" />
</p>

<strong>Vue 3 enterprise-grade high-performance data grid</strong> — two-way virtualization · editable · tree &amp; grouping<br />
The MIT core is free to ship in products. Seven capability packs, including pivot and export, are licensed separately. Editors reuse your existing UI library through an adapter.

</div>

> [!TIP]
> **Try the demo first**: the [live demo](https://claritynexus.github.io/xtable/) is interactive; the [StackBlitz starter](https://claritynexus.github.io/xtable/stackblitz/) uses public npm, no clone required. The demo site UI is currently Chinese.

## ✨ Features

| | |
| --- | --- |
| ⚡ **Two-way virtualization** — rows and columns together; at 100k-row scale only the viewport is rendered, with pinned columns, multi-level headers, and cell merging still available | ✎ **Editing & validation** — cell editing, validation, undo / redo, context menus, keyboard navigation |
| 🌲 **Tree & grouping** — tree rows, lazy loading, row grouping, expandable and summary rows | 🔍 **Sort & filter** — local or remote pagination, sorting and filtering; large datasets run in a Worker and do not block the UI |
| 🧊 **Column management** — visibility, order, width, freezing, and row & column drag | 🎛 **UI adapter** — official adapters for Element Plus, Antdv Next, Naive UI and Mdesign3; editors reuse your existing components |
| 🌍 **Internationalization** — `zh-cn` / `en-us` / `it-it`, app-level or per-instance | 🧩 **Plugins** — pivot, export, range selection, find, conditional formatting, sparklines, and master-detail, opt in as needed |

## 📸 Live demos

<div align="center">
  <a href="https://claritynexus.github.io/xtable/">
    <img src=".github/assets/home.png" alt="Clarity XTable website homepage" width="100%" />
  </a>
  <br />
  <sub><a href="https://claritynexus.github.io/xtable/">claritynexus.github.io/xtable</a></sub>
</div>

| [⚡ Virtual scrolling](https://claritynexus.github.io/xtable/demos/virtual/) | [🌲 Tree data](https://claritynexus.github.io/xtable/demos/tree/) |
| :---: | :---: |
| [![Virtual scrolling demo](.github/assets/demo-virtual.png)](https://claritynexus.github.io/xtable/demos/virtual/) | [![Tree data demo](.github/assets/demo-tree.png)](https://claritynexus.github.io/xtable/demos/tree/) |
| [✎ Editing & drag](https://claritynexus.github.io/xtable/demos/edit/) | [📊 Pivot analytics](https://claritynexus.github.io/xtable/demos/pivot/) |
| [![Editing and drag demo](.github/assets/demo-edit.png)](https://claritynexus.github.io/xtable/demos/edit/) | [![Pivot analytics demo](.github/assets/demo-pivot.png)](https://claritynexus.github.io/xtable/demos/pivot/) |

More: [range selection](https://claritynexus.github.io/xtable/demos/range/) · [basic table](https://claritynexus.github.io/xtable/demos/data/)

## 📦 Packages

| Package | What it does | License |
| --- | --- | --- |
| [`@claritynexus/xtable`](packages/xtable/README.md) | Core grid: two-way virtualization, tree, grouping, editing, sort & filter, column management, keyboard navigation | MIT |
| [`@claritynexus/shared`](packages/shared/README.md) | Shared utilities and types: virtual scrolling, DOM helpers, i18n | MIT |
| [`@claritynexus/ui-element-plus`](packages/ui/element-plus/README.md) / [`ui-antdv-next`](packages/ui/antdv-next/README.md) / [`ui-naive-ui`](packages/ui/naive-ui/README.md) / `ui-mdesign3` | UI library adapters; install one to inject the table controls | MIT |
| `@claritynexus/plugin-*` (7) | Pivot / export / range / find / conditional formatting / sparklines / master-detail | CXCPL |

Plugin names and capabilities: [pricing & licensing](docs/plugin-commercial-licensing.md).

## 🚀 Quick start

### 1. Install

```bash
pnpm add @claritynexus/xtable@trial @claritynexus/shared@trial @claritynexus/ui-element-plus@trial vue@^3.5.42 vue-i18n@^11.4.22 element-plus@^2.14.7
```

> [!NOTE]
> Public npm ships the MIT packages only — core, shared, and the Element Plus / Antdv Next / Naive UI adapters (`trial` tag, no sourcemaps). `@claritynexus/ui-mdesign3` and the seven plugins **cannot** be installed from public npm; the Mdesign3 adapter uses the midea registry, and plugins are CXCPL via a private channel after entitlement. No stable release yet; **trial is for evaluation only and grants no commercial license**.

### 2. Register a UI adapter package

Register the adapter package, i18n and styles **before** `app.mount`. Required even with pagination off. `@claritynexus/ui-antdv-next`, `@claritynexus/ui-naive-ui` and `@claritynexus/ui-mdesign3` are also available; the Mdesign3 adapter is not installed from public npm.

```js
import { createApp } from 'vue';
import { createI18n } from 'vue-i18n';
import { uiAdapter } from '@claritynexus/ui-element-plus';
import sharedEn from '@claritynexus/shared/locales/en-us';
import tableEn from '@claritynexus/xtable/locales/en-us';
import 'element-plus/dist/index.css';
import '@claritynexus/shared/theme/index.css';
import '@claritynexus/xtable/theme/index.css';
import '@claritynexus/ui-element-plus/theme/index.css';
import App from './App.vue';

const i18n = createI18n({ legacy: false, locale: 'en-us' });
i18n.global.mergeLocaleMessage('en-us', sharedEn);
i18n.global.mergeLocaleMessage('en-us', tableEn);

const app = createApp(App);
app.use(uiAdapter);
app.use(i18n);
app.mount('#app');
```

### 3. Render the table

```vue
<script setup>
import { XTable } from '@claritynexus/xtable';

const rows = [
  { id: 'a1', name: 'Assembly 1', quantity: 120 },
  { id: 'a2', name: 'Assembly 2', quantity: 240 },
];
const columns = [
  { prop: 'name', label: 'Assembly', width: 180 },
  { prop: 'quantity', label: 'Quantity', width: 120 },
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

Use a stable `row-key` and a constrained height for vertical virtualization. Tree children go in `children`; editable columns use a `component` editor with table `editable`. Trial packages ship no TypeScript entry yet. Merge per-package locales as in the entry code above; `zh-cn` / `en-us` / `it-it` details in each package README.

## 📄 License & commercial plugins

| Scope | License |
| --- | --- |
| [`xtable`](packages/xtable/LICENSE) · [`shared`](packages/shared/LICENSE) · UI adapters ([Element Plus](packages/ui/element-plus/LICENSE) / [Antdv Next](packages/ui/antdv-next/LICENSE) / [Naive UI](packages/ui/naive-ui/LICENSE) / Mdesign3) | **MIT** |
| Seven plugins and the manufacturing-scenes package | **CXCPL v1** |

- [CXCPL v1 full text](docs/licenses/COMMERCIAL-PLUGIN-LICENSE.md) · [Pricing & licensing](docs/plugin-commercial-licensing.md) · [Order / deployment add-on](docs/sales/README.md)

## 🤝 Contributing

Issues and pull requests are welcome. Setup, checks, and pull request notes are in [CONTRIBUTING.md](CONTRIBUTING.md).

## 🛠 Development

This pnpm monorepo tracks `@claritynexus/shared`, `@claritynexus/xtable` and the Element Plus / Antdv Next / Naive UI adapters. `@claritynexus/ui-mdesign3`, plugins and manufacturing scenes live in private repos. Clone the Mdesign3 adapter into `packages/ui/mdesign3`; clone the others into `packages/` (directory name matches the repo name).

<details>
<summary><strong>Commands and engineering verification</strong></summary>

```bash
pnpm install
pnpm dev               # local site (docs + demos) → https://localhost:3100/docs/overview
pnpm build
pnpm test
pnpm verify:delivery   # full integration check (≠ release approval)
```

- Docs reuse package READMEs; maintenance notes in [site docs](site/README.md#文档站).
- Tooling lives in [`devkit/`](devkit/README.md) and [`site/`](site/README.md). The core, shared and Element Plus / Antdv Next / Naive UI adapter packages may publish to public npm (`trial`); the Mdesign3 adapter and plugins stay on the private registry. Do not bypass [`devkit/verify/release-approval.mjs`](devkit/verify/release-approval.mjs).
- Benchmarks: `pnpm benchmark:xtable`; browser scenarios in [Playwright](packages/xtable/__tests__/playwright/performance-virtual-scroll.spec.mjs).

</details>

---

<div align="center">
<sub>Clarity XTable · an editable grid built for wide tables and long lists</sub>
</div>
