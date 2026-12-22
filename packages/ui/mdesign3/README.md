# @claritynexus/ui-mdesign3

Clarity XTable 的 Mdesign3 适配包。安装本包与 `@claritynexus/xtable` 后即可注入表格所需控件，无需手写适配器或注册 loading 指令。

## 安装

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

`uiAdapter` 会通过共享包的 `UI_ADAPTER_KEY` 注入适配器。需要局部覆盖时，可传入 `createAdapter()` 的返回值再改个别控件。加载遮罩使用 Mdesign3 的 loading 指令。
