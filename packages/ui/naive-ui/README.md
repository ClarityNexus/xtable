# @claritynexus/ui-naive-ui

Clarity XTable 的 Naive UI 适配包，为表格提供所需的 UI 控件。

## 安装

```bash
pnpm add @claritynexus/xtable@trial @claritynexus/shared@trial @claritynexus/ui-naive-ui@trial vue@^3.5.42 vue-i18n@^11.4.22 naive-ui@^2.45.3
```

## 快速开始

```js
import { createApp } from 'vue';
import { uiAdapter } from '@claritynexus/ui-naive-ui';
import '@claritynexus/shared/theme/index.css';
import '@claritynexus/xtable/theme/index.css';
import '@claritynexus/ui-naive-ui/theme/index.css';
import App from './App.vue';

const app = createApp(App);
app.use(uiAdapter);
app.mount('#app');
```

局部覆盖控件等进阶用法见[组件库接入](../../shared/README.md#组件库接入)。
