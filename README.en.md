<div align="center">

<a href="https://claritynexus.github.io/xtable/">
  <img src=".github/assets/hero.svg" alt="Clarity XTable — the enterprise data grid for Vue 3" width="100%" />
</a>

<br />
<br />

<a href="README.en.md"><img src="https://img.shields.io/badge/English-0E2A7A?style=flat-square" alt="English" /></a>
<a href="README.md"><img src="https://img.shields.io/badge/%E7%AE%80%E4%BD%93%E4%B8%AD%E6%96%87-1A4BE0?style=flat-square" alt="简体中文" /></a>

<br />
<br />

<a href="https://claritynexus.github.io/xtable/"><img src="https://img.shields.io/badge/%F0%9F%8C%90_Website_%26_Live_Demos-1A4BE0?style=for-the-badge" alt="Website and live demos" /></a>
<a href="https://claritynexus.github.io/xtable/stackblitz/"><img src="https://img.shields.io/badge/%E2%9A%A1_Try_on_StackBlitz-1389FD?style=for-the-badge" alt="Try on StackBlitz" /></a>
<a href="#-quick-start"><img src="https://img.shields.io/badge/%F0%9F%9A%80_Quick_Start-0A0A0A?style=for-the-badge" alt="Quick start" /></a>

<br />
<br />

<img src="https://img.shields.io/npm/v/@claritynexus/xtable/trial?label=npm%20trial&color=1A4BE0" alt="npm trial" />
<img src="https://img.shields.io/badge/core%20license-MIT-1239B8" alt="Core license MIT" />
<img src="https://img.shields.io/badge/Vue-3.5%2B-42b883?logo=vuedotjs&logoColor=white" alt="Vue 3.5+" />
<img src="https://img.shields.io/badge/i18n-ZH%20%2F%20EN%20%2F%20IT-2F5FF0" alt="i18n" />
<img src="https://img.shields.io/badge/pnpm-monorepo-F69220?logo=pnpm&logoColor=white" alt="pnpm monorepo" />

<br />
<br />

<strong>The high-performance enterprise data grid for Vue 3</strong> — two-way virtualization · editable · tree &amp; grouping · pivot analytics.<br />
An MIT community core plus seven optional commercial capability packs. UI-library agnostic, built to grow with your app.

<br />
<br />

[✨ Features](#-features) · [📸 Live demos](#-live-demos) · [📦 Packages](#-packages) · [🚀 Quick start](#-quick-start) · [🔌 Commercial plugins](#-commercial-plugins) · [🛠 Development](#-development) · [📋 Release status](#-release-status)

</div>

<br />

> [!TIP]
> **See it before you install it**: open the **[live demo](https://claritynexus.github.io/xtable/)** to interact, or the **[StackBlitz starter](https://claritynexus.github.io/xtable/stackblitz/)** to edit code against public npm (no monorepo clone). The demo site UI is currently in Chinese.

## ✨ Features

| | |
| --- | --- |
| ⚡ **Two-way virtualization** — rows and columns virtualized together; 100k-scale data scrolls smoothly with pinned columns, multi-level headers and cell merging intact | ✎ **Editing & validation** — cell editing with validation, undo / redo, context menus and full keyboard navigation |
| 🌲 **Tree & grouping** — tree rows, lazy loading, row grouping, expandable rows and summary rows | 🔍 **Sort & filter** — local or remote pagination, sorting and filtering; large datasets run in a Worker so the UI never blocks |
| 🧊 **Column management** — visibility, order, width, freezing, plus row & column drag | 🎛 **UI-library agnostic** — plug in Element Plus or any UI library through an adapter; themeable styles |
| 🌍 **Internationalization** — `zh-cn` / `en-us` / `it-it`, app-level or per-instance configuration | 🧩 **Plugin architecture** — pivot, export, range selection, find, conditional formatting, sparklines and master-detail, opt-in as needed |

## 📸 Live demos

<div align="center">
  <a href="https://claritynexus.github.io/xtable/">
    <img src=".github/assets/home.png" alt="Clarity XTable website homepage" width="100%" />
  </a>
  <br />
  <sub>Homepage with a live rendered, interactive table — <a href="https://claritynexus.github.io/xtable/">claritynexus.github.io/xtable</a></sub>
</div>

<br />

| [⚡ Virtual scrolling](https://claritynexus.github.io/xtable/demos/virtual/) | [🌲 Tree data](https://claritynexus.github.io/xtable/demos/tree/) |
| :---: | :---: |
| [![Virtual scrolling demo](.github/assets/demo-virtual.png)](https://claritynexus.github.io/xtable/demos/virtual/) | [![Tree data demo](.github/assets/demo-tree.png)](https://claritynexus.github.io/xtable/demos/tree/) |
| [✎ Editing & drag](https://claritynexus.github.io/xtable/demos/edit/) | [📊 Pivot analytics](https://claritynexus.github.io/xtable/demos/pivot/) |
| [![Editing and drag demo](.github/assets/demo-edit.png)](https://claritynexus.github.io/xtable/demos/edit/) | [![Pivot analytics demo](.github/assets/demo-pivot.png)](https://claritynexus.github.io/xtable/demos/pivot/) |

More: [range selection](https://claritynexus.github.io/xtable/demos/range/) · [basic table](https://claritynexus.github.io/xtable/demos/data/) · [all demos](https://claritynexus.github.io/xtable/demos/data/) · [StackBlitz](https://claritynexus.github.io/xtable/stackblitz/)

## 📦 Packages

Community core (MIT, public npm under the `trial` tag):

| Package | What it does | License |
| --- | --- | --- |
| [`@claritynexus/xtable`](packages/xtable/README.md) | Core grid: two-way virtualization, tree, grouping, editing, sort & filter, column management, keyboard navigation | ![MIT](https://img.shields.io/badge/MIT-1239B8?style=flat-square) |
| [`@claritynexus/shared`](packages/shared/README.md) | Shared infrastructure: virtual scrolling, DOM utilities, i18n, type contracts | ![MIT](https://img.shields.io/badge/MIT-1239B8?style=flat-square) |

Optional capability packs (CXCPL v1 commercial license, delivered via the agreed private channel after entitlement):

| Package | What it does |
| --- | --- |
| `@claritynexus/plugin-pivot` | Pivot analytics: fourteen aggregations, derived analysis, charts, drill-down, remote protocol |
| `@claritynexus/plugin-export` | CSV download, XLSX import / export, print |
| `@claritynexus/plugin-range` | Range selection: copy / paste, fill, statistics, charts |
| `@claritynexus/plugin-find` | Find & replace |
| `@claritynexus/plugin-format` | Conditional formatting: rules, data bars, color scales, icon sets |
| `@claritynexus/plugin-sparkline` | In-cell sparklines |
| `@claritynexus/plugin-master-detail` | Master-detail grids: lazy-loaded sub-grids, per-instance cache |

The repo also holds private workspace packages (never published to npm): [`devkit/`](devkit/README.md) for build / test / delivery verification tooling, and [`site/`](site/README.md) for the product site (docs, demos and browser-test host).

## 🚀 Quick start

The demo site UI is currently Chinese.

## Who it is for

- You already standardized on Element Plus / Ant Design Vue and refuse a full grid reskin  
- Lists outgrew “display only” — you need edit, tree, and wide/tall virtualization  
- You want an open core in production first, then add analytics / export / collaboration by module  

If a paged list with basic sort is enough, keep your UI kit’s Table. If you want an Excel-like suite and accept a dedicated skin, look at vxe-table. XTable is the middle path: **a high-performance editable grid that stays visually native to your stack**.

## See it first

[Virtual scroll](https://claritynexus.github.io/xtable/demos/virtual/) · [Tree](https://claritynexus.github.io/xtable/demos/tree/) · [Edit & drag](https://claritynexus.github.io/xtable/demos/edit/) · [Basic table](https://claritynexus.github.io/xtable/demos/data/) · [Try on StackBlitz](https://claritynexus.github.io/xtable/stackblitz/)

## Integrate in minutes

```bash
pnpm add @claritynexus/xtable@trial @claritynexus/shared@trial vue@^3.5.42 vue-i18n@^11.4.22 element-plus@2.14.7
```

Prefer not to install locally? Open the [StackBlitz starter](https://claritynexus.github.io/xtable/stackblitz/).

> [!NOTE]
> The public npm trial covers the MIT core packages only (`trial` tag; published tarballs exclude sourcemaps). The seven plugins are CXCPL-licensed and **cannot** be installed from public npm — after commercial entitlement they come via the agreed private channel. See [Commercial plugins](#-commercial-plugins) and [Release status](#-release-status).

### 2. Set up the UI adapter

In `main.js`, register the UI adapter, the `loading` directive, i18n and styles **before** `app.mount`. The adapter is required even with pagination disabled; map more components as you enable features — see the [core adapter example](packages/xtable/README.md#快速开始) for the full mapping.

```js
import { createApp } from 'vue';
import { ElInput, ElLoadingDirective } from 'element-plus';
import { createI18n } from 'vue-i18n';
import { UI_ADAPTER_KEY } from '@claritynexus/shared';
import sharedEn from '@claritynexus/shared/locales/en-us';
import tableEn from '@claritynexus/xtable/locales/en-us';
import 'element-plus/dist/index.css';
import '@claritynexus/shared/theme/index.css';
import '@claritynexus/xtable/theme/index.css';
import App from './App.vue';

const i18n = createI18n({ legacy: false, locale: 'en-us' });
i18n.global.mergeLocaleMessage('en-us', sharedEn);
i18n.global.mergeLocaleMessage('en-us', tableEn);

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

Use a stable `row-key` and constrain the table height for vertical virtualization. Put child rows in `children` for trees; make a column editable via its `component` editor option plus the table's `editable` mode. The published trial package does not ship a TypeScript declaration entry yet.

### 🌍 Internationalization

`zh-cn`, `en-us` and `it-it` are supported. Each package ships its own locale resources; deep-merge them in your app (see `main.js` above). When private plugins are wired in, merge their locales too — sparkline and master-detail have none of their own. See each package README for details.

## 🔌 Commercial plugins

The seven capability packs are licensed under **CXCPL v1**: not published to public npm; after commercial entitlement they are obtained via the agreed private channel.

- 📄 [CXCPL v1 full text](docs/licenses/COMMERCIAL-PLUGIN-LICENSE.md)
- 💰 [Pricing & licensing](docs/plugin-commercial-licensing.md) (listed prices are launch prices; orders or agreements prevail)
- 🧾 [Order / deployment add-on](docs/sales/README.md)
- 🔑 [License key ops (ceremony / issue / revoke)](docs/plugin-license-ops.md)

## 🛠 Development

This repo tracks only `@claritynexus/shared` and `@claritynexus/xtable`. Optional plugins and manufacturing scenes live in separate private repos — clone them into `packages/` as needed (directory name matches repo name).

<details>
<summary><strong>Expand: private repo clones, commands and engineering verification</strong></summary>

<br />

```bash
cd packages
git clone https://github.com/ClarityNexus/plugin-export.git
git clone https://github.com/ClarityNexus/plugin-find.git
git clone https://github.com/ClarityNexus/plugin-format.git
git clone https://github.com/ClarityNexus/plugin-master-detail.git
git clone https://github.com/ClarityNexus/plugin-pivot.git
git clone https://github.com/ClarityNexus/plugin-range.git
git clone https://github.com/ClarityNexus/plugin-sparkline.git
git clone https://github.com/ClarityNexus/manufacturing-scenes.git
cd ..
```

```bash
pnpm install           # install dependencies
pnpm dev               # local site (docs + demos)
pnpm build             # build runtime artifacts for all packages
pnpm test              # aggregated unit tests (config in devkit)
pnpm verify:delivery   # full integration verification (incl. unit tests)
pnpm benchmark:pivot   # each package also has benchmark / benchmark:save / benchmark:check
```

- After `pnpm dev`, browse the integration guide, package APIs and plugin docs via the top-bar “Docs” entry or `https://localhost:3100/docs/overview` — with search, code copy and demo links. Docs reuse each package README; maintenance notes in [site docs](site/README.md#文档站).
- Type contracts live in each package's `src/types.ts` and source JSDoc; cross-package references use paths like `@claritynexus/shared/types`. The current build emits no type declarations, and published packages have no TypeScript entry yet.
- `pnpm verify:consumer` checks actual tarball contents, standalone plugin installs, ESM/CJS loading, styles and Worker execution — it does not include TypeScript type checking.
- Workspace tooling is centralized in the private `@claritynexus/devkit` package ([`devkit/`](devkit/README.md)): product packages consume `@claritynexus/devkit/build`, `@claritynexus/devkit/config`, `@claritynexus/devkit/vitest/config` subpaths; root scripts call verification tools via `node devkit/...`.
- `verify:delivery` covers package builds, unit tests, packaged consumers, demo builds, browser tests and the delivery audit. **Passing engineering verification is not release approval.**
- Benchmarks: the repo ships a [core benchmark script](packages/xtable/benchmark.mjs) — run `pnpm benchmark:xtable` in a configured workspace and record the commit, Node version and hardware with your results. Browser virtual-scroll measurements live in the [Playwright performance scenarios](packages/xtable/__tests__/playwright/performance-virtual-scroll.spec.mjs). Benchmarks are separate from the live demos and imply no capacity guarantee for your application.

</details>

## 📋 Release status

- The root package remains a private monorepo. `@claritynexus/shared` and `@claritynexus/xtable` can go through `release:midea` / `release:npm` (`trial`), targeting the Midea private registry and `https://registry.npmjs.org/` respectively.
- The seven commercial plugins may only be published via `pnpm release:plugins:midea` (or each package's `release:midea`) to the Midea private registry under `trial` — **public npm is forbidden**. `manufacturing-scenes` stays unpublished. Consumer install commands and registry URLs: [pricing & licensing](docs/plugin-commercial-licensing.md).
- Formal approval is still `pending`: beta, alpha, rc and release dry-run scripts enforce approval checks and are currently blocked. **A trial release grants no commercial usage license.** Do not bypass [`devkit/verify/release-approval.mjs`](devkit/verify/release-approval.mjs), and do not treat a bare `pnpm publish` / `npm publish` as a verified release flow.
- Release scripts use `pnpm publish` to rewrite `workspace:*` and involve versions, commits, tags and pushes — confirm authorization separately before running them. Published tarballs exclude `**/*.map` via `files`. Script configuration proves neither an actual publication nor registry permissions.

## 📄 License

| Scope | License |
| --- | --- |
| [`@claritynexus/xtable`](packages/xtable/LICENSE) · [`@claritynexus/shared`](packages/shared/LICENSE) | **MIT** |
| The seven plugins and the manufacturing-scenes add-on | **CXCPL v1** — [full text](docs/licenses/COMMERCIAL-PLUGIN-LICENSE.md) · [pricing](docs/plugin-commercial-licensing.md) · [order / deployment add-on](docs/sales/README.md) · [key ops](docs/plugin-license-ops.md) |

<br />

<div align="center">

<a href="https://claritynexus.github.io/xtable/"><img src="https://img.shields.io/badge/%F0%9F%8C%90_claritynexus.github.io%2Fxtable-1A4BE0?style=for-the-badge" alt="Website" /></a>

<br />
<br />

<sub>Clarity XTable · every row, crystal clear</sub>

</div>
