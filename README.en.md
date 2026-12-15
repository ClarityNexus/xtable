# Clarity XTable

[Website & demos](https://claritynexus.github.io/xtable/) | [Quick Start](#quick-start) | [中文文档](README.md)

Clarity XTable is an editable data grid for Vue 3. It virtualizes rows and columns, supports tree rows and pinned columns, and integrates with your UI library through an adapter. Start with the MIT core; no plugin is needed for the demo or this guide.

The demo site is currently in Chinese. Start with the [basic table (基础)](https://claritynexus.github.io/xtable/demos/data/), or try [virtual scrolling (虚拟滚动)](https://claritynexus.github.io/xtable/demos/virtual/), [tree rows (树形)](https://claritynexus.github.io/xtable/demos/tree/), or [cell editing (编辑与拖拽)](https://claritynexus.github.io/xtable/demos/edit/).

## Quick Start

### 1. Install

From an existing Vue 3 app, install the trial packages and Element Plus:

```bash
pnpm add @claritynexus/xtable@trial @claritynexus/shared@trial vue@3.5.34 vue-i18n@11.4.13 element-plus@2.14.7
```

### 2. Set up the adapter

In `main.js`, register the UI adapter and `loading` directive before mounting the app. The adapter is required even with pagination disabled. Map more components as you enable features; see the [core adapter example (Chinese)](packages/xtable/README.md#快速开始) for additional mappings.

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

### 3. Render a table

In `App.vue`:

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

Use a stable `row-key` and constrain the table height for vertical virtualization. To add a tree, put child rows in `children`. To make a column editable, provide an editor through its `component` option and set the table's `editable` mode. The published trial package does not provide a TypeScript declaration entry.

## Benchmarks

The repository includes a [core benchmark script](packages/xtable/benchmark.mjs). In a configured development workspace, run `pnpm benchmark:xtable` from the repository root and record the commit, Node version, and hardware with your results. For browser-based virtual scrolling measurements, see the [Playwright performance scenarios](packages/xtable/__tests__/browser/performance-virtual-scroll.spec.mjs). These tests are separate from the live demo and do not imply a capacity guarantee for your application.

## API and Release Status

- [Core API reference (Chinese)](packages/xtable/README.md#api)
- [UI adapter and shared utilities (Chinese)](packages/shared/README.md#主要-api)
- [Release status (Chinese)](README.md#发行状态)

The `@claritynexus/xtable` and `@claritynexus/shared` packages are available under MIT as a public npm trial. Formal release approval is still pending. The optional plugins and the manufacturing-scenes add-on are private, licensed under **CXCPL v1**, and are not installable from public npm. List prices and SKUs are documented in [plugin commercial licensing](docs/plugin-commercial-licensing.md); the full license text is [CXCPL v1](docs/licenses/COMMERCIAL-PLUGIN-LICENSE.md). Suggested prices are list prices only and do not approve public plugin publication.

- [XTable license](packages/xtable/LICENSE)
- [Shared package license](packages/shared/LICENSE)
- [Plugin commercial licensing](docs/plugin-commercial-licensing.md)
- [Sales materials (order / deployment add-on)](docs/sales/README.md)
- [License key ops (ceremony / issue / revoke)](docs/plugin-license-ops.md)
- [CXCPL v1](docs/licenses/COMMERCIAL-PLUGIN-LICENSE.md)
