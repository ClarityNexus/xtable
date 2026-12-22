# @claritynexus/ui-mdesign3

Clarity XTable 的 Mdesign3 适配包，为表格提供所需的 UI 控件。

## 安装

本包不发布到公共 npm。请从工作区或 midea 源安装。

```bash
pnpm add @claritynexus/xtable@trial @claritynexus/shared@trial @claritynexus/ui-mdesign3@trial vue@^3.5.42 vue-i18n@^11.4.22 mdesign3@^2.3.3
```

## 快速开始

```js
import { createApp } from 'vue';
import { uiAdapter } from '@claritynexus/ui-mdesign3';
import 'mdesign3/dist/index.css';
import '@claritynexus/shared/theme/index.css';
import '@claritynexus/xtable/theme/index.css';
import '@claritynexus/ui-mdesign3/theme/index.css';
import App from './App.vue';

const app = createApp(App);
app.use(uiAdapter);
app.mount('#app');
```

Mdesign3 的组件样式在独立 CSS 文件中，需先于其他样式导入。局部覆盖控件等进阶用法见[组件库接入](../../shared/README.md#组件库接入)。
