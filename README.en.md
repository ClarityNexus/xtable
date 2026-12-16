# Clarity XTable

[Live demo](https://claritynexus.github.io/xtable/) · [StackBlitz](https://claritynexus.github.io/xtable/stackblitz/) · [中文文档](README.md)

<p align="center">
  <a href="https://www.npmjs.com/package/@claritynexus/xtable"><img alt="npm" src="https://img.shields.io/npm/v/@claritynexus/xtable/trial?label=npm%40trial" /></a>
  <a href="packages/xtable/LICENSE"><img alt="license" src="https://img.shields.io/badge/license-MIT%20core-green" /></a>
  <a href="https://claritynexus.github.io/xtable/"><img alt="demo" src="https://img.shields.io/badge/demo-live-blue" /></a>
  <a href="https://github.com/ClarityNexus/xtable/stargazers"><img alt="stars" src="https://img.shields.io/github/stars/ClarityNexus/xtable?style=social" /></a>
</p>

An editable Vue 3 data grid built for **forms, master data, and complex lists**.

The hard part is rarely “another Table component.” It is keeping tall/wide, editable grids smooth while the UI still looks like the Element Plus or Ant Design Vue admin you already ship. XTable puts bidirectional virtualization, trees, grouping, editing, and column management in an **MIT core**. Pivot, export, range selection, and similar capabilities arrive as optional plugins — **the engine owns performance and editing; your UI kit keeps the look**.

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

Register the UI adapter and styles before `app.mount` (required even with pagination off):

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

Use a stable `row-key` and an explicit height so vertical virtualization can engage. Fuller adapter mappings: [core quick start (Chinese)](packages/xtable/README.md#快速开始). The trial package does not yet ship TypeScript declarations.

## What the MIT core covers

Built for production tables, not a feature checklist:

| Job to be done | How the core helps |
| --- | --- |
| Tall / wide data stays smooth | Bidirectional virtualization; off-screen rows/cols stay out of the DOM |
| Forms, BOM, org trees | Tree rows, lazy load, grouping, expand rows |
| Edit on the floor | Cell edit, validation, undo/redo, keyboard & context menu |
| Columns change with the business | Visibility, order, width, freeze, row/column drag |
| Talk to APIs | Local or remote paging, sort, filter; Worker path for large sets |
| Ship internationally | `zh-cn` / `en-us` / `it-it` |

## Grow with plugins

When you need pivot analytics, import/export, range selection, find/replace, conditional formatting, sparklines, or master-detail, add the matching **CXCPL** plugin — keep the MIT core lean. Plugins are not on public npm; see [commercial licensing](docs/plugin-commercial-licensing.md).

| Need | Package |
| --- | --- |
| Multi-dimensional rollups / drill-down | `@claritynexus/plugin-pivot` |
| CSV / XLSX / print | `@claritynexus/plugin-export` |
| Copy-paste, fill, selection stats | `@claritynexus/plugin-range` |
| In-grid find & replace | `@claritynexus/plugin-find` |
| Color scales, data bars, icon sets | `@claritynexus/plugin-format` |
| In-cell sparklines | `@claritynexus/plugin-sparkline` |
| Parent row → child grid | `@claritynexus/plugin-master-detail` |

## License

- `@claritynexus/shared`, `@claritynexus/xtable` — **MIT**, installable from public npm (`trial`)  
- Plugins / manufacturing scenes — **CXCPL v1** ([text](docs/licenses/COMMERCIAL-PLUGIN-LICENSE.md) · [pricing](docs/plugin-commercial-licensing.md))

Formal release approval is still `pending`; the trial does not grant plugin commercial rights. Contributor and release notes below.

<details>
<summary>Developers: layout, local workspace, release</summary>

| Package | Role | License |
| --- | --- | --- |
| `@claritynexus/shared` | Virtualization, DOM helpers, i18n, type contracts | MIT |
| `@claritynexus/xtable` | Community grid core | MIT |
| `@claritynexus/plugin-*` | Optional capability packs | CXCPL |

[`devkit/`](devkit/README.md) and [`site/`](site/README.md) stay unpublished.

Clone plugins / manufacturing scenes into `packages/` as needed, then:

```bash
pnpm install && pnpm build && pnpm test && pnpm verify:delivery
```

Browser scenarios: [PERFORMANCE.md](packages/xtable/__tests__/browser/PERFORMANCE.md). `pnpm benchmark:xtable` needs a full workspace. Benchmarks are not a capacity guarantee.

API references: [core (Chinese)](packages/xtable/README.md#api), [shared (Chinese)](packages/shared/README.md#主要-api). Release status and ceremony: [Chinese README](README.md#许可). Do not bypass [`devkit/verify/release-approval.mjs`](devkit/verify/release-approval.mjs).

</details>

---

If XTable helps you, star the repo and tell us your use case in Issues.
