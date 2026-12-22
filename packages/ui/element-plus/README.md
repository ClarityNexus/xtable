# @claritynexus/ui-element-plus

Clarity XTable 的 Element Plus 适配包，为表格提供所需的 UI 控件。

## 安装

```bash
pnpm add @claritynexus/xtable@trial @claritynexus/shared@trial @claritynexus/ui-element-plus@trial vue@^3.5.42 vue-i18n@^11.4.22 element-plus@^2.14.7
```

## 快速开始

```js
import { createApp } from 'vue';
import { uiAdapter } from '@claritynexus/ui-element-plus';
import 'element-plus/dist/index.css';
import '@claritynexus/shared/theme/index.css';
import '@claritynexus/xtable/theme/index.css';
import '@claritynexus/ui-element-plus/theme/index.css';
import App from './App.vue';

const app = createApp(App);
app.use(uiAdapter);
app.mount('#app');
```

Element Plus 的组件样式在独立 CSS 文件中，需先于其他样式导入。局部覆盖控件等进阶用法见[组件库接入](../../shared/README.md#组件库接入)。
